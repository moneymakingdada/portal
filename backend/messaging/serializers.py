from rest_framework import serializers

from common.phone import InvalidPhone, normalize_gh_number

from .models import ApiKey, Campaign, Customer, LedgerEntry, Message, MessageTemplate, SenderId, SenderIdDocument, SmsPlan, Suppression


class ApiKeySerializer(serializers.ModelSerializer):
    class Meta:
        model = ApiKey
        fields = ["id", "name", "prefix", "is_live", "created_at", "last_used_at", "revoked_at"]
        read_only_fields = fields


class ApiKeyCreateSerializer(serializers.Serializer):
    name = serializers.CharField(min_length=1, max_length=60)
    live = serializers.BooleanField(default=False)

    def validate_name(self, value):
        return value.strip()


class MessageSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source="customer.name", default="", read_only=True)

    class Meta:
        model = Message
        fields = ["id", "recipient", "sender", "channel", "category", "status", "segments",
                  "cost_pesewas", "network", "error_code", "customer_id", "customer_name",
                  "created_at", "sent_at", "delivered_at"]
        read_only_fields = fields


class LedgerEntrySerializer(serializers.ModelSerializer):
    class Meta:
        model = LedgerEntry
        fields = ["id", "kind", "amount_pesewas", "balance_after_pesewas", "note", "created_at"]
        read_only_fields = fields


# ---------------------------------------------------------------------------
# Customers
# ---------------------------------------------------------------------------
class CustomerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Customer
        fields = ["id", "phone", "name", "email", "birthday", "notes", "created_at", "updated_at"]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate_phone(self, value):
        try:
            return normalize_gh_number(value)
        except InvalidPhone as exc:
            raise serializers.ValidationError(str(exc))


class SuppressionSerializer(serializers.ModelSerializer):
    """A phone number an organization must not message (opt-out / do-not-contact)."""

    class Meta:
        model = Suppression
        fields = ["id", "recipient", "reason", "created_at"]
        read_only_fields = ["id", "created_at"]

    def validate_recipient(self, value):
        try:
            return normalize_gh_number(value)
        except InvalidPhone as exc:
            raise serializers.ValidationError(str(exc))


