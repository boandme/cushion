import type { Metadata } from "next";
import { pct1 } from "@/lib/format";
import ev from "@/model/evaluation.json";
import { Calibration } from "@/components/Calibration";
import fsa from "@/model/fsa-backtest.json";

export const metadata: Metadata = { title: "How well it works · Cushion" };
const usd = (x: number) => `$${Math.round(x).toLocaleString("en-US")}`;
const NAMES = Object.keys(ev.test.models) as (keyof typeof ev.test.models)[];
const TREE = "Cushion model (distribution tree)";
const LV = ["0.5", "0.75", "0.9", "0.95"] as const;

/** Display only: share of people who lost money, red on a white bar (same number as the words beside it). */
function LostBar({ share }: { share: number }) {
  return <svg aria-hidden="true" className="mt-1 block h-2.5 w-full max-w-[9rem] border border-ink bg-covered" viewBox="0 0 100 10" preserveAspectRatio="none"><rect x="0" y="0" width={Math.max(0, Math.min(100, share * 100))} height="10" fill="var(--color-owed)" /></svg>;
}

const FSA_ROWS = ["Nothing", "One amount for everyone", "Age-band table", "Cushion's amount", "Whole 9-in-10 cushion"] as const;

export default function Evaluation() {
  const m = ev.test.models;
  return (
    <div className="max-w-5xl px-4 py-10 sm:px-8">
      <h1 className="text-[40px] sm:text-[60px]"><span className="block text-[20px] font-bold tracking-normal sm:text-[24px]">Appendix A</span>How well it works</h1>
      <p className="mt-3 text-lg text-muted">Tested on a year the model never saw. Settings were chosen by training on 2021 and checking on 2022; the final model was then trained on 2021–2022 and scored once on all {ev.test.nTest.toLocaleString()} people in the 2023 survey.</p>

      <section className="opener mt-8">
        <h2 className="text-[30px]"><span className="mr-2">Table A1.</span>Test year 2023 against baselines</h2>
        <p className="mt-1 text-[15px] text-muted">Pinball loss measures how far a predicted percentile is from what people actually spent, penalising misses on the wrong side more (lower is better). Coverage is the share of people who spent at or below the predicted amount; it should match the level. All numbers use the MEPS survey weights.</p>
        <div className="sm:hidden">
          {LV.map((t) => (
            <div key={t} className="mt-5">
              <h3 className="border-b-2 border-ink pb-1 font-semibold">{Number(t) * 100}th percentile</h3>
              <ul>{NAMES.map((n) => <li key={n} className={`border-b border-rule py-2 text-[15px] ${n === TREE ? "bg-ledger-soft font-semibold" : ""}`}><span className="block">{n}</span><span className="tabular block">loss {m[n][t].pinball.toFixed(0)} · {(m[n][t].coverage * 100).toFixed(1)}% covered · <span className="font-normal text-muted">avg {usd(m[n][t].meanCushion)}</span></span></li>)}</ul>
            </div>
          ))}
        </div>
        <div className="hidden overflow-x-auto sm:block print:block" tabIndex={0} role="region" aria-label="Test results table"><table className="mt-4 w-full min-w-[720px] text-left text-[15px] tabular">
          <caption className="sr-only">Pinball loss, coverage and average cushion by model and level</caption>
          <thead><tr className="border-b-2 border-ink"><th className="py-2 pr-3 font-semibold">Model</th>{LV.map((t) => <th key={t} className="pr-3 font-semibold">{Number(t) * 100}th percentile</th>)}</tr></thead>
          <tbody>
            {NAMES.map((n) => (
              <tr key={n} className={`border-b border-rule ${n === TREE ? "bg-ledger-soft font-semibold" : ""}`}>
                <td className="py-2 pr-3 align-top">{n}</td>
                {LV.map((t) => <td key={t} className="py-2 pr-3 align-top whitespace-nowrap"><span className="block">loss {m[n][t].pinball.toFixed(0)}</span><span className="block">{(m[n][t].coverage * 100).toFixed(1)}% covered</span><span className="block font-normal text-muted">avg {usd(m[n][t].meanCushion)}</span></td>)}
              </tr>
            ))}
          </tbody>
        </table></div>
        <dl className="mt-6">
          {Object.entries(ev.bootstrapP90).map(([k, b]) => (
            <div key={k} className="grid grid-cols-[6.5rem_1fr] gap-4 border-b border-rule py-3">
              <dt className="fig text-xl font-semibold text-ledger">{b.meanPct > 0 ? "+" : "−"}{pct1(b.meanPct)}%</dt>
              <dd className="text-[15px]">90th-percentile loss of the Cushion model vs <strong>{k.split(" (")[0]}</strong> (95% interval {b.lo.toFixed(1).replace("-", "−")}% to {b.hi.toFixed(1).replace("-", "−")}%, paired bootstrap, 500 resamples)</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-[15px]">The Cushion model beats both simple baselines at every level. A gradient-boosting model (a separate model per percentile) is about 1% better on loss, but at the 90th percentile it covers {(m["Gradient boosting, one model per quantile (benchmark)"]["0.9"].coverage * 100).toFixed(1)}% of people instead of {(m[TREE]["0.9"].coverage * 100).toFixed(1)}%, and it can&apos;t give a full distribution or a reason. I chose the tree for calibration and explainability, and report the gap.</p>
      </section>

      <div className="mt-12 grid gap-12 md:grid-cols-2">
        <section className="opener">
          <h2 className="text-[26px]"><span className="mr-2">Figure A1.</span>Calibration in 2023</h2>
          <Calibration pts={ev.calibration} />
          <p className="mt-2 text-[15px] text-muted">Points sit slightly under the line: 2023 costs were higher than 2021–2022 (average {usd(ev.years["2023"].meanOOP)} vs {usd(ev.years["2022"].meanOOP)}), so cushions built on past years cover a little less than stated. Below the median many people spend $0, so lower levels are not shown.</p>
          <p className="mt-2 text-[15px] text-muted">Does a price index fix it? Restating the training years in 2023 prices with the CPI for medical care moved 90th-percentile coverage only from {(ev.test.models[TREE]["0.9"].coverage * 100).toFixed(1)}% to {(ev.cpiExperiment.cov90 * 100).toFixed(1)}%: medical prices rose {(ev.cpiExperiment.cpiGrowth2022to2023 * 100).toFixed(1)}% from 2022 to 2023 while average out-of-pocket spending rose {(ev.cpiExperiment.meanOOPgrowth2022to2023 * 100).toFixed(1)}%. Prices explain little of the drift.</p>
        </section>
        <section className="opener">
          <h2 className="text-[26px]"><span className="mr-2">Table A2.</span>Does it work for everyone?</h2>
          <p className="mt-1 text-[15px] text-muted">Share of 2023 people covered by their 90th-percentile cushion (target 90%).</p>
          <table className="mt-3 w-full text-left text-[15px] tabular">
            <caption className="sr-only">Coverage at the 90th percentile by group</caption>
            <thead><tr className="border-b-2 border-ink"><th className="py-2 font-semibold">Group</th><th className="pr-2 font-semibold">People</th><th className="pr-3 font-semibold">Covered</th><th className="w-[30%] font-semibold sm:w-[34%]"><span className="sr-only">Drawn against the target</span><span aria-hidden="true" className="flex justify-between text-[12px] font-normal text-muted"><span>85%</span><span>90%</span><span>95%</span></span></th></tr></thead>
            <tbody>{Object.entries(ev.subgroups).map(([k, v]) => { const x = Math.max(0, Math.min(100, (v.cov90 * 100 - 85) * 10)); return <tr key={k} className="border-b border-rule"><td className="py-2">{k}</td><td className="pr-2">{v.n.toLocaleString()}</td><td className="pr-3">{(v.cov90 * 100).toFixed(1)}%</td><td aria-hidden="true"><svg className="block h-5 w-full" viewBox="0 0 100 20" preserveAspectRatio="none"><line x1="0" x2="100" y1="10" y2="10" stroke="currentColor" strokeOpacity=".35" strokeWidth="1" vectorEffect="non-scaling-stroke" /><line x1="50" x2="50" y1="2" y2="18" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" /><line x1={Math.min(x, 50)} x2={Math.max(x, 50)} y1="10" y2="10" stroke={x < 50 ? "var(--color-owed)" : "var(--color-ink)"} strokeWidth="4" vectorEffect="non-scaling-stroke" /></svg></td></tr>; })}</tbody>
          </table>
          <p className="mt-2 text-[13px] text-muted">Each row is drawn from the 90% target (black tick): red to the left where a group was covered less often than stated.</p>
          <p className="mt-3 text-[15px] text-muted">Cushions differ a lot between people: the 9-in-10 cushion is {usd(ev.cushionSpread.p10)} for the 10th percentile of people, {usd(ev.cushionSpread.p50)} at the median and {usd(ev.cushionSpread.p90)} at the 90th percentile. One number for everyone is too much for many and far too little for some.</p>
        </section>
      </div>

      <section className="opener mt-12">
        <h2 className="text-[30px]"><span className="mr-2">Table A3.</span>The health FSA amount, tested on 2023</h2>
        <p className="mt-1 text-[15px] text-muted">For each of the {fsa.people.toLocaleString()} {fsa.who} in the 2023 survey, the amount was chosen from a model trained on 2021–2022 only and scored against what that person really paid in 2023: tax saved (amount × rate) minus the amount left unspent, with no carryover and the {usd(fsa.limit)} limit. Averages per person, survey-weighted.</p>
        <div className="sm:hidden">
          {Object.entries(fsa.rates).map(([label, r]) => (
            <div key={r.rate} className="mt-5">
              <h3 className="border-b-2 border-ink pb-1 font-semibold">{label}</h3>
              <ul>{FSA_ROWS.map((k) => { const x = r.results[k]; return <li key={k} className={`border-b border-rule py-2 text-[15px] ${k === "Cushion's amount" ? "bg-ledger-soft font-semibold" : ""}`}><span className="block">{k}</span><span className="tabular block">net {x.meanNet < 0 ? "−" : ""}${Math.abs(x.meanNet).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · <span className="font-normal text-muted">avg amount {usd(x.meanAmount)} · {(x.shareLosing * 100).toFixed(0)}% lost some</span></span><LostBar share={x.shareLosing} /></li>; })}</ul>
            </div>
          ))}
        </div>
        <div className="hidden overflow-x-auto sm:block print:block" tabIndex={0} role="region" aria-label="FSA backtest table"><table className="mt-4 w-full min-w-[640px] text-left text-[15px] tabular">
          <caption className="sr-only">Average amount, average net and share who lost money, by way of choosing, at three tax rates</caption>
          <thead><tr className="border-b-2 border-ink"><th className="py-2 pr-3 font-semibold">How the amount is chosen</th>{Object.keys(fsa.rates).map((r) => <th key={r} className="pr-3 font-semibold">{r}</th>)}</tr></thead>
          <tbody>
            {FSA_ROWS.map((k) => (
              <tr key={k} className={`border-b border-rule ${k === "Cushion's amount" ? "bg-ledger-soft font-semibold" : ""}`}>
                <td className="py-2 pr-3 align-top">{k}</td>
                {Object.values(fsa.rates).map((r) => { const x = r.results[k]; return <td key={r.rate} className="py-2 pr-3 align-top whitespace-nowrap"><span className="block">net {x.meanNet < 0 ? "−" : ""}${Math.abs(x.meanNet).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span><span className="block font-normal text-muted">avg amount {usd(x.meanAmount)}</span><span className="block font-normal text-muted">{(x.shareLosing * 100).toFixed(0)}% lost some</span><LostBar share={x.shareLosing} /></td>; })}
              </tr>
            ))}
          </tbody>
        </table></div>
        <p className="mt-2 text-[13px] text-muted">Under each entry, the bar is the share of people who lost some money (red) out of everyone (the whole bar).</p>
        <p className="mt-3 text-[15px]">At the 22% bracket, Cushion&apos;s amount came out ahead of one amount for everyone by ${fsa.rates["22% bracket + FICA"].results.gainOverOneAmount.mean.toFixed(2)} a person (95% interval ${fsa.rates["22% bracket + FICA"].results.gainOverOneAmount.ci95[0].toFixed(2)} to ${fsa.rates["22% bracket + FICA"].results.gainOverOneAmount.ci95[1].toFixed(2)}, 500 bootstrap resamples of people). The gains are small in dollars because most people in this group spend little out of pocket, so the best amount is small. The larger finding is the last row: putting the whole 9-in-10 cushion into an FSA lost money for {(fsa.rates["22% bracket + FICA"].results["Whole 9-in-10 cushion"].shareLosing * 100).toFixed(0)}% of people, {usd(-fsa.rates["22% bracket + FICA"].results["Whole 9-in-10 cushion"].meanNet)} on average. The cushion belongs in savings you can reach; only a slice of it belongs in an FSA.</p>
        <p className="mt-2 text-sm text-muted">Reproduce: <code>python3 scripts/fsa_backtest.py ./meps</code> (writes <code>model/fsa-backtest.json</code>). MEPS out-of-pocket spending excludes over-the-counter purchases, which an FSA can also pay for, so real FSA spending can run a little higher.</p>
      </section>

      <section className="opener mt-12">
        <h2 className="text-[30px]">Limitations and risks</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px]">
          <li><strong>Groups, not individuals.</strong> The model predicts what people with the same answers spent. Your own year depends on things it doesn&apos;t know: planned care, your plan&apos;s design, your providers&apos; prices.</li>
          <li><strong>Drift.</strong> The deployed model uses 2022–2023 spending. In the test year, cushions built on earlier years covered about one percentage point fewer people than stated, and a medical price index did not fix it, so expect some drift in later years.</li>
          <li><strong>What&apos;s counted.</strong> Out-of-pocket payments for care and prescriptions recorded by MEPS. Premiums, over-the-counter purchases and non-medical costs of illness (lost wages, travel) are not included.</li>
          <li><strong>The tail is thin.</strong> Very large bills are rare and hard to predict. Above the 99th percentile the model uses a fitted exponential tail, which may understate catastrophic years.</li>
          <li><strong>Survey answers.</strong> MEPS relies on household reports checked against providers; conditions are self-reported diagnoses. Small groups (for example the uninsured with several conditions) are more uncertain than one number suggests.</li>
          <li><strong>Households.</strong> The household view assumes members&apos; costs are independent; real families share risks.</li>
          <li><strong>Not advice.</strong> Cushion is an educational estimate. It recommends no products. Its savings target is the amount that covered 9 in 10 people with the same answers, a starting point to check against your own plan and budget, not personal financial advice.</li>
        </ul>
      </section>

      <section className="opener mt-12 overflow-x-auto text-[15px]">
        <h2 className="text-[26px]"><span className="mr-2">Table A4.</span>Model selection (train 2021, validate 2022)</h2>
        <p className="mt-1 text-muted">Tree depth and minimum leaf size (share of population weight) were chosen by the summed pinball loss at four levels on 2022. Best eight settings; the row on white, marked “used”, is the setting the final model was trained with.</p>
        <table className="mt-2 w-full max-w-[640px] text-left tabular">
          <thead><tr className="border-b-2 border-ink"><th className="py-1 font-semibold">Depth</th><th className="text-right font-semibold">Min leaf</th><th className="text-right font-semibold">Summed loss</th><th className="text-right font-semibold">90th coverage</th></tr></thead>
          <tbody>{ev.selection.grid.map((g) => {
            const chosen = g.depth === ev.selection.chosen.depth && g.leaf === ev.selection.chosen.leaf;
            return <tr key={`${g.depth}-${g.leaf}`} className={chosen ? "border-b border-rule bg-white font-semibold" : "border-b border-rule"}><td className="py-1 pl-1">{g.depth}{chosen && <span className="ml-2 font-normal">(used)</span>}</td><td className="text-right">{(g.leaf * 100).toFixed(1)}%</td><td className="text-right">{g.score.toFixed(1)}</td><td className="pr-1 text-right">{(g.cov90 * 100).toFixed(1)}%</td></tr>;
          })}</tbody>
        </table>
      </section>
    </div>
  );
}
