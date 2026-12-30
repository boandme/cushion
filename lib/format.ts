/** Absolute value of a percentage to one decimal, rounding halves away from zero (3.55 -> "3.6"), as in the writeup. */
export function pct1(x: number): string {
  return (Math.round(Math.abs(x) * 10 + 1e-9) / 10).toFixed(1);
}

/**
 * A dollar amount as it is typed ("$1,000", "1000.50"), without the sign and commas. The point and up to two cents
 * stay in the field while typing: dropping the point on the keystroke that typed it let the next digits join the
 * dollars ("1000.50" became 100050). Amounts are used in whole dollars (see wholeDollars).
 */
export function dollars(typed: string): string {
  const [whole, ...rest] = typed.split(".");
  const d = whole.replace(/[^0-9]/g, "").slice(0, 9);
  return rest.length ? `${d}.${rest.join("").replace(/[^0-9]/g, "").slice(0, 2)}` : d;
}

/** Whole dollars from a typed amount ("1000.50" is 1000, never 100050); "" stays "". */
export function wholeDollars(typed: string): string {
  return typed.split(".")[0].replace(/[^0-9]/g, "");
}
