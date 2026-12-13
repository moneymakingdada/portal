import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../../lib/api";
import { Compose } from "./CustomerDetail";

vi.mock("../../lib/api", async (orig) => ({ ...(await orig()), api: { get: vi.fn(), post: vi.fn() } }));
vi.mock("../../lib/auth", () => ({ useAuth: () => ({ user: { organization: { name: "Adom Bakery" } } }) }));

const TEMPLATES = { results: [{ id: "t1", category: "thank_you", name: "Thanks", body: "Thank you {customer_name}, from {business_name}." }] };
const sender = (id, name, status) => ({ id, name, status, is_business: false, purpose: "x", submitted_at: "2026-12-01T10:00:00Z" });

const LIBRARY = {
  blanks: ["time"],
  industries: [{ id: "beauty", name: "Beauty", description: "x", categories: [
    { id: "bookings", name: "Bookings", templates: [
      { id: "beauty.bookings.remind", name: "Reminder", body: "Hi {first_name}, see you at [time]. - {business_name}", blanks: ["time"] },
      { id: "beauty.bookings.thanks", name: "Thanks", body: "Thanks {first_name}!", blanks: [] },
    ] },
  ] }],
};

function setup(senders) {
  api.get = vi.fn((url) => Promise.resolve(url === "/templates" ? TEMPLATES : url === "/sender-ids" ? senders : url === "/templates/library" ? LIBRARY : {}));
  api.post = vi.fn().mockResolvedValue({ body: "sent" });
  const onSent = vi.fn();
  render(<MemoryRouter><Compose customerId="c1" customerName="Ama" onSent={onSent} /></MemoryRouter>);
  return { onSent };
}
const sendButton = () => screen.getByRole("button", { name: "Send message" });

beforeEach(() => vi.clearAllMocks());

describe("Compose: sending to one customer", () => {
  it("offers only approved sender names, with the platform name as the default", async () => {
    setup({ results: [sender(1, "ACME", "approved"), sender(2, "WAITING", "pending"), sender(3, "NOPE", "rejected")] });
    const select = await screen.findByLabelText("Send as");
    const options = [...select.querySelectorAll("option")].map((o) => o.textContent);
    expect(options).toEqual(["Default sender (Portal)", "ACME"]);
    expect(select).toHaveValue("");
  });

  it("sends under the chosen name, and under the default when none is chosen", async () => {
    const user = userEvent.setup();
    setup({ results: [sender(1, "ACME", "approved")] });
    await screen.findByDisplayValue(/Thank you Ama/);
    await user.click(sendButton());
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post.mock.calls[0]).toEqual(["/customers/c1/messages", { category: "thank_you" }]);   // no sender_id at all

    await user.selectOptions(await screen.findByLabelText("Send as"), "ACME");
    await user.click(sendButton());
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(api.post.mock.calls[1]).toEqual(["/customers/c1/messages", { category: "thank_you", sender_id: "ACME" }]);
  });

  it("with no approved name, says who it will send as and points to Sender IDs", async () => {
    setup({ results: [sender(2, "WAITING", "pending")] });
    expect(await screen.findByText(/messages go out as “Portal”/i)).toBeInTheDocument();
    expect(screen.queryByLabelText("Send as")).toBeNull();
    expect(screen.getByRole("link", { name: /request your own sender name/i })).toHaveAttribute("href", "/dashboard/sender-ids");
  });

  it("still sends if the sender list can't be loaded", async () => {
    const user = userEvent.setup();
    api.get = vi.fn((url) => url === "/templates" ? Promise.resolve(TEMPLATES) : Promise.reject(new Error("down")));
    api.post = vi.fn().mockResolvedValue({ body: "sent" });
    render(<MemoryRouter><Compose customerId="c1" customerName="Ama" onSent={() => {}} /></MemoryRouter>);
    await screen.findByDisplayValue(/Thank you Ama/);
    expect(screen.queryByLabelText("Send as")).toBeNull();
    await user.click(sendButton());
    await waitFor(() => expect(api.post).toHaveBeenCalledWith("/customers/c1/messages", { category: "thank_you" }));
  });

  describe("starting from an industry template", () => {
    async function pick(user, name) {
      await user.selectOptions(await screen.findByLabelText("Start from a template"), "beauty");
      await user.selectOptions(screen.getByLabelText("Template"), name);
    }

    it("fills the message for this customer and sends the edited text, not the category", async () => {
      const user = userEvent.setup();
      setup({ results: [] });
      await screen.findByDisplayValue(/Thank you Ama/);
      await pick(user, "Thanks");
      expect(screen.getByLabelText("Message")).toHaveValue("Thanks Ama!");
      expect(screen.getByText(/From the “Thanks” template/)).toBeInTheDocument();
      await user.click(sendButton());
      await waitFor(() => expect(api.post).toHaveBeenCalledWith("/customers/c1/messages", { message: "Thanks Ama!" }));
    });

    it("holds the send back while a [blank] is still in the message, and says which", async () => {
      const user = userEvent.setup();
      setup({ results: [] });
      await screen.findByDisplayValue(/Thank you Ama/);
      await pick(user, "Reminder");
      expect(screen.getByLabelText("Message")).toHaveValue("Hi Ama, see you at [time]. - Adom Bakery");
      expect(screen.getByRole("status")).toHaveTextContent("Fill in [time]");
      expect(sendButton()).toBeDisabled();

      const box = screen.getByLabelText("Message");
      await user.clear(box);
      await user.type(box, "Hi Ama, see you at 3pm.");
      expect(sendButton()).toBeEnabled();
      expect(screen.queryByText(/Fill in/)).toBeNull();
    });

    it("still sends normally if the library can't be loaded", async () => {
      const user = userEvent.setup();
      api.get = vi.fn((url) => url === "/templates" ? Promise.resolve(TEMPLATES) : Promise.reject(new Error("down")));
      api.post = vi.fn().mockResolvedValue({ body: "sent" });
      render(<MemoryRouter><Compose customerId="c1" customerName="Ama" onSent={() => {}} /></MemoryRouter>);
      await screen.findByDisplayValue(/Thank you Ama/);
      expect(screen.queryByLabelText("Start from a template")).toBeNull();
      await user.click(sendButton());
      await waitFor(() => expect(api.post).toHaveBeenCalled());
    });

    it("keeps library copies out of the message-type defaults", async () => {
      api.get = vi.fn((url) => Promise.resolve(url === "/templates"
        ? { results: [{ id: "x", category: "thank_you", name: "Lib", body: "LIBRARY COPY", source: "beauty.bookings.thanks" }, ...TEMPLATES.results] }
        : url === "/sender-ids" ? { results: [] } : url === "/templates/library" ? LIBRARY : {}));
      render(<MemoryRouter><Compose customerId="c1" customerName="Ama" onSent={() => {}} /></MemoryRouter>);
      expect(await screen.findByDisplayValue(/Thank you Ama/)).toBeInTheDocument();
      expect(screen.queryByDisplayValue("LIBRARY COPY")).toBeNull();
    });
  });
});
