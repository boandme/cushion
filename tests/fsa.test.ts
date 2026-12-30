import { describe, expect, it } from "vitest";
import { MODEL, route, type Profile } from "@/lib/model";
import { FSA_CARRYOVER_2026, FSA_LIMIT_2026, bestElection, chanceOfForfeit, expectedForfeit, fsaPlan, option, type Dist } from "@/lib/fsa";

const P: Profile = { age: 52, female: true, region: 3, income: 4, coverage: "private", health: 3, mental: 2, conditions: ["HIBPDX", "CHOLDX"] };
const leafDist = (p: Profile): Dist => {
  const n = MODEL.nodes[route(p).leafIndex] as { q: number[] };
  return { q: n.q, levels: MODEL.levels };
};
const d = leafDist(P);

describe("FSA election", () => {
  it("uses the 2026 IRS limits", () => {
    expect(FSA_LIMIT_2026).toBe(3400);
    expect(FSA_CARRYOVER_2026).toBe(680);
  });
  it("never suggests more than the plan's out-of-pocket maximum can use (spending stops there)", () => {
    const free = bestElection(d, 0.2965, 0);
    const capped: Dist = { ...d, cap: 50 };
    expect(free).toBeGreaterThan(50);
    expect(bestElection(capped, 0.2965, 0)).toBe(50);
    expect(bestElection(capped, 0.2965, 680)).toBe(730);
    expect(chanceOfForfeit(capped, 100, 0)).toBe(1);
    expect(expectedForfeit(capped, 100, 0)).toBeCloseTo(expectedForfeit(d, 50, 0) + 50, 0);
    // a maximum above the best amount changes nothing
    expect(bestElection({ ...d, cap: 5000 }, 0.2965, 0)).toBe(free);
  });
  it("forfeits nothing at or below the carryover", () => {
    expect(expectedForfeit(d, 500, 680)).toBe(0);
    expect(chanceOfForfeit(d, 680, 680)).toBe(0);
  });
  it("expected forfeit grows with the election and never exceeds it", () => {
    let last = 0;
    for (let e = 0; e <= 3400; e += 200) {
      const f = expectedForfeit(d, e, 0);
      expect(f).toBeGreaterThanOrEqual(last - 1e-9);
      expect(f).toBeLessThanOrEqual(e);
      last = f;
    }
  });
  it("the best election beats nearby elections (the newsvendor rule)", () => {
    for (const rate of [0.1765, 0.2965, 0.4]) for (const c of [0, 680]) {
      const b = bestElection(d, rate, c);
      const nb = option(d, "", b, rate, c).net;
      for (const delta of [-300, -100, 100, 300]) {
        const e = b + delta;
        if (e < 0 || e > FSA_LIMIT_2026) continue;
        expect(nb).toBeGreaterThanOrEqual(option(d, "", e, rate, c).net - 2);
      }
    }
  });
  it("a higher tax rate or a carryover raises the best election", () => {
    expect(bestElection(d, 0.4, 0)).toBeGreaterThan(bestElection(d, 0.2, 0));
    expect(bestElection(d, 0.3, 680)).toBeGreaterThan(bestElection(d, 0.3, 0));
  });
  it("the plan is never worse than putting nothing in", () => {
    const p = fsaPlan(d, 0.2965, 0, 3726);
    expect(p.options[1].net).toBeGreaterThanOrEqual(p.options[0].net);
    expect(p.options[0].net).toBe(0);
    expect(p.options[1].net).toBeGreaterThanOrEqual(p.options[2].net - 1e-9);
    expect(p.options[2].election).toBeLessThanOrEqual(FSA_LIMIT_2026);
  });
  it("names the target row as capped when the target is above the limit", () => {
    expect(fsaPlan(d, 0.2965, 0, 3726).options[2].label).toBe("Target, up to the limit");
    expect(fsaPlan(d, 0.2965, 0, 2000).options[2].label).toBe("The whole savings target");
  });
  it("matches a hand check on a uniform spending distribution", () => {
    // S uniform on [0, 1000]: E[forfeit at E=600] = 600²/2000 = 180, best at rate 0.3 = 300
    const u: Dist = { q: [0, 1000], levels: [0, 1] } as Dist;
    const lv = [0.05, 0.1, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.7, 0.75, 0.8, 0.85, 0.9, 0.925, 0.95, 0.975, 0.99];
    const uq: Dist = { q: lv.map((l) => l * 1000), levels: lv };
    expect(expectedForfeit(uq, 600, 0, 1)).toBeCloseTo(180, 0);
    expect(bestElection(uq, 0.3, 0)).toBe(300);
    void u;
  });
});

import bt from "@/model/fsa-backtest.json";
describe("FSA backtest on 2023", () => {
  it("Cushion's amount beats one amount for everyone at every rate, and the whole cushion loses money", () => {
    for (const r of Object.values(bt.rates)) {
      expect(r.results["Cushion's amount"].meanNet).toBeGreaterThan(r.results["One amount for everyone"].meanNet);
      expect(r.results.gainOverOneAmount.ci95[0]).toBeGreaterThan(0);
      expect(r.results["Whole 9-in-10 cushion"].meanNet).toBeLessThan(0);
    }
    expect(bt.test).toBe(2023);
  });
});
