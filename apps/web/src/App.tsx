import { useRef, useState } from "react";
import { QuoteForm } from "./components/QuoteForm";
import { QuoteResult } from "./components/QuoteResult";
import { createQuote, QuoteApiError, type Quote } from "./lib/api";
import type { QuoteRequest } from "./lib/validation";

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; quote: Quote }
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
      setState({ status: "success", quote: await submitQuote(request) });
    } catch (err) {
      const message = err instanceof QuoteApiError ? err.message : "Something went wrong. Please try again.";
      setState({ status: "error", message });
    } finally {
      inFlight.current = false;
    }
  }

  return (
    <main>
      <h1>Commission Quote</h1>
      <p className="subtitle">Enter the loan details to generate a commission quote.</p>

      <div className="card">
        <QuoteForm loading={state.status === "loading"} onSubmit={handleSubmit} />
      </div>

      <div aria-live="polite">
        {state.status === "loading" && <p className="status" role="status">Requesting quote…</p>}
        {state.status === "error" && <p className="error" role="alert">{state.message}</p>}
        {state.status === "success" && <QuoteResult quote={state.quote} />}
      </div>
    </main>
  );
}
