"""
Customer messaging: an organization's own customers, and the thank-you,
birthday, holiday, welcome and custom messages it sends them. This is about
building a relationship with someone the organization has already done (or
is about to do) business with - unlike OTP, which only verifies a phone
number belongs to whoever is using it right now.

Redis layout:
    rl:custmsg:org:{org}      per-organization send-rate limit
    spend:{org}:{YYYYMMDD}    shared with OTP (see common/spend.py)
"""
import logging

from django.db import transaction
from django.utils import timezone

from common.errors import ApiError
from common.phone import InvalidPhone, normalize_gh_number
from common.ratelimit import hit
from common.redis import get_redis
from common.spend import check_daily_cap, record_spend

from .ledger import InsufficientFunds, debit_message
from .models import Customer, Message, Suppression
from .pricing import count_segments, price_for_segments, resolve_sender
from .services import fail_message
from .templates import ensure_no_blanks, placeholder_context, render_template, resolve_body

logger = logging.getLogger(__name__)


def upsert_customer(org, *, phone: str, name: str = "", email: str = "", birthday=None) -> Customer:
    """Create or update a customer by (organization, phone). Blank fields on
    the call never erase a value the customer already has on file."""
    try:
        normalized = normalize_gh_number(phone)
    except InvalidPhone as exc:
        raise ApiError("invalid_phone", str(exc)) from exc

    customer, _ = Customer.objects.get_or_create(organization=org, phone=normalized)
    changed = []
    if name and name != customer.name:
        customer.name, changed = name, changed + ["name"]
    if email and email != customer.email:
        customer.email, changed = email, changed + ["email"]
    if birthday and birthday != customer.birthday:
        customer.birthday, changed = birthday, changed + ["birthday"]
    if changed:
        customer.save(update_fields=changed + ["updated_at"])
    return customer


def send_customer_message(*, org, api_key=None, to=None, customer=None, category=None, template_id=None,
                           message=None, customer_name=None, amount_pesewas=None,
                           sender_id=None, save_customer=True, idempotency_key="",
                           campaign=None, rate_limit=True, record_as=None) -> dict:
    """Send a thank-you, birthday, holiday, welcome or custom message to a
    phone number, optionally attaching it to (and creating) a Customer.

    Pass either `to` (a phone number; a Customer is looked up or created by
    phone when `save_customer` is true) or an existing `customer` instance
    directly - the birthday task already has one in hand and shouldn't create
    a duplicate or bump its updated_at.

    Exactly one of `template_id`, `category`, or `message` chooses the text:
    - template_id: use this saved template's body (and its category)
    - category alone: use the org's default template for that category, or
      the built-in suggestion if the org hasn't saved one
    - message: custom text, sent as-is (still supports {customer_name} /
      {first_name} / {business_name} / {amount} placeholders)

    `record_as` files the message under that category in the log even when a template_id of
    another category was used (the birthday run does this for a library message).

    `campaign` ties the message to a bulk send. A bulk send turns `rate_limit` off:
    it is one deliberate batch, bounded by its own size limit, not a runaway loop.
    """
    # A retried request replays the original result before anything else runs:
    # it must not hit the rate limit, the daily cap, or an opt-out added since.
    if idempotency_key:
        existing = Message.objects.filter(organization=org, idempotency_key=idempotency_key).first()
        if existing is not None:
            return _replay(existing)

    r = get_redis()
    if customer is not None:
        phone = customer.phone
    elif to:
        try:
            phone = normalize_gh_number(to)
        except InvalidPhone as exc:
            raise ApiError("invalid_phone", str(exc)) from exc
    else:
        raise ApiError("missing_recipient", "Provide a recipient phone number.")
    if not (template_id or category or message):
        raise ApiError("missing_content", "Provide a template_id, a category, or a message.")

    # Honour opt-outs before anything is charged, created or counted. This
    # also keeps opted-out customers out of the automatic birthday run (it
    # catches the ApiError and counts the customer as skipped).
    if Suppression.objects.filter(organization=org, recipient=phone).exists():
        raise ApiError("recipient_opted_out", "This number has opted out of messages from this account.", 422)

    sender = resolve_sender(org, sender_id)

    # A steady per-organization limit bounds the damage from a runaway
    # integration loop; a legitimate business sending to many customers in a
    # short burst is expected and not otherwise restricted here.
    if rate_limit:
        hit(f"rl:custmsg:org:{org.id}", limit=300, window=60, code="org_rate_limited",
            message="Too many messages sent in a short time. Slow down.")

    template = None
    if message:
        body_template, resolved_category = message, (category or "custom")
    else:
        body_template, template, resolved_category = resolve_body(
            org=org, category=category, template_id=template_id
        )

    if record_as:
        resolved_category = record_as

    if customer is None and save_customer:
        customer = upsert_customer(org, phone=phone, name=customer_name or "")

    context = placeholder_context(
        customer=customer, business_name=org.name, customer_name=customer_name, amount_pesewas=amount_pesewas
    )
    body = render_template(body_template, context)
    ensure_no_blanks(body)
    segments = count_segments(body)
    cost = price_for_segments(segments)
    is_live = api_key.is_live if api_key else True

    spend_key = None
    if is_live:
        spend_key = check_daily_cap(r, org, cost)

    try:
        with transaction.atomic():
            defaults = dict(
                api_key=api_key, channel=Message.Channel.SMS, category=resolved_category,
                customer=customer, template=template, campaign=campaign, sender=sender, recipient=phone,
                body=body, segments=segments, cost_pesewas=cost if is_live else 0,
            )
            if idempotency_key:
                msg, created = Message.objects.get_or_create(
                    organization=org, idempotency_key=idempotency_key, defaults=defaults
                )
                if not created:       # lost a race with an identical concurrent request
                    return _replay(msg)
            else:
                msg = Message.objects.create(organization=org, idempotency_key=idempotency_key, **defaults)

            if is_live:
                debit_message(msg)  # raises InsufficientFunds
                transaction.on_commit(lambda: _dispatch(spend_key, cost, msg.id, body))
    except InsufficientFunds:
        raise ApiError("insufficient_funds", "Wallet balance is too low to send this message.", 402)

    return {
        "message_id": str(msg.id), "to": phone, "body": body,
        "customer_id": str(customer.id) if customer else None,
    }


