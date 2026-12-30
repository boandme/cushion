// How much to put in a health FSA: the tax saved on every dollar set aside against the dollars likely to be
// left unspent and forfeited at the end of the plan year, using the model's spending distribution.
//
// Rules (IRS Rev. Proc. 2025-32 section 3.15; IRS Publication 969): for 2026 an employee may set aside up to
// $3,400; a plan may let up to $680 of unused money carry over, and anything unused beyond that is forfeited.
// Money set aside is free of federal income tax and of Social Security and Medicare tax (6.2% + 1.45%, IRS Topic 751).
import { cdf, quantile } from "./model";

export const FSA_LIMIT_2026 = 3400;
export const FSA_CARRYOVER_2026 = 680;
export const FICA = 0.0765;
export const FEDERAL_RATES = [0.1, 0.12, 0.22, 0.24, 0.32, 0.35, 0.37];

/** `cap`: the plan's out-of-pocket maximum, if given; the year's spending can't go past it. */
export type Dist = { q: number[]; levels: number[]; cap?: number };
const F = (d: Dist, s: number) => (d.cap !== undefined && s > d.cap ? 1 : cdf(d.q, d.levels, s));

/** Expected dollars forfeited when electing E with carryover c: E[max(0, E − c − S)] = ∫₀^{E−c} F(s) ds. */
export function expectedForfeit(d: Dist, election: number, carryover: number, step = 5): number {
  const top = election - carryover;
  if (top <= 0) return 0;
  let sum = 0;
  for (let s = 0; s < top; s += step) {
    const w = Math.min(step, top - s);
    sum += F(d, s + w / 2) * w;
  }
  return sum;
}

/** Chance of losing any money: spending below the election minus the carryover. */
export const chanceOfForfeit = (d: Dist, election: number, carryover: number) =>
  election - carryover <= 0 ? 0 : F(d, election - carryover);

export type Option = { label: string; election: number; taxSaved: number; expectedLost: number; net: number; pLose: number };

export function option(d: Dist, label: string, election: number, rate: number, carryover: number): Option {
  const e = Math.max(0, Math.min(FSA_LIMIT_2026, Math.round(election)));
  const taxSaved = rate * e;
  const expectedLost = expectedForfeit(d, e, carryover);
  return { label, election: e, taxSaved, expectedLost, net: taxSaved - expectedLost, pLose: chanceOfForfeit(d, e, carryover) };
}

/**
 * The election with the highest expected net saving. Raising the election by a dollar saves `rate` in tax and
 * loses that dollar only if spending ends below election − carryover, so the best election is where
 * P(S < E − c) = rate:  E* = c + Q(rate), capped at the legal limit.
 */
export function bestElection(d: Dist, rate: number, carryover: number): number {
  const q = quantile(d.q, d.levels, Math.min(0.99, Math.max(0, rate)));
  return Math.min(FSA_LIMIT_2026, Math.round(carryover + (d.cap !== undefined ? Math.min(d.cap, q) : q)));
}

export function fsaPlan(d: Dist, rate: number, carryover: number, target: number) {
  const best = bestElection(d, rate, carryover);
  return {
    best,
    options: [
      option(d, "Nothing in an FSA", 0, rate, carryover),
      option(d, "The best amount", best, rate, carryover),
      option(d, target > FSA_LIMIT_2026 ? "Target, up to the limit" : "The whole savings target", target, rate, carryover),
    ],
    curve: Array.from({ length: 35 }, (_, i) => (i * FSA_LIMIT_2026) / 34).map((e) => ({ e, net: option(d, "", e, rate, carryover).net })),
  };
}
