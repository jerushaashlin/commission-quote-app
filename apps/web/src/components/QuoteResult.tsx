import type { Quote } from "../lib/api";

const money = new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD" });
const percent = new Intl.NumberFormat("en-AU", { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function QuoteResult({ quote }: { quote: Quote }) {
  return (
    <dl className="result">
      <div className="result-total">
        <dt>Total commission <span className="unit">AUD</span></dt>
        <dd className="total">{money.format(quote.totalCommission)}</dd>
      </div>
      <div className="result-row">
        <dt>Commission rate</dt>
        <dd>{percent.format(quote.commissionRate)}</dd>
      </div>
      <div className="result-row">
        <dt>Quote ID</dt>
        <dd className="mono">{quote.quoteId}</dd>
      </div>
    </dl>
  );
}
