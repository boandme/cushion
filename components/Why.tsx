import Link from "next/link";
import ev from "@/model/evaluation.json";
import { estimate, MODEL, type Profile } from "@/lib/model";
import { pct1 } from "@/lib/format";
import { tightCommas } from "@/components/tightCommas";
import { answersToQuery } from "@/lib/link";
import { BASE_PATH } from "@/lib/api-client";

const usd = (x: number) => `$${Math.round(x).toLocaleString("en-US")}`;
const EXAMPLES: { label: string; p: Profile }[] = [
  { label: "I am 28, with private cover, in excellent health", p: { age: 28, female: false, region: 4, income: 4, coverage: "private", health: 1, mental: 1, conditions: [] } },
  { label: "I am 52, with private cover, high blood pressure and cholesterol", p: { age: 52, female: true, region: 3, income: 4, coverage: "private", health: 3, mental: 2, conditions: ["HIBPDX", "CHOLDX"] } },
  { label: "I am 70, on Medicare, with diabetes, arthritis and high blood pressure", p: { age: 70, female: true, region: 2, income: 3, coverage: "medicare", health: 4, mental: 3, conditions: ["DIABDX_M18", "ARTHDX", "HIBPDX"] } },
  { label: "I am 35, uninsured, in good health", p: { age: 35, female: false, region: 3, income: 3, coverage: "uninsured", health: 3, mental: 2, conditions: [] } },
];

/** After the estimate: other sentences, why a cushion and not an average, and what the model is. */
export function Why() {
  const rows = EXAMPLES.map((e) => ({ ...e, r: estimate(e.p) }));
  const max = Math.max(...rows.map((x) => x.r.cushions.p95));
  const y23 = ev.years["2023"];
  return (
    <section id="why" aria-labelledby="why-h" className="no-print scroll-mt-4 border-t-[3px] border-ink px-4 py-12 sm:px-8">
      <h2 id="why-h" className="max-w-4xl text-[34px] sm:text-[48px]">One number for everyone is wrong for most people</h2>
      <p className="mt-3 max-w-3xl text-[19px]">What people paid out of pocket in a year, by who they are. The thick bar ends where 9 in 10 were covered; the thin line runs to 19 in 20. Each sentence opens as its own estimate.</p>
      <table className="mt-6 w-full max-w-5xl text-left">
        <caption className="sr-only">Cushion that covered 9 in 10 and 19 in 20 people like each example</caption>
        <thead><tr className="border-b-[3px] border-ink text-[16px]"><th className="py-2 pr-4 font-bold">People like this</th><th className="hidden py-2 font-bold md:table-cell">Spread</th><th className="py-2 pl-4 text-right font-bold">9 in 10 under</th></tr></thead>
        <tbody>
          {rows.map(({ label, p, r }) => (
            <tr key={label} className="border-b border-ink align-middle">
              <td className="py-3 pr-4 text-[19px] font-semibold">
                <a href={`${BASE_PATH}/estimate/?${answersToQuery(p, "", "")}`} className="underline decoration-2 underline-offset-4 hover:bg-white">{label}</a>
                <svg className="mt-2 block h-3 w-full md:hidden" viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true">
                  <rect x="0" y="2" width={(r.cushions.p90 / max) * 100} height="8" fill="#111" />
                  <rect x={(r.cushions.p90 / max) * 100} y="5.5" width={((r.cushions.p95 - r.cushions.p90) / max) * 100} height="1" fill="#111" />
                </svg>
              </td>
              <td className="hidden w-[40%] py-3 md:table-cell">
                <svg className="block h-5 w-full" viewBox="0 0 100 16" preserveAspectRatio="none" aria-hidden="true">
                  <rect x="0" y="3" width={(r.cushions.p90 / max) * 100} height="10" fill="#111" />
                  <rect x={(r.cushions.p90 / max) * 100} y="7.5" width={((r.cushions.p95 - r.cushions.p90) / max) * 100} height="1.2" fill="#111" />
                </svg>
              </td>
              <td className="fig py-3 pl-4 text-right text-[24px]">{tightCommas(usd(r.cushions.p90))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 max-w-3xl text-[16px] text-muted">Out-of-pocket payments for care and prescriptions, 2022 and 2023 survey dollars. Premiums not included. People uninsured all year used little care in the survey, so their recorded spending is low; that doesn&apos;t make going without coverage cheap when something serious happens.</p>

      <h2 className="mt-14 max-w-4xl text-[30px] sm:text-[40px]">Why a cushion, not an average</h2>
      <dl className="mt-6 grid max-w-5xl gap-8 md:grid-cols-3">
        {[
          ["41%", "of US adults had debt from medical or dental bills (KFF Health Care Debt Survey, 2022)."],
          ["63%", "of adults would cover a $400 emergency expense with cash or its equivalent (Federal Reserve, 2025)."],
          [`${usd(y23.p50)} / ${usd(y23.p90)}`, "median and 90th-percentile yearly out-of-pocket spending in MEPS 2023. Planning on the typical year leaves the costly one uncovered."],
        ].map(([n, t]) => (
          <div key={n} className="flex flex-col border-t-[3px] border-ink pt-3"><dt className="fig order-1 text-[44px] leading-none">{tightCommas(n)}</dt><dd className="order-2 mt-2 text-[17px]">{t}</dd></div>
        ))}
      </dl>

      <h2 className="mt-14 max-w-4xl text-[30px] sm:text-[40px]">What you give, what you get</h2>
      <dl className="mt-4 max-w-4xl text-[17px]">
        {[
          ["You give", "Age, sex, region, income band, coverage, how you rate your health, and which of nine common conditions a doctor has named. No names, no account, no bank details."],
          ["The model", `A decision tree places you in one of ${MODEL.nLeaves} groups of similar people and reads that group's full spread of yearly costs. It says which answers decided the group.`],
          ["You get", "A savings target, the gap from what you have and a monthly pace, the chance your savings fall short, a household total, and a printout to share with whoever handles the money."],
        ].map(([a, b]) => <div key={a} className="border-b border-ink py-3"><dt className="font-extrabold">{a}</dt><dd>{b}</dd></div>)}
        <div className="border-b border-ink py-3"><dt className="font-extrabold">Tested on</dt><dd>All {ev.test.nTest.toLocaleString()} people in 2023, a year the model never saw: {pct1(ev.bootstrapP90["Age band x coverage table"].meanPct)}% lower 90th-percentile error than an age-and-coverage lookup table. <Link className="font-semibold underline" href="/evaluation">See the test</Link>.</dd></div>
      </dl>
      <p className="mt-6 max-w-4xl text-[16px]">Free, no account, nothing stored. An educational estimate, not advice. Cushion finds people in the federal Medical Expenditure Panel Survey who answered the same way ({(ev.years["2022"].n + y23.n).toLocaleString()} people, 2022 and 2023) and shows what they actually paid out of pocket in a year.</p>
    </section>
  );
}
