import { Link } from "react-router-dom";
import Logo from "../components/Logo";
import CodeTabs from "../components/CodeTabs";
import { APP_NAME } from "../config";
import { useAuth } from "../lib/auth";
import { customerMessageSamples, otpSamples } from "../lib/snippets";
import "../styles/landing.css";

// Every statement on this page describes something the product does today. When a feature ships or
// changes, change the matching line here (Landing.test.jsx guards the numbers and statuses).

const JOURNEY = [
  {
    title: "Create your account",
    text: "Sign up with your name, email, a Ghana mobile number and a password. We text a 6-digit code to confirm the number, and you agree to the Terms and Privacy Policy.",
  },
  {
    title: "Request your sender ID",
    text: "Choose the name your customers will see, say whether it is for an individual or a business, and upload your paperwork. We review it, then ask the networks to whitelist the name, which can take up to 72 hours.",
    note: `Until it is approved you can already send. Messages go out as “${APP_NAME}”.`,
  },
  {
    title: "Add credit",
    text: "Top up your prepaid wallet on Paystack’s secure checkout page, with an amount of your choice or one of the ready-made SMS plans. Each message is charged when it is sent, and a message that fails is refunded automatically.",
  },
  {
    title: "Message one customer",
    text: "Add a customer, choose thank-you, birthday, holiday or welcome, adjust the suggested wording if you like, and send. Your own app can do the same with one API call.",
  },
  {
    title: "Message many at once",
    text: "Paste a list of numbers or upload a CSV, Excel or text file. Check the review of cost, invalid numbers and opted-out numbers, then send. It keeps going in the background.",
  },
];

const SENDER_BOTH = [
  "A sender name of 3 to 11 letters, numbers or spaces, such as AdomBakery.",
  "A sample message that shows how you will use it (at least 10 characters).",
  "A signed letter of authorization, as a PDF or Word file up to 5 MB. We give you a sample letter, pre-filled with your details, to download, complete and sign.",
];

const SENDER_STAGES = [
  { title: "You submit the request", text: "In the dashboard under Sender IDs. It shows as Pending." },
  { title: "We review your documents", text: "If something is missing or unclear, the request is rejected with the reason. You fix it and resubmit." },
  { title: "We ask the networks to whitelist the name", text: "This can take up to 72 hours." },
  { title: "Approved", text: "The name appears in the Send as list when you send from the dashboard, and works as sender_id in the API." },
];

const SINGLE = [
  "Open a customer in the dashboard, choose a message type and send.",
  "The suggested wording fills in with the customer’s name and your business name. Edit it for this one message, or change your saved templates.",
  "Choose Send as to use your approved sender name.",
  "Save a customer’s birthday and your birthday message goes out on the day. It’s on by default, and you can switch it off on your Customers page.",
  "From your own app, one call to /messages/send does the same.",
];

const BULK = [
  "Paste numbers separated by commas, colons, pipes or new lines, or upload a CSV, Excel (.xlsx) or text file.",
  "Up to 2,000 numbers and 2 MB per send. Duplicates are removed.",
  "A review comes first: how many numbers are valid, invalid or opted out, the total cost, and a sample message. Nothing is sent until you confirm.",
  "Personalise each message with {customer_name}, {first_name} and {business_name}.",
  "It sends in the background, so you can leave the page. Choose Send as to use your approved sender name.",
];

