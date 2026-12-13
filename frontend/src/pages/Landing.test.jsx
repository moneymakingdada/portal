import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Landing from "./Landing";

let authStatus = "anon";
vi.mock("../lib/auth", () => ({ useAuth: () => ({ status: authStatus, user: null }) }));

function renderPage() {
  return render(<MemoryRouter><Landing /></MemoryRouter>);
}
const section = (id) => document.getElementById(id);
/** The status badge next to a platform item, by the item's name. */
function statusOf(name) {
  const dt = screen.getAllByRole("term").find((el) => el.firstChild?.textContent === name);
  if (!dt) throw new Error(`No platform item called "${name}"`);
  return within(dt).getByText(/Available|Coming soon/).textContent;
}

beforeEach(() => { authStatus = "anon"; });

describe("Landing: the journey from sign-up to sending", () => {
  it("leads with sending under your own name, not with one-time codes", () => {
    renderPage();
    const title = screen.getByRole("heading", { level: 1 }).textContent;
    expect(title).toMatch(/sender name|SMS/i);
    expect(title).not.toMatch(/confirm a phone number|one-time|OTP/i);
  });

  it("walks through the steps in order, from account to bulk sending", () => {
    renderPage();
    const steps = within(section("how")).getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(steps).toEqual([
      "Create your account", "Request your sender ID", "Add credit", "Message one customer", "Message many at once",
    ]);
  });

  it("says you can send under the default name while the sender ID is waiting", () => {
    renderPage();
    expect(within(section("how")).getByText(/Messages go out as “Portal”/)).toBeInTheDocument();
  });

  it("gives the same approval time in the journey, the sender section and the FAQ", () => {
    renderPage();
    expect(within(section("how")).getByText(/up to 72 hours/)).toBeInTheDocument();
    expect(within(section("sender")).getByText(/up to 72 hours/)).toBeInTheDocument();
    expect(within(section("faq")).getByText(/up to 72 hours/)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/\b(24|48) hours/);
  });

  it("explains the sender ID for an individual and for a business, with the real limits", () => {
    renderPage();
    const box = within(section("sender"));
    expect(box.getByRole("heading", { name: "As an individual" })).toBeInTheDocument();
    expect(box.getByText(/Ghana Card/)).toBeInTheDocument();
    expect(box.getByRole("heading", { name: "As a business" })).toBeInTheDocument();
    expect(box.getByText(/business registration certificate/)).toBeInTheDocument();
    expect(box.getByText(/up to 72 hours/)).toBeInTheDocument();
    expect(box.getByText(/3 to 11 letters, numbers or spaces/)).toBeInTheDocument();
    expect(box.getByText(/Approval isn't guaranteed/)).toBeInTheDocument();
  });

  it("covers sending to one customer and to many, with the bulk limits", () => {
    renderPage();
    const box = within(section("sending"));
    expect(box.getByRole("heading", { name: "One customer at a time" })).toBeInTheDocument();
    expect(box.getByRole("heading", { name: /Many at once/ })).toBeInTheDocument();
    expect(box.getByText(/Up to 2,000 numbers and 2 MB per send/)).toBeInTheDocument();
    expect(box.getByText(/Nothing is sent until you confirm/)).toBeInTheDocument();
    expect(box.getByText(/\{customer_name\}, \{first_name\} and \{business_name\}/)).toBeInTheDocument();
  });

  it("still documents the one-time code API, as one use among two", () => {
    renderPage();
    const box = within(section("developers"));
    expect(box.getByRole("heading", { name: "Verify a phone number" })).toBeInTheDocument();
    expect(box.getByRole("heading", { name: "Message a customer" })).toBeInTheDocument();
  });
});

describe("Landing: only true statements about what exists", () => {
  it("marks what is built as available", () => {
    renderPage();
    for (const name of [
      "Bulk SMS", "Customer messages", "One-time codes (OTP API)", "Sender IDs", "Prepaid wallet and Paystack top-ups",
      "Template library", "Automatic birthday messages", "Support tickets", "Opt-outs",
    ]) {
      expect(statusOf(name), name).toBe("Available");
    }
  });

  it("keeps the two features that don't exist yet marked as coming soon, and nothing else", () => {
    renderPage();
    expect(statusOf("Email verification")).toBe("Coming soon");
    expect(statusOf("Delivery webhooks")).toBe("Coming soon");
    expect(screen.getAllByText("Coming soon")).toHaveLength(2);
  });

  it("no longer says custom sender names aren't supported", () => {
    renderPage();
    expect(screen.queryByText(/not yet/i)).toBeNull();
    expect(screen.queryByText(/Can messages show my own sender name/)).toBeNull();
  });

  it("quotes no prices or plan amounts, which are set in the admin", () => {
    renderPage();
    expect(document.body.textContent).not.toMatch(/(GHS|GH₵|₵)\s?\d/);
    expect(document.body.textContent).not.toMatch(/\d\s?(pesewas|GHS)\b/);
  });

  it("states the sender ID, bulk and code limits that the backend enforces", () => {
    renderPage();
    expect(screen.getByText(/up to 10, with up to 3 waiting for review/)).toBeInTheDocument();
    expect(screen.getByText(/Up to 2,000 numbers per bulk send/)).toBeInTheDocument();
    expect(screen.getByText(/locks after three wrong attempts/)).toBeInTheDocument();
  });
});

describe("Landing: navigation", () => {
  it("every menu and footer anchor points at a section that exists", () => {
    renderPage();
    const hrefs = [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute("href").slice(1));
    expect(hrefs.length).toBeGreaterThan(5);
    for (const id of new Set(hrefs)) expect(section(id), `#${id}`).not.toBeNull();
  });

  it("offers sign-up and log-in to a visitor", () => {
    renderPage();
    const hrefs = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(hrefs).toContain("/signup");
    expect(hrefs).toContain("/login");
    expect(hrefs).not.toContain("/dashboard");
  });

  it("sends a logged-in user to the dashboard instead", () => {
    authStatus = "authed";
    renderPage();
    const hrefs = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(hrefs).toContain("/dashboard");
    expect(screen.queryByRole("link", { name: "Create an account" })).toBeNull();
  });

  it("the closing call to action follows the login state", () => {
    renderPage();
    expect(document.querySelector(".cta a").getAttribute("href")).toBe("/signup");
  });

  it("the closing call to action opens the dashboard for a logged-in user", () => {
    authStatus = "authed";
    renderPage();
    expect(document.querySelector(".cta a").getAttribute("href")).toBe("/dashboard");
  });

  it("links to the Terms and Privacy Policy", () => {
    renderPage();
    const hrefs = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual(expect.arrayContaining(["/terms", "/privacy"]));
  });
});
