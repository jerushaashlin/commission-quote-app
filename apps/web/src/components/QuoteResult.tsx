import type { Quote } from "../lib/api";

const money = new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD" });
const percent = new Intl.NumberFormat("en-AU", { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function QuoteResult({ quote }: { quote: Quote }) {
  return (
    <section className="card result" aria-labelledby="result-heading">
      <h2 id="result-heading">Commission quote</h2>
      <dl>
        <dt>Quote ID</dt>
        <dd className="mono">{quote.quoteId}</dd>
        <dt>Commission rate</dt>
        <dd>{percent.format(quote.commissionRate)}</dd>
        <dt>Total commission</dt>
        <dd className="total">{money.format(quote.totalCommission)}</dd>
      </dl>
    </section>
  );
}
