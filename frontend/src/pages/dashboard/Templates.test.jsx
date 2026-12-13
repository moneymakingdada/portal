import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, api } from "../../lib/api";
import Templates from "./Templates";

vi.mock("../../lib/api", async (orig) => ({ ...(await orig()), api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));

const LIBRARY = {
  blanks: ["time", "order number"],
  industries: [
    { id: "general", name: "Any business", description: "Works for any business.", categories: [
      { id: "thanks", name: "Thank you", templates: [{ id: "general.thanks.visit", name: "Thanks for visiting", body: "Thanks for visiting {business_name}.", blanks: [] }] },
    ] },
    { id: "food", name: "Food and drink", description: "Restaurants and bakeries.", categories: [
      { id: "orders", name: "Orders", templates: [
        { id: "food.orders.ready", name: "Order ready", body: "Order [order number] is ready for pickup at [time].", blanks: ["order number", "time"] },
      ] },
    ] },
  ],
};
const CORE = [
  { id: "t1", category: "thank_you", name: "Thanks", body: "Thank you {customer_name}.", is_suggested: false, source: "" },
  { id: null, category: "welcome", name: "Welcome", body: "Welcome!", is_suggested: true, source: "" },
];
const SAVED = { id: "t9", category: "custom", name: "Order ready", body: "Order [order number] is ready.", is_suggested: false, source: "food.orders.ready" };

function setup(results = CORE) {
  api.get = vi.fn((url) => Promise.resolve(url === "/templates/library" ? LIBRARY : url === "/templates" ? { results } : {}));
  api.post = vi.fn().mockResolvedValue({});
  render(<MemoryRouter initialEntries={["/dashboard/templates"]}><Templates /></MemoryRouter>);
}

beforeEach(() => vi.clearAllMocks());

describe("Templates page", () => {
  it("opens on your templates: everyday messages, and an empty saved list pointing to the library", async () => {
    setup();
    expect(await screen.findByRole("heading", { name: "Thank you" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Welcome" })).toBeInTheDocument();
    expect(await screen.findByText("Nothing saved yet")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /your templates/i })).toHaveAttribute("aria-selected", "true");
  });

  it("lists templates saved from the library separately, with where they came from", async () => {
    setup([...CORE, SAVED]);
    const saved = (await screen.findByRole("heading", { name: "Saved from the library" })).closest("section");
    expect(within(saved).getByRole("heading", { name: "Order ready" })).toBeInTheDocument();
    expect(within(saved).getByText(/Food and drink › Orders/)).toBeInTheDocument();
    expect(within(saved).getByRole("button", { name: "Delete" })).toBeInTheDocument();
    // the everyday section holds only the core kinds
    const everyday = screen.getByRole("heading", { name: "Everyday messages" }).closest("section");
    expect(within(everyday).queryByText("Order ready")).toBeNull();
    expect(screen.getByRole("tab", { name: /your templates/i })).toHaveTextContent("1 saved");
  });

  it("browses the library by industry, showing categories and highlighting blanks", async () => {
    const user = userEvent.setup();
    setup();
    await user.click(await screen.findByRole("tab", { name: /library by industry/i }));
    expect(await screen.findByRole("heading", { name: "Thank you", level: 3 })).toBeInTheDocument();   // first industry
    expect(screen.queryByText(/ready for pickup/)).toBeNull();
    await user.click(screen.getByRole("button", { name: "Food and drink" }));
    expect(screen.getByRole("heading", { name: "Orders" })).toBeInTheDocument();
    const marks = [...document.querySelectorAll("mark.blank")].map((m) => m.textContent);
    expect(marks).toEqual(["[order number]", "[time]"]);
    expect(screen.getByRole("button", { name: "Food and drink" })).toHaveAttribute("aria-pressed", "true");
  });

  it("searches across every industry", async () => {
    const user = userEvent.setup();
    setup();
    await user.click(await screen.findByRole("tab", { name: /library by industry/i }));
    await user.type(await screen.findByLabelText("Search the library"), "pickup");
    expect(screen.getByRole("heading", { name: "Order ready" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Thanks for visiting" })).toBeNull();
    await user.clear(screen.getByLabelText("Search the library"));
    await user.type(screen.getByLabelText("Search the library"), "zzzz");
    expect(screen.getByText("No match")).toBeInTheDocument();
  });

  it("saves a library template as a custom, sourced template and shows it as saved", async () => {
    const user = userEvent.setup();
    setup();
    await user.click(await screen.findByRole("tab", { name: /library by industry/i }));
    await user.click(await screen.findByRole("button", { name: "Food and drink" }));
    await user.click(screen.getByRole("button", { name: "Save to my templates" }));
    expect(api.post).toHaveBeenCalledWith("/templates", {
      category: "custom", name: "Order ready", body: "Order [order number] is ready for pickup at [time].", source: "food.orders.ready",
    });
  });

  it("marks templates already saved, and doesn't offer to save them twice", async () => {
    const user = userEvent.setup();
    setup([...CORE, SAVED]);
    await user.click(await screen.findByRole("tab", { name: /library by industry/i }));
    await user.click(await screen.findByRole("button", { name: "Food and drink" }));
    expect(screen.getByText("Saved ✓")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save to my templates" })).toBeNull();
  });

  it("shows the server's message when saving fails", async () => {
    const user = userEvent.setup();
    setup();
    api.post = vi.fn().mockRejectedValue(new ApiError({ status: 400, code: "too_many_templates", message: "You can keep up to 60 templates." }));
    await user.click(await screen.findByRole("tab", { name: /library by industry/i }));
    await user.click(await screen.findByRole("button", { name: "Food and drink" }));
    await user.click(screen.getByRole("button", { name: "Save to my templates" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("up to 60 templates");
  });

  it("edits a saved library template in place", async () => {
    const user = userEvent.setup();
    setup([...CORE, SAVED]);
    api.patch = vi.fn().mockResolvedValue({});
    const saved = (await screen.findByRole("heading", { name: "Saved from the library" })).closest("section");
    await user.click(within(saved).getByRole("button", { name: "Edit" }));
    const box = within(saved).getByLabelText("Message");
    await user.clear(box);
    await user.type(box, "Done.");
    await user.click(within(saved).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith("/templates/t9", { name: "Order ready", body: "Done." }));
  });

  describe("automatic birthday message", () => {
    function setupBirthday(rows) {
      setup(rows);
      api.patch = vi.fn().mockResolvedValue({});
    }
    const PLAIN = { ...SAVED, id: "t5", name: "Thanks", body: "Hi {first_name}, thank you.", source: "general.thanks.visit" };

    it("offers 'Use for birthdays' on saved library wording and sends the choice to settings", async () => {
      const user = userEvent.setup();
      setupBirthday([...CORE, PLAIN]);
      await user.click(await screen.findByRole("button", { name: "Use for birthdays" }));
      expect(api.patch).toHaveBeenCalledWith("/settings", { birthday_template: "t5" });
    });

    it("doesn't offer it for wording with blanks, and says why", async () => {
      setupBirthday([...CORE, SAVED]);
      await screen.findByRole("heading", { name: "Saved from the library" });
      expect(screen.queryByRole("button", { name: "Use for birthdays" })).toBeNull();
      expect(screen.getByText(/can’t be used for them/)).toBeInTheDocument();
    });

    it("shows which one is in use, lets you stop, and tells you the built-in birthday text is on hold", async () => {
      const user = userEvent.setup();
      setupBirthday([...CORE, { ...PLAIN, used_for_birthday: true },
        { id: null, category: "birthday", name: "Happy birthday", body: "Happy birthday!", is_suggested: true, source: "" }]);
      expect(await screen.findByText("Birthday message")).toBeInTheDocument();
      expect(screen.getByText(/Not being sent right now: “Thanks”/)).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Stop using for birthdays" }));
      expect(api.patch).toHaveBeenCalledWith("/settings", { birthday_template: null });
    });

    it("shows the server's reason when it refuses", async () => {
      const user = userEvent.setup();
      setupBirthday([...CORE, PLAIN]);
      api.patch = vi.fn().mockRejectedValue(new ApiError({ status: 400, code: "birthday_template_has_blanks", message: "Edit it first." }));
      await user.click(await screen.findByRole("button", { name: "Use for birthdays" }));
      expect(await screen.findByRole("alert")).toHaveTextContent("Edit it first.");
    });

    it("doesn't mention the built-in birthday text being on hold when nothing is chosen", async () => {
      setupBirthday([...CORE, PLAIN, { id: null, category: "birthday", name: "Happy birthday", body: "Happy birthday!", is_suggested: true, source: "" }]);
      await screen.findByRole("heading", { name: "Birthday" });
      expect(screen.queryByText(/Not being sent right now/)).toBeNull();
    });
  });
});
