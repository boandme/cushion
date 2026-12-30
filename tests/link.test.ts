import { describe, expect, it } from "vitest";
import { answersToQuery, queryToAnswers } from "@/lib/link";

describe("answers link", () => {
  it("round-trips the answers, savings and plan maximum", () => {
    const p = { age: 52, female: true, region: 3 as const, income: 4 as const, coverage: "private" as const, health: 3 as const, mental: 2 as const, conditions: ["HIBPDX", "CHOLDX"] };
    const back = queryToAnswers(answersToQuery(p, "1000", "4500"));
    expect(back).toEqual({ profile: p, savings: "1000", oopMax: "4500" });
  });
  it("puts typed cents in the link as whole dollars", () => {
    const p = { age: 52, female: true, region: 3 as const, income: 4 as const, coverage: "private" as const, health: 3 as const, mental: 2 as const, conditions: [] };
    expect(queryToAnswers(answersToQuery(p, "1000.50", "2500."))).toMatchObject({ savings: "1000", oopMax: "2500" });
  });
  it("the estimate API counts typed cents as whole dollars", async () => {
    const { POST } = await import("@/app/api/estimate/route.api");
    const j = await (await POST(new Request("http://x/api/estimate", { method: "POST", body: JSON.stringify({ profile: {}, savings: "1000.50", oopMax: "2500.99" }) }))).json();
    expect(j.savings.amount).toBe(1000); expect(j.oopMax.amount).toBe(2500);
  });
  it("drops unknown conditions and clamps values; no answers means null", () => {
    const back = queryToAnswers("a=120&s=f&r=9&i=4&c=bogus&h=3&m=2&d=HIBPDX.NOPE&sv=12abc");
    expect(back?.profile).toMatchObject({ age: 85, region: 4, coverage: "private", conditions: ["HIBPDX"] });
    expect(back?.savings).toBe("12");
    expect(queryToAnswers("")).toBeNull();
  });
});
