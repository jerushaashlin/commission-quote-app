import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { QuoteApiError } from "./lib/api";

async function fillAndSubmit(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/loan amount/i), "250000");
  await user.type(screen.getByLabelText(/loan term/i), "360");
  await user.selectOptions(screen.getByLabelText(/risk band/i), "MEDIUM");
  await user.click(screen.getByRole("button", { name: /generate quote/i }));
}

describe("App", () => {
  it("shows validation errors and does not call the API for invalid input", async () => {
    const submit = vi.fn();
    const user = userEvent.setup();
    render(<App submitQuote={submit} />);
    await user.click(screen.getByRole("button", { name: /generate quote/i }));
    expect(screen.getByText(/enter a loan amount/i)).toBeInTheDocument();
    expect(screen.getByText(/select a risk band/i)).toBeInTheDocument();
    expect(submit).not.toHaveBeenCalled();
  });

  it("shows a loading state, then the quote", async () => {
    type Q = { quoteId: string; commissionRate: number; totalCommission: number };
    let resolve!: (q: Q) => void;
    const submit = vi.fn(() => new Promise<Q>((r) => { resolve = r; }));
    const user = userEvent.setup();
    render(<App submitQuote={submit} />);
    await fillAndSubmit(user);

    expect(await screen.findByRole("status")).toHaveTextContent(/requesting quote/i);
    expect(screen.getByRole("button", { name: /generating/i })).toBeDisabled();
    expect(submit).toHaveBeenCalledWith({ loanAmount: 250000, loanTermInMonths: 360, riskBand: "MEDIUM" });

    resolve({ quoteId: "abc-123", commissionRate: 0.035, totalCommission: 8750 });
    await waitFor(() => expect(screen.getByText("abc-123")).toBeInTheDocument());
    expect(screen.getByText("3.50%")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /generate quote/i })).toBeEnabled();

    await user.selectOptions(screen.getByLabelText(/risk band/i), "HIGH");
    expect(screen.queryByText("abc-123")).not.toBeInTheDocument();
    expect(screen.getByText(/your quote will appear here/i)).toBeInTheDocument();
  });

  it("shows an error message when quote generation fails, and allows retry", async () => {
    const submit = vi.fn().mockRejectedValue(new QuoteApiError("The quote service is temporarily unavailable.", true));
    const user = userEvent.setup();
    render(<App submitQuote={submit} />);
    await fillAndSubmit(user);
    expect(await screen.findByRole("alert")).toHaveTextContent(/temporarily unavailable/i);
    expect(screen.getByRole("button", { name: /generate quote/i })).toBeEnabled();
  });
});
