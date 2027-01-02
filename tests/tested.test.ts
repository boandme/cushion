import { describe, expect, it } from "vitest";
import ev from "@/model/evaluation.json";
import { billGrowth, testedGroups, testedOverall } from "@/lib/tested";
import type { Profile } from "@/lib/model";

const SAMPLE: Profile = { age: 52, female: true, region: 3, income: 4, coverage: "private", health: 3, mental: 2, conditions: ["HIBPDX", "CHOLDX"] };

describe("test-year coverage shown beside the line", () => {
  it("gives the sample profile her coverage group only, with the stored figures", () => {
    expect(testedGroups(SAMPLE)).toEqual([{ group: "people with private cover", n: 9009, covered: 0.88 }]);
  });
  it("adds age, conditions and income groups when they apply", () => {
    const g = testedGroups({ ...SAMPLE, age: 70, coverage: "medicare", income: 2, conditions: ["HIBPDX", "ARTHDX", "DIABDX_M18"] });
    expect(g.map((x) => x.n)).toEqual([ev.subgroups.Medicare.n, ev.subgroups["Age 65+"].n, ev.subgroups["3+ conditions"].n, ev.subgroups["Poor/near poor income"].n]);
    expect(testedGroups({ ...SAMPLE, age: 9, coverage: "public" }).map((x) => x.covered)).toEqual([ev.subgroups["Medicaid/other public"].cov90, ev.subgroups["Under 18"].cov90]);
  });
  it("overall equals the calibration at 90%, the 88.6% in the story", () => {
    expect((testedOverall() * 100).toFixed(1)).toBe("88.6");
    expect((billGrowth() * 100).toFixed(1)).toBe("8.7");
  });
});