def _replay(msg: Message) -> dict:
    """The original result of a request that was already handled (same idempotency key)."""
    return {"message_id": str(msg.id), "to": msg.recipient, "body": msg.body,
            "customer_id": str(msg.customer_id) if msg.customer_id else None,
            "idempotent_replay": True}


def _dispatch(spend_key, cost, message_id, body):
    try:
        from .tasks import send_sms
        send_sms.delay(str(message_id), body)
    except Exception:
        logger.exception("Could not enqueue customer message %s", message_id)
        fail_message(message_id, "queue_unavailable")  # refunds the debit
        return
    if spend_key:
        r = get_redis()
        record_spend(r, spend_key, cost)


# ---------------------------------------------------------------------------
# Birthday automation - a daily Celery beat task (see config/settings.py and
# messaging/tasks.py) calls send_birthday_messages() once a day.
# ---------------------------------------------------------------------------
def send_birthday_messages(*, today=None) -> dict:
    """Send each opted-in organization's birthday message to every customer
    whose birthday (month and day; the year on file is ignored) is today.
    Safe to run more than once on the same day: each send is keyed so it can
    only happen once per (customer, date).
    """
    today = today or timezone.localdate()
    sent, skipped, failed = 0, 0, 0

    customers = (
        Customer.objects.filter(
            birthday__month=today.month, birthday__day=today.day,
            organization__birthday_messages_enabled=True, organization__is_active=True,
        )
        .select_related("organization")
    )
    for customer in customers:
        org = customer.organization
        idempotency_key = f"birthday:{customer.id}:{today.isoformat()}"
        # A library message chosen for birthdays is sent by id but still filed as a birthday message.
        # If it has since been deleted the column is null and the usual birthday template is used.
        chosen = {"template_id": org.birthday_template_id, "record_as": Message.Category.BIRTHDAY} \
            if org.birthday_template_id else {"category": Message.Category.BIRTHDAY}
        try:
            send_customer_message(
                org=org, customer=customer, customer_name=customer.name,
                idempotency_key=idempotency_key, **chosen,
            )
            sent += 1
        except ApiError as exc:
            # Insufficient funds / daily cap / rate limit: skip this one and
            # keep going, rather than letting one organization's problem stop
            # everyone else's birthday messages.
            logger.info("Skipped birthday message for customer %s: %s", customer.id, exc.code)
            skipped += 1
        except Exception:
            logger.exception("Birthday message failed for customer %s", customer.id)
            failed += 1

    return {"date": today.isoformat(), "sent": sent, "skipped": skipped, "failed": failed}
