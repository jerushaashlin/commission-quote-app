import { useRef, useState } from "react";
import { QuoteForm } from "./components/QuoteForm";
import { QuoteResult } from "./components/QuoteResult";
import { createQuote, QuoteApiError, type Quote } from "./lib/api";
import type { QuoteRequest } from "./lib/validation";

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; quote: Quote; loan: QuoteRequest }
  | { status: "error"; message: string };

interface AppProps {
  /** Injectable for tests. */
  submitQuote?: (req: QuoteRequest) => Promise<Quote>;
}

export function App({ submitQuote = (r) => createQuote(r) }: AppProps) {
  const [state, setState] = useState<State>({ status: "idle" });
  const inFlight = useRef(false); // guards against double-submit before state re-renders

  async function handleSubmit(request: QuoteRequest) {
    if (inFlight.current) return;
    inFlight.current = true;
    setState({ status: "loading" });
    try {
      setState({ status: "success", quote: await submitQuote(request), loan: request });
    } catch (err) {
      const message = err instanceof QuoteApiError ? err.message : "Something went wrong. Please try again.";
      setState({ status: "error", message });
    } finally {
      inFlight.current = false;
    }
  }

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <span className="brand-mark" aria-hidden="true">%</span>
          <span>Lending Workspace</span>
        </div>
      </header>
      <main>
        <header className="page-heading">
          <h1>Commission Quote</h1>
          <p className="subtitle">Enter the loan details to calculate the commission.</p>
        </header>
        <div className="workspace">
          <section className="card form-card" aria-labelledby="loan-heading">
            <h2 id="loan-heading">Loan details</h2>
            <QuoteForm
              loading={state.status === "loading"}
              onSubmit={handleSubmit}
              onEdit={() => setState({ status: "idle" })}
            />
          </section>
          <section className="card quote-card" aria-labelledby="result-heading">
            <h2 id="result-heading">Quote summary</h2>
            <div className="quote-content" aria-live="polite">
              {state.status === "idle" && <p className="quote-placeholder">Your quote will appear here after you generate it.</p>}
              {state.status === "loading" && <p className="status" role="status"><span className="spinner" aria-hidden="true" />Requesting quote…</p>}
              {state.status === "error" && <p className="error" role="alert">{state.message}</p>}
              {state.status === "success" && <QuoteResult quote={state.quote} loan={state.loan} />}
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
