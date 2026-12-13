import { describe, expect, it } from "vitest";
import { validate } from "./validation";

const good = { loanAmount: "1000", loanTermInMonths: "12", riskBand: "LOW" };

describe("validate", () => {
  it("accepts valid input and converts to numbers", () => {
    expect(validate(good)).toEqual({ ok: true, data: { loanAmount: 1000, loanTermInMonths: 12, riskBand: "LOW" } });
  });

  it.each([
    ["empty amount", { ...good, loanAmount: "" }, "loanAmount"],
    ["zero amount", { ...good, loanAmount: "0" }, "loanAmount"],
    ["negative amount", { ...good, loanAmount: "-5" }, "loanAmount"],
    ["huge amount", { ...good, loanAmount: "1e12" }, "loanAmount"],
    ["fractional term", { ...good, loanTermInMonths: "6.5" }, "loanTermInMonths"],
    ["zero term", { ...good, loanTermInMonths: "0" }, "loanTermInMonths"],
    ["term too long", { ...good, loanTermInMonths: "601" }, "loanTermInMonths"],
    ["no risk band", { ...good, riskBand: "" }, "riskBand"],
    ["bogus risk band", { ...good, riskBand: "EXTREME" }, "riskBand"],
  ])("rejects %s", (_n, values, field) => {
    const r = validate(values);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[field as keyof typeof r.errors]).toBeTruthy();
  });
});