const GROUPS = [
  {
    title: "Sending",
    items: [
      { name: "Bulk SMS", status: "available", text: "One message to a pasted list or an uploaded file, with a review of the cost before anything is sent." },
      { name: "Customer messages", status: "available", text: "Thank-you, birthday, holiday and welcome messages, one customer at a time from the dashboard or through the API." },
      { name: "One-time codes (OTP API)", status: "available", text: "Send a code to a phone number and check what the user types. Codes work once, expire on the timer you set, and lock after three wrong tries." },
      { name: "Email verification", status: "soon", text: "The same send-and-check flow for email addresses." },
    ],
  },
  {
    title: "Your name on messages",
    items: [
      { name: "Sender IDs", status: "available", text: "Request a name of up to 11 characters for yourself or your business, track the request, and fix and resubmit if it is rejected." },
      { name: "Sample letter of authorization", status: "available", text: "Download a letter pre-filled with your details, complete the highlighted blanks and sign it." },
    ],
  },
  {
    title: "Customers and templates",
    items: [
      { name: "Customers", status: "available", text: "Keep names, numbers, emails and birthdays. Bulk sends can save the people you message as customers." },
      { name: "Template library", status: "available", text: "Ready-made messages grouped by industry and category, such as order updates, appointment reminders and fee notices. Save the ones you like, then fill in the blanks like [time] when you send." },
      { name: "Your own templates", status: "available", text: "Keep the suggested wording, or write your own for any category. It becomes your default from then on." },
      { name: "Automatic birthday messages", status: "available", text: "Every customer with a birthday on file gets your birthday message on the day, or a library message you pick for it. It’s on by default, and you can switch it off on your Customers page." },
    ],
  },
  {
    title: "Your account",
    items: [
      { name: "Dashboard and message log", status: "available", text: "Every message with its status, cost and recipient, plus your customers, API keys and wallet in one place." },
      { name: "Prepaid wallet and Paystack top-ups", status: "available", text: "A balance in cedis with a ledger of every charge, refund and credit. Add credit with any amount or an SMS plan." },
      { name: "Test and live keys", status: "available", text: "Test keys send nothing and cost nothing. Live keys send real SMS." },
      { name: "Support tickets", status: "available", text: "Send a problem to our team from the dashboard. Our reply shows on your Support page and arrives by SMS." },
    ],
  },
  {
    title: "Protection",
    items: [
      { name: "Rate limits", status: "available", text: "Code requests are limited per phone number, per end-user address and per account, and bulk sends are limited too, so a bot can’t run up your bill." },
      { name: "Daily spend cap", status: "available", text: "One ceiling on what an account can spend in a day, shared across codes, customer messages and bulk sends." },
      { name: "Opt-outs", status: "available", text: "A number that has opted out is skipped and never charged." },
      { name: "Automatic refunds", status: "available", text: "If a message can’t be sent, it is marked failed and its cost returns to your wallet." },
      { name: "Delivery webhooks", status: "soon", text: "Get a callback on your server when a message is delivered or fails." },
    ],
  },
];

const GHANA = [
  { title: "Numbers as people write them", text: "024 123 4567, 24 123 4567, 233241234567 and +233241234567 all become the same number before anything is sent." },
  { title: "Cedis, counted in pesewas", text: "Prices and balances are in GHS. Every charge is a whole number of pesewas, so the ledger always adds up." },
  { title: "Billed per message segment", text: "A single SMS segment holds about 160 characters, or about 70 if the text has special characters. Longer messages are split into more segments." },
  { title: "Codes that can’t be read back", text: "Codes are stored only as keyed hashes, and the message text in your log has the code masked." },
];

