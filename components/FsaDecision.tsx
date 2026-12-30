"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { MODEL, route, type Profile } from "@/lib/model";
import { FEDERAL_RATES, FICA, FSA_CARRYOVER_2026, FSA_LIMIT_2026, bestElection, fsaPlan } from "@/lib/fsa";
import backtest from "@/model/fsa-backtest.json";

const usd = (x: number) => `${Math.round(x) < 0 ? "−" : ""}$${Math.abs(Math.round(x)).toLocaleString("en-US")}`;
const pct = (p: number, d = 0) => `${(p * 100).toFixed(d)}%`;

/** Net expected saving by election: rises while a dollar's tax saving beats its chance of being lost, then falls. */
function NetChart({ curve, best, bestNet }: { curve: { e: number; net: number }[]; best: number; bestNet: number }) {
  // on a phone the chart is drawn narrower, so its labels stay readable instead of shrinking with a 560-wide drawing
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(max-width: 639px)"); const on = () => setNarrow(m.matches);
    on(); m.addEventListener("change", on); return () => m.removeEventListener("change", on);
  }, []);
  const W = narrow ? 360 : 560, H = narrow ? 218 : 216, l = narrow ? 70 : 56, r = 14, t = 30, b = 36, fs = narrow ? 14 : 12;
  const lo = Math.min(0, ...curve.map((c) => c.net)), hi = Math.max(10, ...curve.map((c) => c.net));
  const x = (e: number) => l + (e / FSA_LIMIT_2026) * (W - l - r);
  const y = (v: number) => t + ((hi - v) / (hi - lo)) * (H - t - b);
  const d = curve.map((c, i) => `${i ? "L" : "M"}${x(c.e).toFixed(1)},${y(c.net).toFixed(1)}`).join("");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full max-w-[560px]" role="img" aria-label={`Expected net saving by amount set aside. Highest, ${usd(bestNet)}, at ${usd(best)}.`}>
      <line x1={l} x2={W - r} y1={y(0)} y2={y(0)} stroke="#18241f" />
      {(narrow ? [0, 1000] : [0, 1000, 2000]).map((e) => <text key={e} x={x(e)} y={H - (narrow ? 20 : 18)} textAnchor="middle" fontSize={fs} className="fig" fill="#46534c">{usd(e)}</text>)}
      <text x={x(FSA_LIMIT_2026)} y={H - (narrow ? 20 : 18)} textAnchor="end" fontSize={fs} className="fig" fill="#46534c">limit {usd(FSA_LIMIT_2026)}</text>
      {y(0) - y(hi) > 16 && <text x={l - 6} y={y(hi) + 4} textAnchor="end" fontSize={fs} className="fig" fill="#46534c">{usd(hi)}</text>}
      <text x={l - 6} y={y(0) + 4} textAnchor="end" fontSize={fs} className="fig" fill="#46534c">$0</text>
      {lo < 0 && <text x={l - 6} y={y(lo) + 4} textAnchor="end" fontSize={fs} className="fig" fill="#a3261b">{usd(lo)}</text>}
      <path d={d} fill="none" stroke="#1d5b45" strokeWidth={2.5} />
      <line x1={x(best)} x2={x(best)} y1={y(bestNet)} y2={y(0)} stroke="#b8860b" strokeDasharray="4 3" strokeWidth={1.5} />
      <circle cx={x(best)} cy={y(bestNet)} r={5} fill="#b8860b" />
      <text x={x(best) + (best > FSA_LIMIT_2026 * 0.7 ? -8 : 8)} y={y(bestNet) - 8} textAnchor={best > FSA_LIMIT_2026 * 0.7 ? "end" : "start"} fontSize={fs + 1} fontWeight={700} fill="#18241f">best: {usd(best)}</text>
      <text x={l} y={H - (narrow ? 3 : 2)} fontSize={fs} fill="#46534c">amount set aside in the FSA</text>
    </svg>
  );
}

