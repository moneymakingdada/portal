import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import TemplatePicker from "./TemplatePicker";

const INDUSTRIES = [
  { id: "food", name: "Food", categories: [
    { id: "orders", name: "Orders", templates: [{ id: "food.orders.ready", name: "Order ready", body: "Your order is ready." }] },
    { id: "promo", name: "Promotions", templates: [{ id: "food.promo.sale", name: "Weekend offer", body: "Offer from {business_name}." }] },
  ] },
  { id: "beauty", name: "Beauty", categories: [
    { id: "bookings", name: "Bookings", templates: [{ id: "beauty.bookings.remind", name: "Reminder", body: "See you at [time]." }] },
  ] },
];

describe("TemplatePicker", () => {
  it("renders nothing when there is nothing to pick", () => {
    const { container } = render(<TemplatePicker industries={[]} saved={[]} onPick={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("needs an industry first, then lists that industry's wording grouped by category", async () => {
    const user = userEvent.setup();
    render(<TemplatePicker industries={INDUSTRIES} onPick={() => {}} />);
    expect(screen.getByLabelText("Template")).toBeDisabled();
    await user.selectOptions(screen.getByLabelText("Start from a template"), "food");
    const select = screen.getByLabelText("Template");
    expect(select).toBeEnabled();
    expect([...select.querySelectorAll("optgroup")].map((g) => g.label)).toEqual(["Orders", "Promotions"]);
    expect([...select.querySelectorAll("option")].map((o) => o.textContent)).toContain("Weekend offer");
    expect([...select.querySelectorAll("option")].map((o) => o.textContent)).not.toContain("Reminder");
  });

  it("hands the chosen wording to the form", async () => {
    const user = userEvent.setup();
    const onPick = vi.fn();
    render(<TemplatePicker industries={INDUSTRIES} onPick={onPick} />);
    await user.selectOptions(screen.getByLabelText("Start from a template"), "beauty");
    await user.selectOptions(screen.getByLabelText("Template"), "beauty.bookings.remind");
    expect(onPick).toHaveBeenCalledWith({ body: "See you at [time].", label: "Reminder" });
  });

  it("offers the organization's saved library templates, and only when there are some", async () => {
    const user = userEvent.setup();
    const saved = [{ id: 7, name: "My reminder", body: "Hello {first_name}", source: "beauty.bookings.remind" }];
    const { rerender } = render(<TemplatePicker industries={INDUSTRIES} saved={[]} onPick={() => {}} />);
    expect(screen.queryByRole("option", { name: "My saved templates" })).toBeNull();
    const onPick = vi.fn();
    rerender(<TemplatePicker industries={INDUSTRIES} saved={saved} onPick={onPick} />);
    await user.selectOptions(screen.getByLabelText("Start from a template"), "My saved templates");
    await user.selectOptions(screen.getByLabelText("Template"), "7");
    expect(onPick).toHaveBeenCalledWith({ body: "Hello {first_name}", label: "My reminder" });
  });

  it("resets the template choice when the industry changes", async () => {
    const user = userEvent.setup();
    render(<TemplatePicker industries={INDUSTRIES} onPick={() => {}} />);
    await user.selectOptions(screen.getByLabelText("Start from a template"), "food");
    await user.selectOptions(screen.getByLabelText("Template"), "food.orders.ready");
    await user.selectOptions(screen.getByLabelText("Start from a template"), "beauty");
    expect(screen.getByLabelText("Template")).toHaveValue("");
    await user.selectOptions(screen.getByLabelText("Start from a template"), "food");
    expect(screen.getByLabelText("Template")).toHaveValue("");   // not the earlier pick, still ticked
  });
});