const FAQ = [
  { q: "Do I need a business to use it?", a: "No. When you request a sender ID you say whether it is for an individual, which needs your Ghana Card, or a business, which needs its registration certificate. The dashboard, wallet and sending tools are the same either way. The service is meant for businesses, developers and organisations, so it isn’t for personal messages to friends and family." },
  { q: "What do I need to request a sender ID?", a: "A name of 3 to 11 letters, numbers or spaces, a sample message of at least 10 characters, a signed letter of authorization (PDF or Word, up to 5 MB), and either your Ghana Card (individual) or your business registration certificate (business) as a PDF, JPG or PNG up to 5 MB. The dashboard gives you a sample letter to download." },
  { q: "How long does a sender ID take?", a: "We review your documents, then ask the networks to whitelist the name, which can take up to 72 hours. Approval isn’t guaranteed. If a request is rejected you will see the reason, and you can fix it and resubmit." },
  { q: "What name do my messages show before it is approved?", a: `The platform’s default name, “${APP_NAME}”. Once your sender ID is approved, choose it from the Send as list when you send from the dashboard, or pass it as sender_id in the API.` },
  { q: "Can I have more than one sender ID?", a: "Yes, up to 10, with up to 3 waiting for review at a time." },
  { q: "How many numbers can I send to at once?", a: "Up to 2,000 numbers per bulk send, from a pasted list or a CSV, Excel or text file of up to 2 MB. Duplicates are removed, and you see a review with the total cost before anything is sent." },
  { q: "How do I pay?", a: "Top up your prepaid wallet on Paystack’s secure checkout page, with an amount of your choice or a ready-made SMS plan. Each message is charged when it is sent." },
  { q: "Do I have to pay to try it?", a: "Test keys are free. They never send an SMS, so you can build the whole API flow before spending anything. Messages you send from the dashboard are real and are charged to your wallet." },
  { q: "Which phone numbers work?", a: "Ghana mobile numbers. Enter them as 024 123 4567, 24 123 4567, 233241234567 or +233241234567 and we convert them to one format." },
  { q: "What happens if a message can’t be sent?", a: "It’s marked failed in your message log and its cost goes back to your wallet." },
  { q: "What happens to numbers that opted out?", a: "They are skipped and never charged." },
  { q: "How do birthday messages work?", a: "Add a customer’s birthday and your birthday template goes out to them on the day, without any API call. It’s on by default, and you can switch it off from your Customers page at any time." },
  { q: "How are one-time codes protected?", a: "A code is stored only as a keyed hash, works once, expires after the time you choose (up to 10 minutes) and locks after three wrong attempts. Requests are rate-limited per number, per end-user address and per account." },
];

function Status({ value }) {
  return <span className={`status status--${value}`}>{value === "available" ? "Available" : "Coming soon"}</span>;
}

function Nav() {
  const { status } = useAuth();
  return (
    <nav className="lnav container" aria-label="Main">
      <Logo light />
      <div className="lnav__links">
        <a href="#how" className="lnav__link">How it works</a>
        <a href="#sender" className="lnav__link">Sender ID</a>
        <a href="#sending" className="lnav__link">Sending</a>
        <a href="#developers" className="lnav__link">API</a>
        <a href="#faq" className="lnav__link">FAQ</a>
      </div>
      <div className="lnav__actions">
        {status === "authed" ? (
          <Link to="/dashboard" className="btn btn--accent btn--small">Open dashboard</Link>
        ) : (
          <>
            <Link to="/login" className="btn btn--outline-light btn--small">Log in</Link>
            <Link to="/signup" className="btn btn--accent btn--small">Create account</Link>
          </>
        )}
      </div>
    </nav>
  );
}

/** Two example messages, worded exactly like the suggested templates, under an example sender name. */
function Phone() {
  return (
    <div className="phone" role="group" aria-label="Example messages from a sender called AdomBakery">
      <p className="phone__label">What your customer sees</p>
      <div className="sms">
        <p className="sms__from">AdomBakery</p>
        <p className="sms__body">Thank you for shopping with Adom Bakery, Ama! We appreciate your business and hope to see you again soon.</p>
      </div>
      <div className="sms sms--later">
        <p className="sms__from">AdomBakery</p>
        <p className="sms__body">Happy birthday, Ama! Wishing you a wonderful day, with love from everyone at Adom Bakery.</p>
      </div>
      <p className="phone__note">Examples. Once your sender ID is approved, your messages show your name instead of a phone number.</p>
    </div>
  );
}

