import { describe, expect, it } from "vitest";
import { dollars, pct1, wholeDollars } from "../lib/format";

describe("pct1", () => {
  it("rounds halves away from zero and drops the sign", () => {
    expect(pct1(-3.55)).toBe("3.6");
    expect(pct1(-10.31)).toBe("10.3");
    expect(pct1(1.44)).toBe("1.4");
    expect(pct1(0)).toBe("0.0");
  });
});

describe("dollars as typed", () => {
  it("keeps typed cents apart, so digits typed after the point never join the dollars", () => {
    // typed one key at a time, as the field sees it
    let v = ""; for (const k of "1000.50") v = dollars(v + k);
    expect(v).toBe("1000.50"); expect(wholeDollars(v)).toBe("1000");
    let m = ""; for (const k of "$2,500.00") m = dollars(m + k);
    expect(wholeDollars(m)).toBe("2500");
    expect(dollars("1.2.3")).toBe("1.23"); expect(wholeDollars("")).toBe("");
  });
  it("drops commas and the dollar sign", () => {
    expect(dollars("$1,000")).toBe("1000");
    expect(dollars("2500")).toBe("2500");
    expect(dollars("")).toBe("");
  });
});
