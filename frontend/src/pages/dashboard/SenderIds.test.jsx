import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api, ApiError } from "../../lib/api";
import SenderIds from "./SenderIds";

vi.mock("../../lib/api", async (importOriginal) => ({
  ...(await importOriginal()),
  api: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
}));

const SENDERS = {
  results: [
    { id: 1, name: "Acme", purpose: "Receipts for orders", status: "pending", rejection_reason: "", is_business: false, submitted_at: "2026-10-10T10:00:00Z", documents: [] },
    { id: 2, name: "Adom", purpose: "Delivery updates", status: "rejected", rejection_reason: "Letter is not signed.", is_business: true, submitted_at: "2026-10-09T10:00:00Z", documents: [] },
    { id: 3, name: "Kofi", purpose: "Alerts", status: "approved", rejection_reason: "", is_business: false, submitted_at: "2026-10-01T10:00:00Z", documents: [] },
  ],
};

const pdf = (name = "letter.pdf") => new File(["%PDF-1.4"], name, { type: "application/pdf" });

function renderPage() {
  return render(<MemoryRouter><SenderIds /></MemoryRouter>);
}

describe("SenderIds", () => {
  beforeEach(() => {
    api.get = vi.fn().mockResolvedValue(SENDERS);
    api.post = vi.fn();
    api.delete = vi.fn().mockResolvedValue(null);
  });

  it("lists requests with their status and the reason a request was rejected", async () => {
    renderPage();
    expect(await screen.findByText("Pending review")).toBeInTheDocument();
    expect(screen.getByText("Approved")).toBeInTheDocument();
    expect(screen.getByText("Letter is not signed.")).toBeInTheDocument();
    // Approved requests can't be withdrawn from here.
    expect(screen.queryByRole("button", { name: /withdraw kofi/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /withdraw acme/i })).toBeInTheDocument();
  });

  it("points the sample letter at the right download for the chosen type and name", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("Pending review");
    await user.type(screen.getByLabelText("Sender ID"), "Acme Shop");
    expect(screen.getByRole("link", { name: /download the sample letter/i }))
      .toHaveAttribute("href", "/api/sender-ids/letter-template?type=individual&sender_id=Acme%20Shop");
    await user.click(screen.getByRole("radio", { name: /a business/i }));
    expect(screen.getByRole("link", { name: /download the sample letter/i }).getAttribute("href")).toContain("type=business");
    expect(screen.getByLabelText("Business registration certificate")).toBeInTheDocument();
  });

  it("uploads the request as a multipart form", async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValue({ id: 9, name: "Acme Shop" });
    renderPage();
    await screen.findByText("Pending review");

    await user.type(screen.getByLabelText("Sender ID"), "Acme Shop");
    await user.type(screen.getByLabelText("What will you send?"), "Order confirmations for customers.");
    await user.upload(screen.getByLabelText("Signed letter of authorization"), pdf());
    await user.upload(screen.getByLabelText("Ghana Card (front)"), pdf("card.pdf"));
    await user.click(screen.getByRole("button", { name: /submit for review/i }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [path, body] = api.post.mock.calls[0];
    expect(path).toBe("/sender-ids");
    expect(body).toBeInstanceOf(FormData);
    expect(body.get("name")).toBe("Acme Shop");
    expect(body.get("is_business")).toBe("false");
    expect(body.get("letter").name).toBe("letter.pdf");
    expect(body.get("supporting").name).toBe("card.pdf");
    expect(await screen.findByText(/request for “acme shop” sent/i)).toBeInTheDocument();
  });

  it("asks for both files before sending anything", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("Pending review");
    await user.type(screen.getByLabelText("Sender ID"), "Acme Shop");
    await user.type(screen.getByLabelText("What will you send?"), "Order confirmations for customers.");
    await user.click(screen.getByRole("button", { name: /submit for review/i }));
    expect(await screen.findByText(/upload your signed letter/i)).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("always lets you press submit, and says what is missing", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("Pending review");
    const button = screen.getByRole("button", { name: /submit for review/i });
    expect(button).toBeEnabled();
    await user.click(button);
    expect(await screen.findByText(/enter the name you want to send as/i)).toBeInTheDocument();
    expect(screen.getByText(/describe what you’ll send/i)).toBeInTheDocument();
    expect(screen.getByText(/upload your signed letter/i)).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText("Sender ID"), "Acme");          // fixing a field clears its message
    expect(screen.queryByText(/enter the name you want to send as/i)).not.toBeInTheDocument();
  });

  it("shows the server's field errors", async () => {
    const user = userEvent.setup();
    api.post.mockRejectedValue(new ApiError({
      status: 400, code: "validation_error", message: "Some fields need attention.",
      fields: { letter: ["That file doesn't look like a real PDF."] },
    }));
    renderPage();
    await screen.findByText("Pending review");
    await user.type(screen.getByLabelText("Sender ID"), "Acme Shop");
    await user.type(screen.getByLabelText("What will you send?"), "Order confirmations for customers.");
    await user.upload(screen.getByLabelText("Signed letter of authorization"), pdf());
    await user.upload(screen.getByLabelText("Ghana Card (front)"), pdf("card.pdf"));
    await user.click(screen.getByRole("button", { name: /submit for review/i }));
    expect(await screen.findByText(/doesn't look like a real pdf/i)).toBeInTheDocument();
  });

  it("withdraws a request after confirming", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: /withdraw acme/i }));
    await user.click(screen.getByRole("button", { name: "Withdraw" }));
    await waitFor(() => expect(api.delete).toHaveBeenCalledWith("/sender-ids/1"));
  });

  it("prefills the form when fixing a rejected request", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: /fix and resubmit adom/i }));
    expect(screen.getByLabelText("Sender ID")).toHaveValue("Adom");
    expect(screen.getByLabelText("What will you send?")).toHaveValue("Delivery updates");
    expect(screen.getByRole("radio", { name: /a business/i })).toBeChecked();
  });
});
