// A hundred people like you: the group's yearly out-of-pocket bills at the 100 centiles (0.5%, 1.5%, ... 99.5%),
// read from the same stored distribution the estimate uses, and how many of them a savings amount covers.
import { MODEL, estimate, quantile, route, type Model, type Profile } from "./model";

type Leaf = { q: number[]; pzero: number };

/** The 100 bills, smallest first. People in the share who paid nothing get $0. */
export function hundred(p: Profile, m: Model = MODEL): number[] {
  const leaf = m.nodes[route(p, m).leafIndex] as unknown as Leaf;
  return Array.from({ length: 100 }, (_, i) => {
    const u = (i + 0.5) / 100;
    return u < leaf.pzero ? 0 : Math.max(0, Math.round(quantile(leaf.q, m.levels, u)));
  });
}

/**
 * How many of 100 people like you a savings amount covers for a full year: 100 minus the estimate's
 * chance of needing more, in whole people. This is the same number the estimate gives, not a recount of the bars.
 */
export function coveredOf(p: Profile, savings: number, m: Model = MODEL): number {
  const e = estimate(p, { savings: Math.max(0, Math.round(savings)) }, m);
  return 100 - Math.round((e.savings?.pExceed ?? 1) * 100);
}

/** The line snaps to the 9-in-10 amount when dragged within `pull` dollars of it. */
export function snap(amount: number, p90: number, pull: number): number {
  return Math.abs(amount - p90) <= pull ? p90 : Math.max(0, Math.round(amount));
}
