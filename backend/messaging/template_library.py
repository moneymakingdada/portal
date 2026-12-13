"""A built-in library of ready-made message wording, grouped by industry and then by what the message is for.

An organization browses it from the Templates page (or the picker in the send forms), picks a wording, and either
sends it as is or saves its own copy to edit. Nothing here is sent automatically.

Rules the wording follows (tests/test_template_library.py enforces them):
- Only the tags every send path can fill in: {customer_name}, {first_name} and {business_name}.
- Anything we can't know (a date, a time, an amount, an order number) is a lowercase blank in square brackets,
  such as [time]. The dashboard highlights blanks, and a message that still contains one is refused, so a
  "[time]" can never reach a customer.
- Plain characters only, so a message stays at one or two SMS segments (no curly quotes, no emoji).
- No promises about prices, results, medical outcomes or approvals: it is wording, not a claim.
"""
import re

# The only blanks a library template may use. Each one is refused at send time if it is still in the text.
BLANKS = (
    "date", "time", "day", "amount", "balance", "order number", "reference", "item", "product", "service", "name",
    "address", "location", "link", "number", "phone number", "deadline", "discount", "offer", "event", "class",
    "course", "room", "venue", "amount due", "due date", "stylist", "doctor", "pickup point", "driver", "plate number",
    "tracking number", "delivery time", "check-in time", "check-out time", "booking number", "ticket type",
)
_BLANK_RE = re.compile(r"\[(" + "|".join(re.escape(b) for b in sorted(BLANKS, key=len, reverse=True)) + r")\]")

LIBRARY_PLACEHOLDERS = {"customer_name", "first_name", "business_name"}


def blanks_in(body: str) -> list[str]:
    """Blank names (without the brackets) still present in `body`, in order of first use."""
    seen: list[str] = []
    for name in _BLANK_RE.findall(body or ""):
        if name not in seen:
            seen.append(name)
    return seen


def _t(slug: str, name: str, body: str) -> dict:
    return {"slug": slug, "name": name, "body": body}


