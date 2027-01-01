import { describe, expect, it } from "vitest";
import { coveredOf, hundred, snap } from "@/lib/hundred";
import { estimate, savingsGap, type Profile } from "@/lib/model";

const SAMPLE: Profile = { age: 52, female: true, region: 3, income: 4, coverage: "private", health: 3, mental: 2, conditions: ["HIBPDX", "CHOLDX"] };
const OTHERS: Profile[] = [
  SAMPLE,
  { age: 28, female: false, region: 4, income: 4, coverage: "private", health: 1, mental: 1, conditions: [] },
  { age: 70, female: true, region: 2, income: 3, coverage: "medicare", health: 4, mental: 3, conditions: ["DIABDX_M18", "ARTHDX", "HIBPDX"] },
  { age: 35, female: false, region: 3, income: 3, coverage: "uninsured", health: 3, mental: 2, conditions: [] },
];

describe("a hundred people like you", () => {
  it("draws 100 bills, smallest first, from the estimate's own distribution", () => {
    for (const p of OTHERS) {
      const b = hundred(p);
      expect(b).toHaveLength(100);
      for (let i = 1; i < 100; i++) expect(b[i]).toBeGreaterThanOrEqual(b[i - 1]);
      const e = estimate(p);
      // the bar at the middle sits at the median, the 90th bar just under the 9-in-10 amount
      expect(Math.abs(b[49] - e.cushions.p50)).toBeLessThanOrEqual(Math.max(5, e.cushions.p50 * 0.05));
      expect(b[89]).toBeLessThanOrEqual(e.cushions.p90);
      expect(b[90]).toBeGreaterThanOrEqual(e.cushions.p90);
    }
  });
  it("gives $0 to the share who paid nothing", () => {
    const b = hundred(SAMPLE);
    const e = estimate(SAMPLE);
    expect(b.filter((x) => x === 0).length).toBe(Math.round(e.pzero * 100));
  });
  it("counts the people covered exactly as the estimate does, to the dollar", () => {
    for (const p of OTHERS) {
      const e = estimate(p);
      expect(coveredOf(p, e.cushions.p90)).toBe(90);
      for (const s of [0, 1, 250, 1000, 2500, 5000, 20000]) {
        const est = estimate(p, { savings: s });
        expect(coveredOf(p, s)).toBe(100 - Math.round(est.savings!.pExceed * 100));
      }
    }
  });
  it("matches the estimate's target, gap and monthly pace for the sample", () => {
    const e = estimate(SAMPLE, { savings: 1000 });
    const g = savingsGap(1000, e.cushions.p90, 12);
    expect(g.gap).toBe(e.cushions.p90 - 1000);
    expect(g.monthly).toBe(Math.ceil((e.cushions.p90 - 1000) / 12));
    expect(coveredOf(SAMPLE, 1000)).toBe(100 - Math.round(e.savings!.pExceed * 100));
  });
  it("snaps the line to the 9-in-10 amount", () => {
    expect(snap(2410, 2450, 60)).toBe(2450);
    expect(snap(2300, 2450, 60)).toBe(2300);
    expect(snap(-5, 2450, 60)).toBe(0);
  });
});