export function FsaDecision({ profile, target, oopMax }: { profile: Profile; target: number; oopMax?: number }) {
  const [fed, setFed] = useState(0.22);
  const [stateText, setStateText] = useState("0");
  const [carry, setCarry] = useState(0);
  const stateRate = Math.max(0, Math.min(15, Number(stateText) || 0)) / 100;
  const rate = fed + stateRate + FICA;
  const dist = useMemo(() => ({ q: (MODEL.nodes[route(profile).leafIndex] as { q: number[] }).q, levels: MODEL.levels, cap: oopMax }), [profile, oopMax]);
  const plan = useMemo(() => fsaPlan(dist, rate, carry, target), [dist, rate, carry, target]);
  const best = plan.options[1];
  // the plan's maximum caps the best amount (spending can't pass it) only when it is below where the chance reaches the tax rate
  const capped = oopMax !== undefined && best.election < FSA_LIMIT_2026 && best.election === Math.round(carry + oopMax) && bestElection({ q: dist.q, levels: dist.levels }, rate, carry) > best.election;

  if (profile.coverage !== "private")
    return (
      <div>
        <h2 className="text-xl font-bold">Where to keep it: a health FSA?</h2>
        <div className="opener mt-2 text-[15px] text-muted">Health flexible spending accounts come through an employer&apos;s benefits. With {profile.coverage === "medicare" ? "Medicare" : profile.coverage === "public" ? "Medicaid or other public coverage" : "no coverage"} most people can&apos;t use one, so this part is left out. Answer &ldquo;Private&rdquo; if you have a job-based plan with an FSA.</div>
      </div>
    );

  return (
    <div>
      <h2 className="text-xl font-bold">Where to keep it: how much to put in a health FSA</h2>
      <div className="opener mt-2">
        <p className="text-[15px] text-muted print:hidden">{profile.age < 18 ? <>A child can&apos;t have an FSA of their own, but a parent&apos;s health FSA can pay for a child&apos;s care, so this is how much of a parent&apos;s FSA to set aside for this child, at the parent&apos;s tax rate. </> : null}An employer&apos;s health FSA takes money from {profile.age < 18 ? "the parent's" : "your"} pay before tax, up to {usd(FSA_LIMIT_2026)} in 2026. Unspent money at the end of the plan year is lost, apart from up to {usd(FSA_CARRYOVER_2026)} if your plan allows a carryover. Every dollar set aside saves your tax rate; it costs you only if you end up not spending it. Cushion weighs the two with the spending of people like you.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-3 print:hidden">
          <label className="block text-[15px] font-semibold">Federal tax bracket
            <select className="field mt-1" value={fed} onChange={(e) => setFed(Number(e.target.value))}>
              {FEDERAL_RATES.map((r) => <option key={r} value={r}>{pct(r)}</option>)}
            </select>
          </label>
          <label className="block text-[15px] font-semibold">State income tax, %
            <input className="field mt-1" inputMode="decimal" type="number" min={0} max={15} step={0.1} value={stateText} onChange={(e) => setStateText(e.target.value)} />
          </label>
          <label className="block text-[15px] font-semibold">Unused money at year end
            <select className="field mt-1" value={carry} onChange={(e) => setCarry(Number(e.target.value))}>
              <option value={0}>Lost (no carryover)</option>
              <option value={FSA_CARRYOVER_2026}>Up to {usd(FSA_CARRYOVER_2026)} carries over</option>
            </select>
          </label>
        </div>

        <p className="mt-5 text-lg font-bold print:mt-1">
          Set aside about <span className="fig bg-mark px-1">{usd(best.election)}</span>. On average that saves <span className="fig">{usd(best.taxSaved)}</span> in tax and loses <span className="fig">{usd(best.expectedLost)}</span> unspent, <span className="fig">{usd(best.net)}</span> ahead.
        </p>
        <p className="hidden text-sm print:block">At {pct(fed)} federal and {+(stateRate * 100).toFixed(1)}% state tax plus 7.65% Social Security and Medicare, {carry ? `with a ${usd(carry)} carryover` : "with no carryover"}; unspent money above any carryover is lost. Check your plan&apos;s rules.</p>
        <p className="mt-1 text-[15px] print:hidden">
          Why there: each extra dollar saves <span className="fig">{(rate * 100).toFixed(2)}</span> cents ({pct(fed)} federal + {+(stateRate * 100).toFixed(1)}% state + 7.65% Social Security and Medicare) and is lost only if your year&apos;s spending ends below {carry ? `the amount minus the ${usd(carry)} carryover` : "the amount"}. {capped
            ? <> Your plan&apos;s out-of-pocket maximum of <span className="fig">{usd(oopMax as number)}</span> stops your spending there, before that chance reaches {pct(rate, 1)}, so past <span className="fig">{usd(best.election)}</span> a dollar could not be spent{carry ? " beyond the carryover" : ""}.</>
            : <> For people like you that chance reaches {pct(rate, 1)} at <span className="fig">{usd(best.election)}</span>{best.election >= FSA_LIMIT_2026 ? ", above the legal limit, so the limit is the best amount" : ""}; past it, a dollar is more likely lost than worth its tax saving.</>}
        </p>

        <ul className="mt-4 border-t-2 border-ink text-[15px] sm:hidden print:hidden">
          {plan.options.map((o) => (
            <li key={o.label} className={`border-b border-rule px-1 py-2 ${o.label === "The best amount" ? "bg-ledger-soft" : ""}`}>
              <p className="font-semibold">{o.label}: <span className="fig">{usd(o.election)}</span></p>
              <p className="fig">{usd(o.taxSaved)} saved − {usd(o.expectedLost)} lost = <strong className={o.net < 0 ? "text-short" : ""}>{usd(o.net)}</strong></p>
              <p className="text-muted">Chance of losing some: <span className="fig">{pct(o.pLose)}</span></p>
            </li>
          ))}
        </ul>
        <div className="mt-4 hidden sm:block print:hidden">
          <table className="w-full text-left text-[15px]">
            <caption className="sr-only">Three amounts to set aside, side by side</caption>
            <thead><tr className="border-b-2 border-ink"><th className="py-2 font-semibold">Set aside</th><th className="py-2 text-right font-semibold">Tax saved</th><th className="py-2 text-right font-semibold">Expected lost</th><th className="py-2 text-right font-semibold">Net, on average</th><th className="py-2 text-right font-semibold">Chance of losing some</th></tr></thead>
            <tbody>
              {plan.options.map((o) => (
                <tr key={o.label} className={`border-b border-rule ${o.label === "The best amount" ? "bg-ledger-soft" : ""}`}>
                  <th scope="row" className="py-2 pr-2 font-normal">{o.label}: <span className="fig font-semibold">{usd(o.election)}</span></th>
                  <td className="fig py-2 text-right">{usd(o.taxSaved)}</td>
                  <td className="fig py-2 text-right">{o.expectedLost > 0.5 ? usd(-o.expectedLost) : "$0"}</td>
                  <td className={`fig py-2 text-right font-semibold ${o.net < 0 ? "text-short" : ""}`}>{usd(o.net)}</td>
                  <td className="fig py-2 text-right">{pct(o.pLose)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-sm text-muted print:hidden">Tax saved = amount × {(rate * 100).toFixed(2)}%. Expected lost = the average, over people like you, of the amount minus the carryover minus what they spent, when that is above zero.{target > FSA_LIMIT_2026 ? ` The savings target is above the ${usd(FSA_LIMIT_2026)} limit, so that row uses the limit.` : ""}</p>
        <p className="mt-3 text-[15px] print:hidden">Tested on 2023, a year the model never saw: for adults with private plans at the 22% bracket, this way of choosing averaged ${backtest.rates["22% bracket + FICA"].results["Cushion's amount"].meanNet.toFixed(2)} ahead a person, against ${backtest.rates["22% bracket + FICA"].results["One amount for everyone"].meanNet.toFixed(2)} for one amount for everyone; putting the whole 9-in-10 cushion in lost money for {(backtest.rates["22% bracket + FICA"].results["Whole 9-in-10 cushion"].shareLosing * 100).toFixed(0)}% of them. <Link className="underline" href="/evaluation">The test</Link>.</p>
        <div className="no-print mt-4"><NetChart curve={plan.curve} best={best.election} bestNet={best.net} /></div>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted print:hidden">
          <li>Check your plan: some give a grace period of up to 2½ months instead of a carryover, some neither. An FSA can&apos;t sit beside a regular HSA.</li>
          <li>The spending here is what people paid themselves in 2022 and 2023. Some costs an FSA can pay for may not be in it. Social Security tax stops above its yearly wage cap.</li>
          <li>Keep the rest of the cushion where you can reach it: an FSA only pays for care, and only for this plan year.</li>
        </ul>
        <p className="mt-2 text-sm text-muted print:hidden">Sources: IRS Rev. Proc. 2025-32, section 3.15 (2026 limit {usd(FSA_LIMIT_2026)}, carryover {usd(FSA_CARRYOVER_2026)}); IRS Publication 969 (use-it-or-lose-it, no income or employment tax); IRS Topic 751 (6.2% and 1.45%).</p>
      </div>
    </div>
  );
}
