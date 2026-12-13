"""The built-in template library: its wording is safe to send, it is saved and used without side effects on
the category defaults, and a message with an unfilled [blank] can never go out."""
import re

from django.test import SimpleTestCase

from common.testing import RedisAPITestCase, api_client, make_account

from . import template_library as lib
from .models import Customer, Message, MessageTemplate, Wallet
from .pricing import count_segments, price_for_segments
from .providers import MemoryProvider
from .templates import BULK_PLACEHOLDERS, resolve_body

ALL = [(i["id"], c["id"], t) for i in lib.INDUSTRIES for c in i["categories"] for t in c["templates"]]


class LibraryWordingTests(SimpleTestCase):
    def test_the_library_is_broad_enough_to_pick_from(self):
        self.assertGreaterEqual(len(lib.INDUSTRIES), 10)
        for industry in lib.INDUSTRIES:
            self.assertGreaterEqual(len(industry["categories"]), 2, industry["id"])
            self.assertTrue(industry["description"], industry["id"])
            for category in industry["categories"]:
                self.assertGreaterEqual(len(category["templates"]), 2, f'{industry["id"]}.{category["id"]}')
        self.assertGreaterEqual(len(ALL), 100)

    def test_ids_are_unique_and_url_safe(self):
        ids = [lib.template_id(i, c, t["slug"]) for i, c, t in ALL]
        self.assertEqual(len(ids), len(set(ids)))
        for value in ids:
            self.assertRegex(value, r"^[a-z_]+\.[a-z_]+\.[a-z_]+$")
            self.assertLessEqual(len(value), 80)
        self.assertEqual(set(ids), set(lib.BY_ID))

    def test_names_and_wording_are_not_duplicated_within_a_category(self):
        for ind in lib.INDUSTRIES:
            for cat in ind["categories"]:
                names = [t["name"] for t in cat["templates"]]
                bodies = [t["body"] for t in cat["templates"]]
                self.assertEqual(len(names), len(set(names)), cat["id"])
                self.assertEqual(len(bodies), len(set(bodies)), cat["id"])

    def test_only_tags_every_send_path_can_fill_in_are_used(self):
        for i, c, t in ALL:
            used = set(re.findall(r"\{(\w+)\}", t["body"]))
            self.assertLessEqual(used, BULK_PLACEHOLDERS, f'{i}.{c}.{t["slug"]}: {used - BULK_PLACEHOLDERS}')

    def test_every_square_bracket_is_a_known_blank(self):
        """A typo such as [tme] would be sent to a customer, because nothing would flag it as a blank."""
        for i, c, t in ALL:
            for token in re.findall(r"\[([^\]]*)\]", t["body"]):
                self.assertIn(token, lib.BLANKS, f'{i}.{c}.{t["slug"]}: [{token}]')
            self.assertNotIn("[", re.sub(r"\[[^\]]*\]", "", t["body"]))
            self.assertNotIn("]", re.sub(r"\[[^\]]*\]", "", t["body"]))

    def test_wording_is_plain_ascii_so_it_stays_cheap(self):
        for i, c, t in ALL:
            self.assertTrue(t["body"].isascii(), f'{i}.{c}.{t["slug"]} has non-ASCII characters')
            self.assertEqual(t["body"], " ".join(t["body"].split()), "stray whitespace")

    def test_the_longest_realistic_message_is_at_most_two_segments(self):
        for i, c, t in ALL:
            text = t["body"]
            for tag in ("customer_name", "first_name", "business_name"):
                text = text.replace("{" + tag + "}", "x" * 24)
            text = re.sub(r"\[[^\]]*\]", "x" * 12, text)
            self.assertLessEqual(count_segments(text), 2, f'{i}.{c}.{t["slug"]} ({len(text)} chars)')

    def test_wording_reads_like_a_message_not_a_fragment(self):
        for i, c, t in ALL:
            body = t["body"]
            self.assertTrue(body[0].isupper(), f"{i}.{c}.{t['slug']} starts with {body[0]!r}")
            self.assertIn(body[-1], ".!?}]", f"{i}.{c}.{t['slug']} doesn't end like a sentence")

    def test_no_wording_promises_a_result_or_asks_for_secrets(self):
        banned = re.compile(r"\b(guarantee|guaranteed|approved|cure|risk-free|100%|pin number|send your pin|password is)\b", re.I)
        for i, c, t in ALL:
            self.assertIsNone(banned.search(t["body"]), f'{i}.{c}.{t["slug"]}')

    def test_blank_detection(self):
        self.assertEqual(lib.blanks_in("See you on [date] at [time], [date]."), ["date", "time"])
        self.assertEqual(lib.blanks_in("Nothing to fill in here."), [])
        self.assertEqual(lib.blanks_in("[URGENT] and [random thing]"), [])   # only our own blanks are policed


