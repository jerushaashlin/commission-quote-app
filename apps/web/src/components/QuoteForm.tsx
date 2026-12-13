import { useState, type FormEvent } from "react";
import { RISK_BANDS, validate, type FieldErrors, type FormValues, type QuoteRequest } from "../lib/validation";

interface Props {
  loading: boolean;
  onSubmit: (data: QuoteRequest) => void;
  onEdit: () => void;
}

const sampleLoan: FormValues = {
  loanAmount: "250000",
  loanTermInMonths: "360",
  riskBand: "MEDIUM",
};

export function QuoteForm({ loading, onSubmit, onEdit }: Props) {
  const [values, setValues] = useState<FormValues>({ loanAmount: "", loanTermInMonths: "", riskBand: "" });
  const [errors, setErrors] = useState<FieldErrors>({});

  function set(field: keyof FormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    onEdit();
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const result = validate(values);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    onSubmit(result.data);
  }

  function loadSample() {
    setValues(sampleLoan);
    setErrors({});
    onEdit();
  }

  return (
    <form onSubmit={handleSubmit} noValidate aria-busy={loading}>
      <div className="field">
        <label htmlFor="loanAmount">Loan amount <span className="unit">AUD</span></label>
        <input
          id="loanAmount" type="number" inputMode="decimal" step="any" min="0"
          placeholder="250000"
          value={values.loanAmount} onChange={(e) => set("loanAmount", e.target.value)}
          aria-invalid={!!errors.loanAmount} aria-describedby={errors.loanAmount ? "loanAmount-err" : undefined}
          disabled={loading}
        />
        {errors.loanAmount && <p id="loanAmount-err" className="field-error">{errors.loanAmount}</p>}
      </div>

      <div className="field">
        <label htmlFor="loanTermInMonths">Loan term (months)</label>
        <input
          id="loanTermInMonths" type="number" inputMode="numeric" step="1" min="1"
          placeholder="360"
          value={values.loanTermInMonths} onChange={(e) => set("loanTermInMonths", e.target.value)}
          aria-invalid={!!errors.loanTermInMonths} aria-describedby={errors.loanTermInMonths ? "term-err" : undefined}
          disabled={loading}
        />
        {errors.loanTermInMonths && <p id="term-err" className="field-error">{errors.loanTermInMonths}</p>}
      </div>

      <div className="field">
        <label htmlFor="riskBand">Risk band</label>
        <select
          id="riskBand" value={values.riskBand} onChange={(e) => set("riskBand", e.target.value)}
          aria-invalid={!!errors.riskBand} aria-describedby={errors.riskBand ? "risk-err" : undefined}
          disabled={loading}
        >
          <option value="">Choose a risk band</option>
          {RISK_BANDS.map((band) => <option key={band} value={band}>{band[0] + band.slice(1).toLowerCase()}</option>)}
        </select>
        {errors.riskBand && <p id="risk-err" className="field-error">{errors.riskBand}</p>}
      </div>

      <button type="submit" disabled={loading}>
        {loading ? "Generating…" : "Generate Quote"}
      </button>
      <button className="button-secondary" type="button" disabled={loading} onClick={loadSample}>
        Load sample loan
      </button>
    </form>
  );
}