# Each industry: id, name, a line on who it is for, and categories (what the message is for) with templates.
INDUSTRIES = [
    {
        "id": "general", "name": "Any business",
        "description": "Wording that suits almost any business.",
        "categories": [
            {"id": "orders", "name": "Orders and payments", "templates": [
                _t("order_received", "Order received",
                   "Hi {first_name}, we have received your order [order number]. Thank you for choosing {business_name}."),
                _t("payment_received", "Payment received",
                   "Hi {first_name}, we have received your payment of GHS [amount]. Thank you! Ref: [reference]. - {business_name}"),
                _t("payment_reminder", "Payment reminder",
                   "Hi {first_name}, a friendly reminder that GHS [amount due] is due on [due date]. Thank you, {business_name}."),
                _t("overdue_notice", "Overdue payment",
                   "Hi {first_name}, your payment of GHS [amount due] was due on [due date]. Please settle it when you can, "
                   "or call us if you need help. - {business_name}"),
            ]},
            {"id": "appointments", "name": "Appointments", "templates": [
                _t("appointment_confirmed", "Appointment confirmed",
                   "Hi {first_name}, your appointment with {business_name} is confirmed for [date] at [time]. See you then!"),
                _t("appointment_reminder", "Appointment reminder",
                   "Reminder: you have an appointment with {business_name} tomorrow, [date] at [time]. "
                   "Please call us if you need to change it."),
                _t("missed_appointment", "Missed appointment",
                   "Hi {first_name}, we missed you today. Would you like to book another time with {business_name}?"),
            ]},
            {"id": "feedback", "name": "Feedback and reviews", "templates": [
                _t("feedback_request", "Ask for feedback",
                   "Hi {first_name}, thank you for choosing {business_name}. How did we do? Your feedback helps us improve."),
                _t("review_request", "Ask for a review",
                   "Hi {first_name}, if you enjoyed your experience with {business_name}, a short review at [link] would mean a lot."),
                _t("apology", "Apology for a problem",
                   "Hi {first_name}, we are sorry about the trouble you had with {business_name}. We would like to make it right. "
                   "Please call us on [phone number]."),
            ]},
            {"id": "promotions", "name": "Offers and news", "templates": [
                _t("special_offer", "Special offer",
                   "Hi {first_name}, {business_name} has a special offer for you: [offer]. Valid until [deadline]."),
                _t("new_product", "New arrival",
                   "Hi {first_name}, something new at {business_name}: [product]. Come and see it!"),
                _t("closing_notice", "Opening hours change",
                   "Notice from {business_name}: we will be closed on [date]. We reopen on [day]. Thank you for understanding."),
                _t("new_location", "We have moved",
                   "Hi {first_name}, {business_name} has a new address: [address]. We look forward to seeing you."),
            ]},
        ],
    },
    {
        "id": "food", "name": "Restaurants, bakeries and food",
        "description": "Restaurants, chop bars, bakeries, catering and food delivery.",
        "categories": [
            {"id": "orders", "name": "Orders", "templates": [
                _t("order_confirmed", "Order confirmed",
                   "Hi {first_name}, your order [order number] at {business_name} is confirmed. It will be ready in about [time]."),
                _t("order_ready", "Order ready for pickup",
                   "Hi {first_name}, your order [order number] is ready for pickup at {business_name}. Enjoy your meal!"),
                _t("out_for_delivery", "Out for delivery",
                   "Hi {first_name}, your order from {business_name} is on its way. Our rider [driver] will reach you around [delivery time]."),
                _t("catering_quote", "Catering booking confirmed",
                   "Hi {first_name}, your catering booking for [date] is confirmed with {business_name}. "
                   "We will call you a day before to confirm details."),
            ]},
            {"id": "reservations", "name": "Reservations", "templates": [
                _t("table_confirmed", "Table reserved",
                   "Hi {first_name}, your table at {business_name} is reserved for [date] at [time]. We look forward to hosting you."),
                _t("table_reminder", "Reservation reminder",
                   "Reminder: your table at {business_name} is booked for today at [time]. Please call us if your plans change."),
            ]},
            {"id": "promotions", "name": "Offers", "templates": [
                _t("daily_special", "Today's special",
                   "Hi {first_name}, today at {business_name}: [offer]. Come hungry!"),
                _t("loyalty_treat", "Loyalty treat",
                   "Hi {first_name}, thank you for being a regular at {business_name}. Enjoy [discount] on your next visit."),
                _t("cake_orders", "Order ahead for an occasion",
                   "Hi {first_name}, planning a celebration? Order early from {business_name} for [event] so we can make it perfect."),
            ]},
        ],
    },
    {
        "id": "retail", "name": "Shops, fashion and retail",
        "description": "Shops, boutiques, supermarkets, tailors and online sellers.",
        "categories": [
            {"id": "orders", "name": "Orders and pickups", "templates": [
                _t("order_ready", "Order ready",
                   "Hi {first_name}, your order [order number] is ready for pickup at {business_name}."),
                _t("item_restocked", "Back in stock",
                   "Hi {first_name}, good news: [item] is back in stock at {business_name}. Come early while it lasts."),
                _t("tailoring_ready", "Outfit ready",
                   "Hi {first_name}, your outfit is ready for collection at {business_name}. Please bring your receipt."),
                _t("delivery_update", "Delivery update",
                   "Hi {first_name}, your order [order number] from {business_name} is on its way and should arrive by [delivery time]."),
            ]},
            {"id": "promotions", "name": "Sales and new stock", "templates": [
                _t("sale", "Sale announcement",
                   "Hi {first_name}, the {business_name} sale is on: [offer]. Ends [deadline]."),
                _t("new_stock", "New arrivals",
                   "Hi {first_name}, new arrivals have landed at {business_name}: [product]. Visit us this week."),
                _t("festive_offer", "Festive shopping",
                   "Hi {first_name}, get ready for the season with {business_name}. [offer] until [deadline]."),
            ]},
            {"id": "loyalty", "name": "Loyalty", "templates": [
                _t("loyalty_reward", "Loyalty reward",
                   "Hi {first_name}, thank you for shopping with {business_name}. You have earned [discount] off your next purchase."),
                _t("vip_preview", "Early access for regulars",
                   "Hi {first_name}, as one of our regular customers you get early access to [offer] at {business_name}."),
            ]},
        ],
    },
    {
        "id": "beauty", "name": "Salons, barbers and beauty",
        "description": "Hair salons, barbers, spas, makeup artists and nail studios.",
        "categories": [
            {"id": "bookings", "name": "Bookings", "templates": [
                _t("booking_confirmed", "Booking confirmed",
                   "Hi {first_name}, your [service] at {business_name} is booked for [date] at [time]. See you soon!"),
                _t("booking_reminder", "Booking reminder",
                   "Reminder: your appointment at {business_name} is tomorrow, [date] at [time]. Please arrive 10 minutes early."),
                _t("running_late", "We are running late",
                   "Hi {first_name}, we are running a little behind at {business_name}. Your new time is [time]. Sorry for the wait."),
            ]},
            {"id": "aftercare", "name": "After your visit", "templates": [
                _t("thank_you_visit", "Thanks for visiting",
                   "Thank you for visiting {business_name}, {first_name}! We hope you love your look."),
                _t("rebook", "Time to rebook",
                   "Hi {first_name}, it has been a few weeks since your last visit to {business_name}. Ready to book again?"),
                _t("review", "Ask for a review",
                   "Hi {first_name}, loved your visit? A short review at [link] helps {business_name} grow."),
            ]},
            {"id": "promotions", "name": "Offers", "templates": [
                _t("package_offer", "Package or bridal offer",
                   "Hi {first_name}, {business_name} has [offer] this month. Book your slot today."),
                _t("quiet_day", "Quiet-day discount",
                   "Hi {first_name}, enjoy [discount] at {business_name} on [day]. Limited slots available."),
            ]},
        ],
    },
    {
        "id": "health", "name": "Clinics, pharmacies and wellness",
        "description": "Clinics, pharmacies, dental practices, labs, gyms and wellness centres. Never put medical details in an SMS.",
        "categories": [
            {"id": "appointments", "name": "Appointments", "templates": [
                _t("appointment_confirmed", "Appointment confirmed",
                   "Hi {first_name}, your appointment at {business_name} is confirmed for [date] at [time]."),
                _t("appointment_reminder", "Appointment reminder",
                   "Reminder: you have an appointment at {business_name} on [date] at [time]. Please bring your ID and any previous records."),
                _t("follow_up_visit", "Follow-up visit",
                   "Hi {first_name}, it is time for your follow-up visit at {business_name}. Please call [phone number] to book."),
            ]},
            {"id": "pharmacy", "name": "Pharmacy and results", "templates": [
                _t("prescription_ready", "Order ready for collection",
                   "Hi {first_name}, your order is ready for collection at {business_name}. We are open until [time]."),
                _t("refill_reminder", "Refill reminder",
                   "Hi {first_name}, it may be time to restock your regular order at {business_name}. Call or visit us to arrange it."),
                _t("results_ready", "Results ready",
                   "Hi {first_name}, your results are ready at {business_name}. Please collect them or call us on [phone number]."),
            ]},
            {"id": "wellness", "name": "Gyms and wellness", "templates": [
                _t("membership_renewal", "Membership renewal",
                   "Hi {first_name}, your {business_name} membership ends on [due date]. Renew to keep your place."),
                _t("class_reminder", "Class reminder",
                   "Reminder: your [class] at {business_name} starts at [time] today. See you there!"),
            ]},
        ],
    },
    {
        "id": "education", "name": "Schools and training",
        "description": "Schools, colleges, tutors, training centres and driving schools.",
        "categories": [
            {"id": "fees", "name": "Fees", "templates": [
                _t("fee_reminder", "Fee reminder",
                   "Dear parent or guardian, a reminder from {business_name}: fees of GHS [amount due] are due by [due date]. Thank you."),
                _t("fee_received", "Fee payment received",
                   "Dear parent or guardian, {business_name} has received GHS [amount]. Ref: [reference]. Thank you."),
                _t("fee_overdue", "Fee overdue",
                   "Dear parent or guardian, fees of GHS [amount due] at {business_name} are overdue. Please contact the office on [phone number]."),
            ]},
            {"id": "school_life", "name": "School updates", "templates": [
                _t("reopening", "School reopening",
                   "Notice from {business_name}: school reopens on [date]. Please make sure all learners are ready."),
                _t("meeting", "Parents' meeting",
                   "Dear parent or guardian, {business_name} invites you to a meeting on [date] at [time], venue: [venue]. Your attendance matters."),
                _t("results_out", "Reports ready",
                   "Dear parent or guardian, term reports are ready at {business_name}. Please collect them on [date]."),
                _t("closure", "Unexpected closure",
                   "Notice from {business_name}: classes are cancelled on [date]. We will update you about the next steps."),
            ]},
            {"id": "training", "name": "Training and classes", "templates": [
                _t("enrolment", "Enrolment confirmed",
                   "Hi {first_name}, you are enrolled in [course] at {business_name}. Classes start on [date]. Welcome!"),
                _t("class_reminder", "Class reminder",
                   "Reminder: your [class] at {business_name} starts at [time] on [day]."),
                _t("exam_reminder", "Exam or test reminder",
                   "Hi {first_name}, your [event] with {business_name} is on [date] at [time]. Good luck!"),
            ]},
        ],
    },
    {
        "id": "finance", "name": "Loans, susu and insurance",
        "description": "Microfinance, susu collectors, savings groups, insurance agents and cooperatives.",
        "categories": [
            {"id": "repayments", "name": "Repayments and contributions", "templates": [
                _t("repayment_reminder", "Repayment reminder",
                   "Hi {first_name}, your repayment of GHS [amount due] with {business_name} is due on [due date]. Thank you."),
                _t("repayment_received", "Repayment received",
                   "Hi {first_name}, {business_name} has received GHS [amount]. Your balance is GHS [balance]. Ref: [reference]."),
                _t("contribution_reminder", "Contribution reminder",
                   "Hi {first_name}, your contribution of GHS [amount due] to {business_name} is due on [due date]."),
                _t("missed_payment", "Missed payment",
                   "Hi {first_name}, we did not receive your payment due on [due date] at {business_name}. Please contact us on [phone number]."),
            ]},
            {"id": "policies", "name": "Policies and renewals", "templates": [
                _t("policy_renewal", "Policy renewal",
                   "Hi {first_name}, your {business_name} policy expires on [due date]. Contact us to renew."),
                _t("claim_update", "Claim update",
                   "Hi {first_name}, there is an update on your claim [reference] with {business_name}. Please call [phone number]."),
            ]},
            {"id": "safety", "name": "Staying safe", "templates": [
                _t("scam_warning", "Fraud warning",
                   "Notice from {business_name}: we will never ask for your PIN or password by SMS or phone. Report suspicious calls to [phone number]."),
                _t("new_number", "Our contact has changed",
                   "Notice from {business_name}: our phone line is now [phone number]. "
                   "We will never ask for your PIN or password."),
            ]},
        ],
    },
    {
        "id": "property", "name": "Real estate and rentals",
        "description": "Estate agents, landlords, property managers and short-let hosts.",
        "categories": [
            {"id": "rent", "name": "Rent", "templates": [
                _t("rent_due", "Rent due soon",
                   "Hi {first_name}, your rent of GHS [amount due] for [address] is due on [due date]. Thank you. - {business_name}"),
                _t("rent_received", "Rent received",
                   "Hi {first_name}, we have received your rent of GHS [amount]. Ref: [reference]. Thank you. - {business_name}"),
                _t("rent_overdue", "Rent overdue",
                   "Hi {first_name}, your rent for [address] was due on [due date]. Please make payment or call us on [phone number]. - {business_name}"),
            ]},
            {"id": "viewings", "name": "Viewings and visits", "templates": [
                _t("viewing_confirmed", "Viewing confirmed",
                   "Hi {first_name}, your viewing of [address] is confirmed for [date] at [time]. - {business_name}"),
                _t("maintenance_visit", "Maintenance visit",
                   "Hi {first_name}, our technician will visit [address] on [date] around [time]. Please make sure someone is available. - {business_name}"),
                _t("new_listing", "New listing",
                   "Hi {first_name}, a new property that may suit you is available: [item]. Call {business_name} on [phone number] to view."),
            ]},
        ],
    },
    {
        "id": "travel", "name": "Hotels, travel and tours",
        "description": "Hotels, guest houses, lodges, travel agents and tour operators.",
        "categories": [
            {"id": "bookings", "name": "Bookings", "templates": [
                _t("booking_confirmed", "Booking confirmed",
                   "Hi {first_name}, your booking [booking number] at {business_name} is confirmed. Check-in: [check-in time] on [date]."),
                _t("pre_arrival", "Before you arrive",
                   "Hi {first_name}, we look forward to welcoming you to {business_name} on [date]. Our address is [address]. Call [phone number] if you need directions."),
                _t("checkout_reminder", "Check-out reminder",
                   "Good morning, {first_name}. Check-out at {business_name} is at [check-out time]. Thank you for staying with us."),
            ]},
            {"id": "after_stay", "name": "After your stay", "templates": [
                _t("stay_thanks", "Thanks for staying",
                   "Thank you for staying at {business_name}, {first_name}. We hope to host you again soon."),
                _t("stay_review", "Ask for a review",
                   "Hi {first_name}, how was your stay at {business_name}? A short review at [link] would help us a lot."),
            ]},
            {"id": "tours", "name": "Tours and trips", "templates": [
                _t("tour_reminder", "Tour reminder",
                   "Reminder: your tour with {business_name} starts on [date] at [time]. Meeting point: [pickup point]."),
                _t("tour_offer", "Seasonal travel offer",
                   "Hi {first_name}, {business_name} has [offer] for [event]. Seats are limited, so book early."),
            ]},
        ],
    },
    {
        "id": "transport", "name": "Transport and logistics",
        "description": "Couriers, dispatch riders, haulage, ride services and travel companies.",
        "categories": [
            {"id": "deliveries", "name": "Deliveries", "templates": [
                _t("pickup_scheduled", "Pickup scheduled",
                   "Hi {first_name}, {business_name} will pick up your parcel on [date] around [time]. Please have it ready."),
                _t("out_for_delivery", "Out for delivery",
                   "Hi {first_name}, your parcel [tracking number] from {business_name} is out for delivery. Rider: [driver], phone [phone number]."),
                _t("delivered", "Delivered",
                   "Hi {first_name}, your parcel [tracking number] has been delivered. Thank you for using {business_name}."),
                _t("delay", "Delay notice",
                   "Hi {first_name}, your delivery with {business_name} is delayed. The new time is [delivery time]. Sorry for the inconvenience."),
            ]},
            {"id": "trips", "name": "Trips and seats", "templates": [
                _t("seat_confirmed", "Seat booked",
                   "Hi {first_name}, your seat on the [date] trip to [location] is confirmed. Boarding at [time], [pickup point]. - {business_name}"),
                _t("driver_assigned", "Driver on the way",
                   "Hi {first_name}, your driver [driver], vehicle [plate number], is on the way to [pickup point]. - {business_name}"),
                _t("trip_cancelled", "Trip cancelled",
                   "Notice from {business_name}: the trip on [date] is cancelled. Please call [phone number] to rebook or get help."),
            ]},
        ],
    },
    {
        "id": "community", "name": "Churches and community groups",
        "description": "Churches, mosques, associations, clubs, alumni groups and communities.",
        "categories": [
            {"id": "gatherings", "name": "Services and meetings", "templates": [
                _t("service_reminder", "Service reminder",
                   "Dear {first_name}, you are warmly invited to {business_name} on [day] at [time], [venue]. All are welcome."),
                _t("meeting_notice", "Meeting notice",
                   "Notice from {business_name}: our next meeting is on [date] at [time], [venue]. Your presence matters."),
                _t("special_event", "Special event",
                   "Dear {first_name}, join us at {business_name} for [event] on [date] at [venue]. Bring a friend."),
            ]},
            {"id": "care", "name": "Care and celebrations", "templates": [
                _t("get_well", "Get well soon",
                   "Dear {first_name}, everyone at {business_name} is thinking of you and praying for your quick recovery."),
                _t("congratulations", "Congratulations",
                   "Dear {first_name}, congratulations from all of us at {business_name}. We celebrate with you."),
                _t("condolence", "With sympathy",
                   "Dear {first_name}, we at {business_name} are sorry for your loss and are with you in prayer."),
            ]},
            {"id": "giving", "name": "Dues and giving", "templates": [
                _t("dues_reminder", "Dues reminder",
                   "Dear {first_name}, a gentle reminder that dues of GHS [amount due] for {business_name} are due by [due date]. Thank you."),
                _t("giving_thanks", "Thank you for giving",
                   "Dear {first_name}, thank you for your kind support to {business_name}. May it come back to you many times over."),
            ]},
        ],
    },
    {
        "id": "events", "name": "Events and entertainment",
        "description": "Event planners, venues, DJs, photographers, ticket sellers and organisers.",
        "categories": [
            {"id": "tickets", "name": "Tickets and registration", "templates": [
                _t("ticket_confirmed", "Ticket confirmed",
                   "Hi {first_name}, your [ticket type] ticket for [event] is confirmed. Ref: [reference]. - {business_name}"),
                _t("registration_confirmed", "Registration confirmed",
                   "Hi {first_name}, you are registered for [event] on [date]. We look forward to seeing you. - {business_name}"),
            ]},
            {"id": "event_day", "name": "Event updates", "templates": [
                _t("event_reminder", "Event reminder",
                   "Reminder: [event] is on [date] at [venue]. Doors open at [time]. - {business_name}"),
                _t("venue_change", "Venue or time change",
                   "Important: [event] has moved to [venue] at [time] on [date]. - {business_name}"),
                _t("event_cancelled", "Event cancelled",
                   "Notice from {business_name}: [event] on [date] is cancelled. Please call [phone number] about your ticket."),
            ]},
            {"id": "bookings", "name": "Bookings and after the event", "templates": [
                _t("booking_deposit", "Deposit received",
                   "Hi {first_name}, we have received your deposit of GHS [amount] for [event] on [date]. Balance due: GHS [balance]. - {business_name}"),
                _t("event_thanks", "Thank you for coming",
                   "Thank you for being part of [event], {first_name}. We hope to see you again. - {business_name}"),
            ]},
        ],
    },
    {
        "id": "services", "name": "Repairs, trades and professional services",
        "description": "Mechanics, electricians, plumbers, cleaners, accountants, lawyers and consultants.",
        "categories": [
            {"id": "jobs", "name": "Jobs and visits", "templates": [
                _t("visit_scheduled", "Visit scheduled",
                   "Hi {first_name}, {business_name} will visit you on [date] around [time] for [service]."),
                _t("on_the_way", "On our way",
                   "Hi {first_name}, our team from {business_name} is on the way and should reach you around [time]."),
                _t("job_done", "Job completed",
                   "Hi {first_name}, your [item] is ready. Please collect it from {business_name} or call [phone number] to arrange delivery."),
                _t("quote_followup", "Quote follow-up",
                   "Hi {first_name}, following up on the quote we sent for [service]. Please let {business_name} know if you would like to go ahead."),
            ]},
            {"id": "invoices", "name": "Invoices and deadlines", "templates": [
                _t("invoice_sent", "Invoice sent",
                   "Hi {first_name}, {business_name} has sent invoice [reference] for GHS [amount due]. It is due on [due date]."),
                _t("deadline_reminder", "Deadline reminder",
                   "Hi {first_name}, a reminder from {business_name}: [event] is due by [deadline]. Please send what we need."),
                _t("consultation", "Consultation confirmed",
                   "Hi {first_name}, your consultation with {business_name} is confirmed for [date] at [time]."),
            ]},
            {"id": "aftercare", "name": "After the job", "templates": [
                _t("service_followup", "Check how it went",
                   "Hi {first_name}, {business_name} here. How is everything after our work on [item]? Let us know if anything needs attention."),
                _t("service_due", "Service due",
                   "Hi {first_name}, it is time for your next [service] with {business_name}. Call [phone number] to book."),
            ]},
        ],
    },
]


# ---------------------------------------------------------------------------
# Lookups
# ---------------------------------------------------------------------------
def template_id(industry_id: str, category_id: str, slug: str) -> str:
    return f"{industry_id}.{category_id}.{slug}"


def _public() -> list[dict]:
    out = []
    for ind in INDUSTRIES:
        cats = []
        for cat in ind["categories"]:
            items = [{"id": template_id(ind["id"], cat["id"], t["slug"]), "name": t["name"], "body": t["body"],
                      "blanks": blanks_in(t["body"])} for t in cat["templates"]]
            cats.append({"id": cat["id"], "name": cat["name"], "templates": items})
        out.append({"id": ind["id"], "name": ind["name"], "description": ind["description"], "categories": cats})
    return out


LIBRARY = _public()
BY_ID = {t["id"]: {**t, "industry": ind["id"], "industry_name": ind["name"], "category": cat["id"], "category_name": cat["name"]}
         for ind in LIBRARY for cat in ind["categories"] for t in cat["templates"]}