class LibraryApiTests(RedisAPITestCase):
    def setUp(self):
        super().setUp()
        self.user, self.org, self.key, self.raw = make_account(balance=5000)
        self.client.force_login(self.user)
        self.order_ready = "food.orders.order_ready"

    def save(self, source=None, **extra):
        body = {"category": "custom", "name": "Order ready", "body": lib.BY_ID[self.order_ready]["body"]}
        if source is not None:
            body["source"] = source
        body.update(extra)
        return self.client.post("/api/templates", body, format="json")

    def test_the_library_needs_a_login(self):
        self.client.logout()
        self.assertEqual(self.client.get("/api/templates/library").status_code, 403)

    def test_the_library_lists_industries_categories_and_wording(self):
        res = self.client.get("/api/templates/library")
        self.assertEqual(res.status_code, 200)
        ids = [i["id"] for i in res.data["industries"]]
        self.assertIn("food", ids)
        food = next(i for i in res.data["industries"] if i["id"] == "food")
        item = food["categories"][0]["templates"][0]
        self.assertEqual(set(item), {"id", "name", "body", "blanks"})
        self.assertEqual(item["id"], "food.orders.order_confirmed")
        self.assertEqual(item["blanks"], ["order number", "time"])
        self.assertEqual(res.data["blanks"], list(lib.BLANKS))   # the dashboard highlights exactly the blanks the server refuses

    def test_saving_library_wording_makes_a_separate_entry_never_a_default(self):
        res = self.save(source=self.order_ready, category="birthday", is_default=True)   # even if asked to be a default
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data["source"], self.order_ready)
        self.assertEqual(res.data["category"], "custom")
        self.assertFalse(res.data["is_default"])

    def test_the_same_library_wording_can_only_be_saved_once(self):
        self.assertEqual(self.save(source=self.order_ready).status_code, 201)
        res = self.save(source=self.order_ready)
        self.assertEqual(res.status_code, 409)
        self.assertEqual(res.data["error"]["code"], "template_already_saved")
        self.assertEqual(MessageTemplate.objects.filter(organization=self.org).count(), 1)

    def test_an_unknown_library_id_is_refused(self):
        res = self.save(source="food.orders.nope")
        self.assertEqual(res.status_code, 400)
        self.assertEqual(MessageTemplate.objects.count(), 0)

    def test_where_a_template_came_from_cannot_be_changed_later(self):
        tid = self.save(source=self.order_ready).data["id"]
        res = self.client.patch(f"/api/templates/{tid}", {"source": "food.orders.order_confirmed", "name": "Mine"}, format="json")
        self.assertEqual(res.status_code, 200, res.data)
        row = MessageTemplate.objects.get(pk=tid)
        self.assertEqual((row.source, row.name), (self.order_ready, "Mine"))

    def test_a_saved_library_template_can_be_edited_and_deleted(self):
        tid = self.save(source=self.order_ready).data["id"]
        self.assertEqual(self.client.patch(f"/api/templates/{tid}", {"body": "Hi {first_name}, ready!"}, format="json").status_code, 200)
        self.assertEqual(self.client.delete(f"/api/templates/{tid}").status_code, 204)
        self.assertFalse(MessageTemplate.objects.filter(organization=self.org).exists())

    def test_the_list_keeps_the_suggestion_for_every_category_and_adds_the_saved_copy(self):
        self.save(source=self.order_ready)
        rows = self.client.get("/api/templates").data["results"]
        self.assertEqual(sorted(r["category"] for r in rows if r["is_suggested"]),
                         ["birthday", "custom", "holiday", "thank_you", "welcome"])
        self.assertEqual([r["source"] for r in rows if r["source"]], [self.order_ready])

    def test_a_saved_library_copy_never_answers_to_the_bare_custom_category(self):
        self.save(source=self.order_ready)
        body, template, category = resolve_body(org=self.org, category="custom")
        self.assertIsNone(template)
        self.assertEqual(body, "Hi {customer_name}, this is {business_name}.")

    def test_templates_are_private_to_each_organization(self):
        tid = self.save(source=self.order_ready).data["id"]
        other_user, _, _, _ = make_account(email="two@example.com", org_name="Other Ltd")
        self.client.force_login(other_user)
        self.assertEqual(self.client.delete(f"/api/templates/{tid}").status_code, 404)
        self.assertEqual(self.save(source=self.order_ready).status_code, 201)     # their own copy is allowed

    def test_a_template_limit_stops_runaway_saving(self):
        for n in range(60):
            MessageTemplate.objects.create(organization=self.org, category="custom", name=f"t{n}", body="x")
        res = self.save(source=self.order_ready)
        self.assertEqual(res.status_code, 400)
        self.assertEqual(res.data["error"]["code"], "too_many_templates")


