// How the 9-in-10 amount did in the test year (2023, a year the model never saw), for the groups a profile belongs to.
// Read from the evaluation the training script wrote; nothing here is re-estimated.
import ev from "@/model/evaluation.json";
import type { Profile } from "./model";

export type Tested = { group: string; n: number; covered: number };

const WORDS: Record<string, string> = {
  Uninsured: "people uninsured all year",
  Medicare: "people on Medicare",
  Private: "people with private cover",
  "Medicaid/other public": "people on Medicaid or other public cover",
  "Age 65+": "people 65 or older",
  "Under 18": "children under 18",
  "3+ conditions": "people with 3 or more of the listed conditions",
  "Poor/near poor income": "people below 125% of the poverty line",
};

const COVERAGE: Record<Profile["coverage"], string> = { private: "Private", medicare: "Medicare", public: "Medicaid/other public", uninsured: "Uninsured" };

/** The test-year groups this profile falls in (coverage first), with the share the 9-in-10 amount covered. */
export function testedGroups(p: Profile, subgroups: Record<string, { n: number; cov90: number }> = ev.subgroups): Tested[] {
  const names = [COVERAGE[p.coverage]];
  if (p.age >= 65) names.push("Age 65+");
  if (p.age < 18) names.push("Under 18");
  if (p.conditions.length >= 3) names.push("3+ conditions");
  if (p.income <= 2) names.push("Poor/near poor income");
  return names.filter((g) => subgroups[g]).map((g) => ({ group: WORDS[g] ?? g, n: subgroups[g].n, covered: subgroups[g].cov90 }));
}

/** Share of everyone in the test year the 9-in-10 amount covered. */
export function testedOverall(): number {
  return ev.calibration.find((c) => c.level === 0.9)!.observed;
}

/** How much the average yearly bill rose from 2022 to 2023, the drift that pulls coverage under 90%. */
export function billGrowth(): number {
  return ev.cpiExperiment.meanOOPgrowth2022to2023;
}
