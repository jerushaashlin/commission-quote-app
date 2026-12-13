import { useState } from "react";
import type { Quote } from "../lib/api";
import type { QuoteRequest } from "../lib/validation";

const money = new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD" });
const percent = new Intl.NumberFormat("en-AU", { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function QuoteResult({ quote, loan }: { quote: Quote; loan: QuoteRequest }) {
  const [feedback, setFeedback] = useState("");
  const rate = percent.format(quote.commissionRate);
  const total = money.format(quote.totalCommission);

  async function copySummary() {
    const summary = [
      "Commission quote",
      `Quote ID: ${quote.quoteId}`,
      `Loan amount: ${money.format(loan.loanAmount)} AUD`,
      `Loan term: ${loan.loanTermInMonths} months`,
      `Risk band: ${loan.riskBand}`,
      `Commission rate: ${rate}`,
      `Total commission: ${total} AUD`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(summary);
      setFeedback("Copied to clipboard.");
    } catch {
      setFeedback("Clipboard unavailable. You can select and copy the quote details manually.");
    }
  }

  return (
    <div>
      <dl className="result">
        <div className="result-total">
          <dt>Total commission <span className="unit">AUD</span></dt>
          <dd className="total">{total}</dd>
        </div>
        <div className="result-row">
          <dt>Commission rate</dt>
          <dd>{rate}</dd>
        </div>
        <div className="result-row">
          <dt>Quote ID</dt>
          <dd className="mono">{quote.quoteId}</dd>
        </div>
      </dl>
      <button className="button-secondary" type="button" onClick={copySummary}>
        Copy quote summary
      </button>
      {feedback && <p className="copy-feedback" role="status">{feedback}</p>}
    </div>
  );
}