class BlankGuardTests(RedisAPITestCase):
    """A message that still contains [time] or [amount] must not be charged, queued or sent, on any route."""

    def setUp(self):
        super().setUp()
        self.user, self.org, self.key, self.raw = make_account(balance=5000)
        self.client.force_login(self.user)
        self.customer = Customer.objects.create(organization=self.org, phone="+233241112222", name="Ama Mensah")
        self.tpl = MessageTemplate.objects.create(
            organization=self.org, category="custom", name="Ready", source="food.orders.order_ready",
            body=lib.BY_ID["food.orders.order_confirmed"]["body"])
        self.balance = Wallet.objects.get(organization=self.org).balance_pesewas

    def assert_nothing_happened(self, res):
        self.assertEqual(res.status_code, 400, res.data)
        self.assertEqual(res.data["error"]["code"], "unfilled_blank")
        self.assertEqual(Message.objects.count(), 0)
        self.assertEqual(MemoryProvider.outbox, [])
        self.assertEqual(Wallet.objects.get(organization=self.org).balance_pesewas, self.balance)

    def test_dashboard_sending_the_template_as_is_is_refused_and_names_the_blanks(self):
        res = self.client.post(f"/api/customers/{self.customer.id}/messages", {"template_id": str(self.tpl.id)}, format="json")
        self.assert_nothing_happened(res)
        self.assertIn("[order number]", res.data["error"]["message"])
        self.assertIn("[time]", res.data["error"]["message"])

    def test_dashboard_sending_edited_text_that_still_has_a_blank_is_refused(self):
        res = self.client.post(f"/api/customers/{self.customer.id}/messages",
                               {"message": "Ready at [time] today, {first_name}."}, format="json")
        self.assert_nothing_happened(res)

    def test_the_public_api_refuses_them_too(self):
        res = api_client(self.raw).post("/api/v1/messages/send", {"to": "0241112222", "template_id": str(self.tpl.id)}, format="json")
        self.assert_nothing_happened(res)

    def test_filled_in_wording_sends_normally(self):
        text = "Hi {first_name}, your order 1042 is confirmed. It will be ready in about 20 minutes."
        with self.captureOnCommitCallbacks(execute=True):
            res = self.client.post(f"/api/customers/{self.customer.id}/messages", {"message": text}, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data["body"], "Hi Ama, your order 1042 is confirmed. It will be ready in about 20 minutes.")
        self.assertEqual(len(MemoryProvider.outbox), 1)

    def test_square_brackets_that_are_not_ours_are_left_alone(self):
        with self.captureOnCommitCallbacks(execute=True):
            res = self.client.post(f"/api/customers/{self.customer.id}/messages", {"message": "[NEW] Offers at Acme"}, format="json")
        self.assertEqual(res.status_code, 201, res.data)

    def test_bulk_review_and_send_refuse_a_message_with_a_blank(self):
        for dry in ("true", "false"):
            res = self.client.post("/api/bulk", {"numbers": "0241234567", "message": "Ready at [time], {first_name}.",
                                                 "category": "custom", "client_token": f"tok-{dry}-0001", "dry_run": dry},
                                   format="multipart")
            self.assertEqual(res.status_code, 400, res.data)
            self.assertEqual(res.data["error"]["code"], "unfilled_blank")
        self.assertEqual(Message.objects.count(), 0)
        self.assertEqual(Wallet.objects.get(organization=self.org).balance_pesewas, self.balance)

    def test_bulk_accepts_library_wording_once_filled_in(self):
        text = "Hi {first_name}, the {business_name} sale is on: 20% off shoes. Ends Friday."
        res = self.client.post("/api/bulk", {"numbers": "0241234567", "message": text, "category": "custom",
                                             "client_token": "tok-fill-0001", "dry_run": "true"}, format="multipart")
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(res.data["summary"]["to_send"], 1)