class CustomerWriteSerializer(CustomerSerializer):
    """Same shape as CustomerSerializer, but every field is optional for PATCH."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if kwargs.get("partial"):
            for field in self.fields.values():
                field.required = False


# ---------------------------------------------------------------------------
# Templates
# ---------------------------------------------------------------------------
class MessageTemplateSerializer(serializers.ModelSerializer):
    is_suggested = serializers.SerializerMethodField()
    used_for_birthday = serializers.SerializerMethodField()

    class Meta:
        model = MessageTemplate
        fields = ["id", "category", "name", "body", "is_default", "is_suggested", "source", "used_for_birthday",
                  "created_at", "updated_at"]
        read_only_fields = ["id", "is_suggested", "source", "used_for_birthday", "created_at", "updated_at"]

    def get_used_for_birthday(self, obj):
        return obj.organization.birthday_template_id == obj.id

    def get_is_suggested(self, obj):
        return False  # always False for real rows; the suggested-defaults list is synthesized in the view


class MessageTemplateWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = MessageTemplate
        fields = ["category", "name", "body", "is_default", "source"]

    def validate_body(self, value):
        if not value.strip():
            raise serializers.ValidationError("Template text can't be empty.")
        return value

    def validate_source(self, value):
        from .template_library import BY_ID
        if value and value not in BY_ID:
            raise serializers.ValidationError("That isn't a template in the library.")
        return value

    def validate(self, attrs):
        if self.instance is not None:
            attrs.pop("source", None)          # where a template came from never changes after it is saved
        elif attrs.get("source"):
            attrs["category"] = MessageTemplate.Category.CUSTOM    # library wording is saved as its own entry,
            attrs["is_default"] = False                            # never as a category's default
        return attrs


# ---------------------------------------------------------------------------
# Sending a customer message
# ---------------------------------------------------------------------------
class SendCustomerMessageSerializer(serializers.Serializer):
    to = serializers.CharField(max_length=32, required=False)
    category = serializers.ChoiceField(choices=MessageTemplate.Category.choices, required=False)
    template_id = serializers.UUIDField(required=False)
    message = serializers.CharField(max_length=480, required=False, allow_blank=False)
    customer_name = serializers.CharField(max_length=120, required=False, allow_blank=True)
    amount = serializers.DecimalField(max_digits=12, decimal_places=2, required=False, min_value=0)
    sender_id = serializers.CharField(max_length=11, required=False)
    save_customer = serializers.BooleanField(default=True)
    # Retrying a request with the same key never sends twice (also accepted as an Idempotency-Key header).
    idempotency_key = serializers.CharField(max_length=120, required=False, allow_blank=False)

    def validate(self, attrs):
        if not any(k in attrs for k in ("category", "template_id", "message")):
            raise serializers.ValidationError("Provide a template_id, a category, or a message.")
        return attrs


# ---------------------------------------------------------------------------
# Top-ups and plans
# ---------------------------------------------------------------------------
class SmsPlanSerializer(serializers.ModelSerializer):
    class Meta:
        model = SmsPlan
        fields = ["id", "name", "price_pesewas", "message_count", "is_popular"]
        read_only_fields = fields


class TopupStartSerializer(serializers.Serializer):
    """Buy a listed plan (`plan_id`) or add a custom amount in GHS (`amount`) - one or the other."""
    plan_id = serializers.IntegerField(required=False)
    amount = serializers.DecimalField(max_digits=12, decimal_places=2, required=False, min_value=0)

    def validate(self, attrs):
        if ("plan_id" in attrs) == ("amount" in attrs):
            raise serializers.ValidationError("Provide either plan_id or amount.")
        return attrs


class SenderIdDocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = SenderIdDocument
        fields = ["kind", "filename", "size", "uploaded_at"]
        read_only_fields = fields


class SenderIdSerializer(serializers.ModelSerializer):
    """What an organization sees of its own requests. Never includes file contents."""
    documents = SenderIdDocumentSerializer(many=True, read_only=True)

    class Meta:
        model = SenderId
        fields = ["id", "name", "purpose", "status", "rejection_reason", "is_business",
                  "submitted_at", "reviewed_at", "documents"]
        read_only_fields = fields


# ---------------------------------------------------------------------------
# Bulk sending
# ---------------------------------------------------------------------------
class _TrueByDefaultBoolean(serializers.BooleanField):
    """A multipart form omits an unticked checkbox, which DRF would read as False.
    Here an omitted value means "yes" (the field's default), as it does for a JSON body."""
    default_empty_html = True


class BulkSendSerializer(serializers.Serializer):
    numbers = serializers.CharField(required=False, allow_blank=True, default="", trim_whitespace=False)
    file = serializers.FileField(required=False, allow_empty_file=True)
    category = serializers.ChoiceField(choices=MessageTemplate.Category.choices, required=False)
    template_id = serializers.UUIDField(required=False)
    message = serializers.CharField(max_length=480, required=False, allow_blank=False)
    sender_id = serializers.CharField(max_length=11, required=False, allow_blank=True)
    save_customers = _TrueByDefaultBoolean(default=True)
    dry_run = serializers.BooleanField(default=False)
    # One per submission (the browser makes it up): sending the same token again never sends twice.
    client_token = serializers.CharField(min_length=8, max_length=64, required=False)

    def validate(self, attrs):
        if not any(k in attrs for k in ("category", "template_id", "message")):
            raise serializers.ValidationError("Choose a message type or write a message.")
        if not attrs.get("dry_run") and not attrs.get("client_token"):
            raise serializers.ValidationError({"client_token": "This field is required."})
        return attrs


class CampaignSerializer(serializers.ModelSerializer):
    """A bulk send and how it's going. Expects the queryset from bulk_views.campaigns_for(), which
    adds the per-status counts; they fall back to None if the instance wasn't loaded that way."""
    delivered = serializers.SerializerMethodField()
    sent = serializers.SerializerMethodField()
    in_queue = serializers.SerializerMethodField()
    delivery_failed = serializers.SerializerMethodField()
    cost_pesewas = serializers.SerializerMethodField()

    class Meta:
        model = Campaign
        fields = ["id", "status", "category", "body", "sender", "save_customers", "total", "accepted", "skipped",
                  "failed", "skipped_reasons", "delivered", "sent", "in_queue", "delivery_failed", "cost_pesewas",
                  "created_at", "finished_at"]
        read_only_fields = fields

    def get_delivered(self, obj):
        return getattr(obj, "n_delivered", None)

    def get_sent(self, obj):
        return getattr(obj, "n_sent", None)

    def get_in_queue(self, obj):
        return getattr(obj, "n_queued", None)

    def get_delivery_failed(self, obj):
        return getattr(obj, "n_failed", None)

    def get_cost_pesewas(self, obj):
        return getattr(obj, "n_cost", None) or 0