export default function Landing() {
  const { status } = useAuth();
  const otp = otpSamples();
  const messages = customerMessageSamples({ key: "sk_test_YOUR_KEY" });

  return (
    <div className="landing">
      <header className="hero on-dark">
        <Nav />
        <div className="hero__grid container">
          <div className="hero__copy">
            <h1 className="hero__title">Send SMS under <span className="hero__name">your own name</span>, to one customer or a whole list.</h1>
            <p className="hero__lede">
              Register your sender ID, add credit to a prepaid wallet, then message your customers one at a time or in
              bulk, from the dashboard or through an API. The steps are the same whether you work as an individual or
              as a registered business.
            </p>
            <div className="hero__actions">
              {status === "authed" ? (
                <Link to="/dashboard" className="btn btn--accent">Open your dashboard</Link>
              ) : (
                <Link to="/signup" className="btn btn--accent">Create an account</Link>
              )}
              <a href="#how" className="btn btn--outline-light">See how it works</a>
            </div>
            <p className="hero__note">You pay only for the messages you send, from a prepaid wallet.</p>
          </div>
          <Phone />
        </div>
      </header>

      <main>
        <section id="how" className="section" aria-labelledby="how-title">
          <div className="container journey">
            <div className="journey__intro">
              <h2 id="how-title" className="section__title">From sign-up to your first message</h2>
              <p className="section__lede">
                A sender ID takes the longest to be approved, so request it early. You don’t have to wait: you can add
                credit and start sending under the default name straight away.
              </p>
            </div>
            <ol className="journey__list">
              {JOURNEY.map((step, i) => (
                <li key={step.title} className="jstep">
                  <span className="jstep__num" aria-hidden="true">{i + 1}</span>
                  <div>
                    <h3 className="jstep__title">{step.title}</h3>
                    <p className="jstep__text">{step.text}</p>
                    {step.note && <p className="jstep__note">{step.note}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="sender" className="section section--paper" aria-labelledby="sender-title">
          <div className="container">
            <h2 id="sender-title" className="section__title">Getting your own sender name</h2>
            <p className="section__lede section__lede--wide">
              A sender ID is the name your customers see instead of a phone number, for example AdomBakery. The mobile
              networks need proof of who is behind a name, so you upload a few documents and we review them. Until your
              name is approved, messages go out as “{APP_NAME}”.
            </p>

            <div className="needs">
              <div className="need">
                <h3 className="need__title">Everyone needs</h3>
                <ul className="need__list">
                  {SENDER_BOTH.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </div>
              <div className="need">
                <h3 className="need__title">As an individual</h3>
                <ul className="need__list">
                  <li>Your Ghana Card, as a PDF, JPG or PNG up to 5 MB.</li>
                </ul>
                <p className="need__text">Choose “An individual” when you request the name.</p>
              </div>
              <div className="need">
                <h3 className="need__title">As a business</h3>
                <ul className="need__list">
                  <li>Your business registration certificate, as a PDF, JPG or PNG up to 5 MB.</li>
                </ul>
                <p className="need__text">Choose “A business” when you request the name.</p>
              </div>
            </div>

            <h3 className="subhead">What happens after you submit</h3>
            <ol className="stages">
              {SENDER_STAGES.map((stage) => (
                <li key={stage.title} className="stage">
                  <h4 className="stage__title">{stage.title}</h4>
                  <p className="stage__text">{stage.text}</p>
                </li>
              ))}
            </ol>
            <p className="fineprint">
              Approval isn’t guaranteed. We may refuse a name, for example one that imitates a bank, a government body or
              a mobile network, or if the paperwork turns out to be false.
            </p>
          </div>
        </section>

        <section id="sending" className="section" aria-labelledby="sending-title">
          <div className="container">
            <h2 id="sending-title" className="section__title">One message or a whole list</h2>
            <p className="section__lede section__lede--wide">
              Both use the same wallet and the same protections, and both can send under your approved sender name.
            </p>
            <div className="modes">
              <section className="mode2" aria-labelledby="mode-one">
                <h3 id="mode-one" className="mode2__title">One customer at a time</h3>
                <ul className="mode2__list">
                  {SINGLE.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </section>
              <section className="mode2" aria-labelledby="mode-many">
                <h3 id="mode-many" className="mode2__title">Many at once (Bulk SMS)</h3>
                <ul className="mode2__list">
                  {BULK.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </section>
            </div>
            <p className="fineprint">
              Either way, a number that has opted out is skipped and never charged, a daily spending cap protects your
              wallet, and a message that fails is refunded.
            </p>
          </div>
        </section>

        <section id="developers" className="section section--paper" aria-labelledby="dev-title">
          <div className="container">
            <h2 id="dev-title" className="section__title">Building an app? It is all an API too</h2>
            <p className="section__lede section__lede--wide">
              Create a key in the dashboard and call it from your server. Checking a phone number with a one-time code is
              one use. Messaging your customers is the other. Every error comes back in the same shape, with a code your
              app can act on.
            </p>

            <div className="quick">
              <div className="quick__copy">
                <h3 className="subhead subhead--tight">Verify a phone number</h3>
                <p className="quick__text">Two calls: send a code, then check what your user typed.</p>
                <ul className="quick__points">
                  <li>Write numbers any way you like; we convert them.</li>
                  <li>Pass <code>client_ip</code> with the end user’s address to get per-user limits.</li>
                  <li>Create keys in the dashboard: <code>sk_test_…</code> or <code>sk_live_…</code>.</li>
                </ul>
              </div>
              <CodeTabs samples={otp} label="One-time code API examples" />
            </div>

            <div className="quick quick--second">
              <div className="quick__copy">
                <h3 className="subhead subhead--tight">Message a customer</h3>
                <p className="quick__text">One call, for example after a successful checkout.</p>
                <ul className="quick__points">
                  <li>Use a template <code>category</code>, or send your own <code>message</code>.</li>
                  <li>Pass <code>sender_id</code> to send under an approved sender name.</li>
                  <li>Send an <code>Idempotency-Key</code> so a retry never sends twice.</li>
                  <li>Test keys send nothing and cost nothing.</li>
                </ul>
              </div>
              <CodeTabs samples={messages} label="Customer message API examples" />
            </div>
          </div>
        </section>

        <section id="platform" className="section" aria-labelledby="platform-title">
          <div className="container platform">
            <div className="platform__intro">
              <h2 id="platform-title" className="section__title">Everything in the platform</h2>
              <p className="section__lede">
                What you can use today and what’s coming next. Anything marked Available is running now and
                appears in your dashboard.
              </p>
            </div>
            <div className="platform__groups">
              {GROUPS.map((group, index) => (
                <section key={group.title} className="pgroup" aria-labelledby={`platform-group-${index}`}>
                  <h3 id={`platform-group-${index}`} className="pgroup__title">{group.title}</h3>
                  <dl className="pgroup__list">
                    {group.items.map((item) => (
                      <div key={item.name} className="pitem">
                        <dt className="pitem__name">
                          {item.name}
                          <Status value={item.status} />
                        </dt>
                        <dd className="pitem__text">{item.text}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}
            </div>
          </div>
        </section>

        <section id="ghana" className="section section--paper" aria-labelledby="ghana-title">
          <div className="container ghana">
            <h2 id="ghana-title" className="section__title">Made for how Ghana sends and pays</h2>
            <dl className="ghana__list">
              {GHANA.map((item) => (
                <div key={item.title} className="ghana__item">
                  <dt className="ghana__title">{item.title}</dt>
                  <dd className="ghana__text">{item.text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="faq" className="section" aria-labelledby="faq-title">
          <div className="container faq">
            <h2 id="faq-title" className="section__title">Questions</h2>
            <div className="faq__list">
              {FAQ.map((item) => (
                <details key={item.q} className="faq__item">
                  <summary className="faq__q">{item.q}</summary>
                  <p className="faq__a">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="cta on-dark">
          <div className="container cta__inner">
            <h2 className="cta__title">Ready to send your first message?</h2>
            <div className="cta__actions">
              <Link to={status === "authed" ? "/dashboard" : "/signup"} className="btn btn--accent">
                {status === "authed" ? "Open your dashboard" : "Create an account"}
              </Link>
              {status !== "authed" && <Link to="/login" className="btn btn--outline-light">Log in</Link>}
            </div>
          </div>
        </section>
      </main>

      <footer className="lfoot on-dark">
        <div className="container lfoot__inner">
          <Logo light />
          <nav className="lfoot__links" aria-label="Footer">
            <a href="#how">How it works</a>
            <a href="#sender">Sender ID</a>
            <a href="#developers">API</a>
            <a href="#faq">FAQ</a>
            <Link to="/login">Log in</Link>
            <Link to="/signup">Create account</Link>
            <Link to="/terms">Terms</Link>
            <Link to="/privacy">Privacy</Link>
          </nav>
          <p className="lfoot__copy">© {new Date().getFullYear()} {APP_NAME}</p>
        </div>
      </footer>
    </div>
  );
}