class BirthdayLibraryTests(RedisAPITestCase):
    """A saved library message can be the automatic birthday message, as long as nobody has to fill anything in."""

    def setUp(self):
        super().setUp()
        self.user, self.org, self.key, self.raw = make_account(balance=5000)
        self.client.force_login(self.user)
        self.plain = MessageTemplate.objects.create(
            organization=self.org, category="custom", name="Thanks", source="general.feedback.feedback_request",
            body="Hi {first_name}, thank you for choosing {business_name}.")
        self.blank = MessageTemplate.objects.create(
            organization=self.org, category="custom", name="Ready", source="food.orders.order_confirmed",
            body=lib.BY_ID["food.orders.order_confirmed"]["body"])
        self.mine = MessageTemplate.objects.create(
            organization=self.org, category="custom", name="Mine", body="My own wording.")

    def choose(self, template):
        return self.client.patch("/api/settings", {"birthday_template": str(template.id) if template else None}, format="json")

    def run_birthdays(self):
        import datetime
        today = datetime.date(2026, 6, 15)
        Customer.objects.create(organization=self.org, phone="+233241112222", name="Ama Mensah",
                                birthday=datetime.date(1990, today.month, today.day))
        from .customers import send_birthday_messages
        with self.captureOnCommitCallbacks(execute=True):
            return send_birthday_messages(today=today)

    def test_nothing_is_chosen_by_default_and_the_usual_birthday_message_goes_out(self):
        self.assertIsNone(self.client.get("/api/settings").data["birthday_template"])
        self.assertEqual(self.run_birthdays()["sent"], 1)
        self.assertIn("Happy birthday, Ama Mensah", Message.objects.get().body)

    def test_a_chosen_library_message_is_what_goes_out_and_is_filed_as_a_birthday_message(self):
        res = self.choose(self.plain)
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(res.data["birthday_template"], str(self.plain.id))
        self.assertEqual(self.run_birthdays()["sent"], 1)
        message = Message.objects.get()
        self.assertEqual(message.body, "Hi Ama, thank you for choosing " + self.org.name + ".")
        self.assertEqual(message.category, "birthday")
        self.assertEqual(message.template_id, self.plain.id)
        self.assertEqual(len(MemoryProvider.outbox), 1)

    def test_choosing_it_changes_no_category_default(self):
        self.choose(self.plain)
        body, template, category = resolve_body(org=self.org, category="birthday")
        self.assertIsNone(template)
        self.assertIn("Happy birthday", body)

    def test_it_can_be_unchosen_to_go_back_to_the_usual_message(self):
        self.choose(self.plain)
        self.assertIsNone(self.choose(None).data["birthday_template"])
        self.run_birthdays()
        self.assertIn("Happy birthday", Message.objects.get().body)

    def test_deleting_the_chosen_message_falls_back_rather_than_stopping_birthdays(self):
        self.choose(self.plain)
        self.assertEqual(self.client.delete(f"/api/templates/{self.plain.id}").status_code, 204)
        self.assertIsNone(self.client.get("/api/settings").data["birthday_template"])
        self.assertEqual(self.run_birthdays()["sent"], 1)
        self.assertIn("Happy birthday", Message.objects.get().body)

    def test_a_message_with_blanks_is_refused_because_nobody_is_there_to_fill_them_in(self):
        res = self.choose(self.blank)
        self.assertEqual(res.status_code, 400)
        self.assertEqual(res.data["error"]["code"], "birthday_template_has_blanks")
        self.assertIn("[order number]", res.data["error"]["message"])
        self.assertIsNone(self.client.get("/api/settings").data["birthday_template"])

    def test_the_chosen_message_cannot_later_be_edited_to_contain_a_blank(self):
        self.choose(self.plain)
        res = self.client.patch(f"/api/templates/{self.plain.id}", {"body": "See you at [time]."}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertEqual(res.data["error"]["code"], "birthday_template_has_blanks")
        self.plain.refresh_from_db()
        self.assertNotIn("[time]", self.plain.body)
        ok = self.client.patch(f"/api/templates/{self.plain.id}", {"body": "Happy birthday {first_name}!"}, format="json")
        self.assertEqual(ok.status_code, 200)

    def test_a_message_that_is_not_the_chosen_one_can_still_be_edited_freely(self):
        self.choose(self.plain)
        res = self.client.patch(f"/api/templates/{self.blank.id}", {"body": "See you at [time]."}, format="json")
        self.assertEqual(res.status_code, 200)

    def test_only_library_wording_can_be_chosen(self):
        res = self.choose(self.mine)
        self.assertEqual(res.status_code, 400)
        self.assertEqual(res.data["error"]["code"], "not_a_library_template")

    def test_another_organizations_template_cannot_be_chosen(self):
        _, other_org, _, _ = make_account(email="other@example.com", org_name="Other Ltd")
        theirs = MessageTemplate.objects.create(organization=other_org, category="custom", name="T",
                                                body="Hi.", source="general.feedback.feedback_request")
        res = self.choose(theirs)
        self.assertEqual(res.status_code, 404)
        self.assertIsNone(self.client.get("/api/settings").data["birthday_template"])
        self.assertEqual(self.client.patch("/api/settings", {"birthday_template": "not-a-uuid"}, format="json").status_code, 404)

    def test_the_templates_list_says_which_one_is_used_for_birthdays(self):
        self.choose(self.plain)
        rows = {r["name"]: r["used_for_birthday"] for r in self.client.get("/api/templates").data["results"]}
        self.assertTrue(rows["Thanks"])
        self.assertFalse(rows["Ready"])
        self.assertFalse(rows["Happy birthday"])   # the built-in suggestion

    def test_the_birthday_toggle_still_works_alongside(self):
        self.choose(self.plain)
        res = self.client.patch("/api/settings", {"birthday_messages_enabled": False}, format="json")
        self.assertFalse(res.data["birthday_messages_enabled"])
        self.assertEqual(res.data["birthday_template"], str(self.plain.id))
        self.assertEqual(self.run_birthdays()["sent"], 0)
