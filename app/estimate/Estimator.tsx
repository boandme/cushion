"use client";
import type { ReactNode } from "react";
import { savingsGap, savingsTarget } from "@/lib/model";
import { dollars, wholeDollars } from "@/lib/format";
import { tightCommas } from "@/components/tightCommas";
import { apiFetch } from "@/lib/api-client";
import { useEffect, useRef, useState } from "react";
import { answersToQuery, queryToAnswers } from "@/lib/link";
import { ExceedChart } from "@/components/ExceedChart";
import { FsaDecision } from "@/components/FsaDecision";
import { Hundred } from "@/components/Hundred";
import { coveredOf, hundred } from "@/lib/hundred";
import { billGrowth, testedGroups, testedOverall } from "@/lib/tested";
import type { Profile as ModelProfile } from "@/lib/model";

type Coverage = "private" | "medicare" | "public" | "uninsured";
type Profile = { age: number; female: boolean; region: number; income: number; coverage: Coverage; health: number; mental: number; conditions: string[] };
type Est = {
  p90ci: [number, number]; n: number; share: number; rules: string[]; pzero: number; mean: number; cushions: { p50: number; p75: number; p90: number; p95: number };
  curve: { x: number; exceed: number; everyone: number }[]; population: { p50: number; p90: number; mean: number; pzero: number };
  savings: { amount: number; pExceed: number } | null; oopMax: { amount: number; pAbove: number } | null;
  moves?: { change: string; p90: number; diff: number; n: number }[];
  drift?: { level: number; p90: number; covered: number | null };
};
type House = { members: number; mean: number; cushions: { p50: number; p75: number; p90: number; p95: number }; pExceed: number | null; perMember: { p90: number }[] };

const CONDITIONS: [string, string][] = [["HIBPDX", "High blood pressure"], ["CHOLDX", "High cholesterol"], ["DIABDX_M18", "Diabetes"], ["ARTHDX", "Arthritis"], ["ASTHDX", "Asthma"], ["CHDDX", "Coronary heart disease"], ["CANCERDX", "Cancer (ever)"], ["STRKDX", "Stroke (ever)"], ["EMPHDX", "Emphysema"]];
const HEALTH = ["Excellent", "Very good", "Good", "Fair", "Poor"];
const DEFAULT: Profile = { age: 52, female: true, region: 3, income: 4, coverage: "private", health: 3, mental: 2, conditions: ["HIBPDX", "CHOLDX"] };
const usd = (x: number) => `$${Math.round(x).toLocaleString("en-US")}`;
const pct = (p: number) => `${Math.round(p * 100)}%`;
const COV_LABEL: Record<Coverage, string> = { private: "Private plan", medicare: "Medicare", public: "Medicaid or other public", uninsured: "Uninsured all year" };
const INCOME_LABEL = ["", "Below the poverty line", "100 to 125% of the poverty line", "125 to 200% of the poverty line", "200 to 400% of the poverty line", "400% of the poverty line or more"];
const REGION_LABEL = ["", "Northeast", "Midwest", "South", "West"];

/** "woman" or "man", and "girl" or "boy" under 18, so a household of a parent and a child reads right. */
/**
 * A select that reads as the chosen word: the word itself is drawn (and wraps on a narrow phone, never cut off), and the real
 * select lies over it, invisible, so a tap or a key opens the system list. Focus shows on the word.
 */
function Pick({ id, label, value, options, onChange, after = "" }: { id: string; label: string; value: string | number; options: [string | number, string][]; onChange: (v: string) => void; after?: string }) {
  const shown = options.find(([v]) => String(v) === String(value))?.[1] ?? "";
  return (
    <span className="pick relative inline-block max-w-full align-baseline">
      <span aria-hidden="true" className="pick-word">{shown}</span>{after /* punctuation stays with its word when the word wraps */}
      <label className="sr-only" htmlFor={id}>{label}</label>
      <select id={id} className="pick-select" value={value} onChange={(e) => onChange(e.target.value)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
    </span>
  );
}

/** A text input exactly as wide as what is typed in it: an invisible copy of the text sets the width. */
function Fit({ text, children }: { text: string; children: ReactNode }) {
  return (
    <span className="inline-grid align-baseline">
      <span aria-hidden="true" className="invisible col-start-1 row-start-1 whitespace-pre px-[0.05em] tabular-nums">{text || "0"}</span>
      {children}
    </span>
  );
}

const person = (age: number, female: boolean) => (age < 18 ? (female ? "girl" : "boy") : female ? "woman" : "man");


/** One amount as a bar to scale against the 19-in-20 amount: white up to the savings (covered), red beyond (owed). */
function Spend({ v, top, saved }: { v: number; top: number; saved: number }) {
  const w = top > 0 ? Math.min(1, v / top) : 0;
  const cov = v > 0 ? Math.min(1, saved / v) : 1;
  return (
    <span className="spend" aria-hidden="true">
      <span className="spend-bar" style={{ width: `${(w * 100).toFixed(2)}%` }}>
        {saved <= 0 ? <span className="spend-ink" /> : cov >= 1 ? <span className="spend-cov" /> : <><span className="spend-cov" style={{ width: `${(cov * 100).toFixed(2)}%` }} /><span className="spend-owed" /></>}
      </span>
    </span>
  );
}

/** How the 9-in-10 amount did on 2023, the year held back from training, for the visitor's own groups. */
function Tested({ p }: { p: ModelProfile }) {
  const groups = testedGroups(p);
  const all = testedOverall();
  const first = groups[0];
  const share = (x: number) => `${(x * 100).toFixed(1)}%`;
  return (
    <div className="tested mt-6 max-w-3xl border-t-[3px] border-ink pt-3">
      <p className="text-[17px] font-semibold">Checked on a year it had not seen</p>
      {first && (
        <div className="tested-row mt-2" aria-hidden="true">
          {Array.from({ length: 100 }, (_, i) => <span key={i} className={i < Math.round(first.covered * 100) ? "t-cov" : "t-owed"} />)}
          <span className="t-aim" style={{ left: "90%" }} />
        </div>
      )}
      <p className="mt-2 text-[16px]">
        Trained on 2021 and 2022, the 9-in-10 amount was tested on what people really paid in 2023. It covered{" "}
        {groups.map((g, i) => <span key={g.group}>{i > 0 ? (i === groups.length - 1 ? " and " : ", ") : ""}<strong className="tabular">{share(g.covered)}</strong> of {g.group} ({g.n.toLocaleString("en-US")} people)</span>)}
        , and <strong className="tabular">{share(all)}</strong> of everyone, a little under 9 in 10. People paid more in 2023 than in the training years: the average bill rose {share(billGrowth())} from 2022.
        {first && <> The squares above are 100 {first.group}: {Math.round(first.covered * 100)} white, covered; the black tick marks the 90 it aims for.</>}
      </p>
    </div>
  );
}

function MoveBar({ v, you, top, saved }: { v: number; you: number; top: number; saved: number }) {
  return (
    <span className="mbar" aria-hidden="true">
      <Spend v={v} top={top} saved={saved} />
      <span className="mbar-you" style={{ left: `${(Math.min(1, top > 0 ? you / top : 0) * 100).toFixed(2)}%` }} />
    </span>
  );
}

export default function Estimator() {
  const [p, setP] = useState<Profile>(DEFAULT);
  const [savings, setSavings] = useState("1000");
  const [oopMax, setOopMax] = useState("");
  const [familyMax, setFamilyMax] = useState("");
  const [est, setEst] = useState<Est | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [members, setMembers] = useState<(Profile & { label: string })[]>([]);
  const [house, setHouse] = useState<House | null>(null);
  const [houseSv, setHouseSv] = useState(""); // the savings the household figures were run with, so the line and its chance agree
  const [months, setMonths] = useState(12);
  const [shown, setShown] = useState<null | "mine">(null); // null until the person runs their own answers
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP((x) => ({ ...x, [k]: v }));
  // The age box keeps its own text, so clearing it to retype doesn't show "0" (and then "045") or estimate for a newborn.
  const [ageText, setAgeText] = useState(String(p.age));
  // a typed minus age ("-3") is kept in the box but counted, labelled and printed as 0, so nothing reads as a 3-year-old
  useEffect(() => { setAgeText((t) => (t.trim() !== "" && Math.max(0, Math.floor(Number(t))) === p.age ? t : String(p.age))); }, [p.age]);
  const ageMissing = ageText.trim() === "";

  const [linkNote, setLinkNote] = useState("");
  const [shownFor, setShownFor] = useState<{ p: Profile; sv: string; mx: string } | null>(null); // the answers behind the result on screen
  const run = async (prof = p, sv = savings, mx = oopMax) => {
    setErr(null);
    try {
      const r = await apiFetch("/api/estimate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ profile: prof, savings: sv, oopMax: mx }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setEst(j); setShownFor({ p: prof, sv, mx }); setLinkNote("");
    } catch (e) { setErr((e as Error).message || "Couldn't reach the model."); }
  };
  useEffect(() => {
    // a link made with "Copy a link to these answers" opens with those answers
    const a = queryToAnswers(window.location.search);
    if (a) {
      setP(a.profile as Profile); setSavings(a.savings); setOopMax(a.oopMax); setShown("mine");
      void run(a.profile as Profile, a.savings, a.oopMax);
    } else void run(DEFAULT);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const copyLink = async () => {
    const f = shownFor ?? { p, sv: savings, mx: oopMax };
    const url = `${window.location.origin}${window.location.pathname}?${answersToQuery(f.p as Parameters<typeof answersToQuery>[0], f.sv, f.mx)}`;
    try { await navigator.clipboard.writeText(url); setLinkNote(`Link copied. It holds these answers${members.length ? " for one person; the household is not in the link" : ""}. Share it only with people you'd show them to.`); }
    catch { setLinkNote(url); }
  };

  // the page answers as the sentence changes: no submit step
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (ageMissing) return;
    const t = setTimeout(() => { setShown("mine"); void run(); if (members.length) void runHouse(); }, 180);
    return () => clearTimeout(t);
  }, [p, savings, oopMax]); // eslint-disable-line react-hooks/exhaustive-deps

  const runHouse = async (list = members) => {
    if (!list.length) { setHouse(null); return; }
    const r = await apiFetch("/api/household", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ members: list, savings }) });
    const j = await r.json();
    if (r.ok) { setHouse(j); setHouseSv(savings); } else setErr(j.error);
  };
  const addMember = () => {
    const label = `${p.age}-year-old ${person(p.age, p.female)}, ${{ public: "Medicaid/public", private: "private plan", medicare: "Medicare", uninsured: "uninsured" }[p.coverage]}${p.conditions.length ? `, ${p.conditions.length} condition${p.conditions.length > 1 ? "s" : ""}` : ""}`;
    const list = [...members, { ...p, label }].slice(0, 8);
    setMembers(list); void runHouse(list);
  };
  const addRef = useRef<HTMLButtonElement>(null);
  const removeMember = (i: number) => {
    const list = members.filter((_, j) => j !== i);
    setMembers(list); void runHouse(list);
    addRef.current?.focus();
  };


  const target = est ? savingsTarget(est.cushions.p90, est.oopMax?.amount) : null;
  const have = est?.savings?.amount ?? 0;
  const gap = target ? savingsGap(have, target.amount, months) : null;
  const condNames = CONDITIONS.filter(([c]) => p.conditions.includes(c)).map(([, n]) => n);

  const bills = shownFor ? hundred(shownFor.p as ModelProfile) : null;
  // the line and its sentence follow the savings as typed or dragged, at once (the rest follows the estimate)
  const liveSv = Number(wholeDollars(savings)) || 0;
  const covered = est && shownFor ? coveredOf(shownFor.p as ModelProfile, liveSv) : null;
  const [openConds, setOpenConds] = useState(false);
  // the amount reads with a comma ("1,000") except while it is being typed
  const [svFocus, setSvFocus] = useState(false);
  const svShown = svFocus || !/^\d+$/.test(savings) ? savings : Number(savings).toLocaleString("en-US");
  const condText = condNames.length === 0 ? "none of the nine common conditions" : condNames.length === 1 ? condNames[0].toLowerCase() : `${condNames.slice(0, -1).join(", ").toLowerCase()} and ${condNames[condNames.length - 1].toLowerCase()}`;
  const HEALTH_W = ["excellent", "very good", "good", "fair", "poor"];
  const INCOME_W = ["", "below the poverty line", "at 100–125% of the poverty line", "at 125–200% of the poverty line", "at 200–400% of the poverty line", "over 400% of the poverty line"];
  const COVER_W: Record<Coverage, string> = { private: "private cover", medicare: "Medicare", public: "Medicaid or public cover", uninsured: "no cover all year" };

  return (
    <div>
      <section id="you" aria-labelledby="you-h" className="no-print px-4 pb-10 pt-8 sm:px-8 lg:pt-14">
        <h1 id="you-h" className="max-w-4xl text-[22px] font-bold leading-snug sm:text-[26px]">How much should you keep aside for next year&apos;s medical bills? Finish the sentence. Every underlined word can be changed.</h1>
        <form noValidate aria-label="Your answers" onSubmit={(e) => e.preventDefault()} className="sentence mt-6 max-w-[30ch]">
          I am{" "}
          <label className="sr-only" htmlFor="w-age">Age</label>
          <Fit text={ageText}><input id="w-age" className="word col-start-1 row-start-1 w-0 min-w-full" type="number" min={0} max={85} value={ageText} aria-describedby={ageMissing || p.age > 85 || Number(ageText) < 0 ? "age-note" : undefined} onChange={(e) => { const t = e.target.value; setAgeText(t); if (t.trim() !== "" && Number.isFinite(Number(t))) set("age", Math.max(0, Math.floor(Number(t)))); }} /></Fit>,
          a{" "}
          <Pick id="w-sex" label="Sex" value={p.female ? "f" : "m"} options={[["f", p.age < 18 ? "girl" : "woman"], ["m", p.age < 18 ? "boy" : "man"]]} onChange={(v) => set("female", v === "f")} />{" "}
          in the{" "}
          <Pick id="w-region" label="Region" value={p.region} options={REGION_LABEL.slice(1).map((r, i) => [i + 1, r])} onChange={(v) => set("region", Number(v))} after="," /> with{" "}
          <Pick id="w-cov" label="Health coverage" value={p.coverage} options={(Object.keys(COVER_W) as Coverage[]).map((c) => [c, COVER_W[c]])} onChange={(v) => set("coverage", v as Coverage)} />{" "}
          and a household income{" "}
          <Pick id="w-inc" label="Household income" value={p.income} options={INCOME_W.slice(1).map((l, i) => [i + 1, l])} onChange={(v) => set("income", Number(v))} after="." />
          {" "}My health is{" "}
          <Pick id="w-h" label="Overall health" value={p.health} options={HEALTH_W.map((h, i) => [i + 1, h])} onChange={(v) => set("health", Number(v))} after="," /> my mental health{" "}
          <Pick id="w-m" label="Mental health" value={p.mental} options={HEALTH_W.map((h, i) => [i + 1, h])} onChange={(v) => set("mental", Number(v))} after="," /> and a doctor has named{" "}
          <span role="button" tabIndex={0} className="word-inline" aria-expanded={openConds} aria-controls="w-conds" aria-label={`Conditions a doctor has named: ${condText}. Change`} onClick={() => setOpenConds((o) => !o)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpenConds((o) => !o); } }}>{condText}</span>.
          {" "}I have $
          <label className="sr-only" htmlFor="w-sv">Saved now, in dollars</label>
          <Fit text={svShown}><input id="w-sv" className="word col-start-1 row-start-1 w-0 min-w-full" inputMode="numeric" value={svShown} onFocus={() => setSvFocus(true)} onBlur={() => setSvFocus(false)} onChange={(e) => setSavings(dollars(e.target.value))} /></Fit> saved.
        </form>
        {openConds && (
          <fieldset id="w-conds" className="mt-6 max-w-3xl border-t-[3px] border-ink pt-3">
            <legend className="sr-only">Ever told by a doctor you have</legend>
            <p className="text-[17px] font-semibold">Ever told by a doctor you have:</p>
            <div className="mt-2 grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
              {CONDITIONS.map(([c, name]) => (
                <label key={c} className="flex min-h-11 items-center gap-3 text-[18px]"><input type="checkbox" className="h-6 w-6 accent-[#111]" checked={p.conditions.includes(c)} onChange={(e) => set("conditions", e.target.checked ? [...p.conditions, c] : p.conditions.filter((x) => x !== c))} />{name}</label>
              ))}
            </div>
            <button type="button" className="btn btn-plain mt-3" onClick={() => setOpenConds(false)}>Done</button>
          </fieldset>
        )}
        <div className="mt-4 max-w-3xl space-y-1 text-[16px] text-muted">
          {ageMissing && <p id="age-note">Enter an age.</p>}
          {!ageMissing && p.age > 85 && <p id="age-note">Age counted as 85: the survey records every age above 85 as 85.</p>}
          {!ageMissing && /[.,]\d*[1-9]/.test(ageText) && Number(ageText) >= 0 && p.age <= 85 && <p>Age counted as {p.age}, in whole years.</p>}
          {!ageMissing && Number(ageText) < 0 && <p id="age-note">Age counted as 0.</p>}
          <p>{shown === null ? "It starts as an example: a 52-year-old woman in the South. " : ""}Nothing you enter is stored.</p>
        </div>
        {err && <p className="mt-3 bg-white px-3 py-2 font-semibold text-owed-ink" role="alert">{err}</p>}
      </section>

      {est && target && gap && bills && covered !== null && (
        <section id="hundred" aria-labelledby="hundred-h" className="no-print px-4 pb-10 sm:px-8">
          <h2 id="hundred-h" className="max-w-5xl text-[34px] sm:text-[52px]" aria-live="polite">
            Your {usd(liveSv)} covers a full year for <span className="tabular">{covered}</span> of 100 people like you.
          </h2>
          <p className="mt-3 max-w-3xl text-[19px]">Each bar is one of 100 people who answered like you, from the smallest yearly bill to the largest: white is what the savings pay, red what they would still have owed. Drag the black line up or down, tap where it should stand, or focus it and use the arrow keys. It stops at the amount that covered 9 in 10.</p>
          <div className="mt-6"><Hundred bills={bills} savings={liveSv} p90={est.cushions.p90} covered={covered} onChange={(v) => setSavings(String(v))} /></div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn-plain" onClick={() => setSavings(String(est.cushions.p90))}>Set the line at 9 in 10: {usd(est.cushions.p90)}</button>
            <span className="text-[16px] text-muted">{100 - covered} of 100 would have needed more than {usd(liveSv)}. Half paid less than {usd(est.cushions.p50)}; the largest bill here is {usd(bills[99])}.</span>
          </div>
          {shownFor && <Tested p={shownFor.p as ModelProfile} />}
        </section>
      )}

      <div className="no-print max-w-3xl space-y-2 px-4 pb-10 text-[16px] sm:px-8">
        <p className="flex flex-wrap items-center gap-x-2"><label htmlFor="w-max" className="font-semibold">Your plan&apos;s yearly out-of-pocket maximum, if you know it: $</label><input id="w-max" className="field !mt-0 !w-36 fig" inputMode="numeric" placeholder="optional" value={oopMax} onChange={(e) => setOopMax(dollars(e.target.value))} /></p>
        <p className="text-muted">Household income is measured against the poverty line: for one person the 2026 HHS guideline is $15,960 a year (48 states and DC), so 400% is about $63,840. It rises with household size.</p>
      </div>

      <div className="px-4 pb-16 sm:px-8">
        <section id="result" aria-label="Your plan" className="min-w-0 scroll-mt-4 space-y-12">
          {est && target && gap && (
            <>
              <div className="print-only">
                <p className="text-2xl font-bold">Cushion estimate <span className="text-base font-normal">printed {new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</span></p>
                <p>For: {p.age}-year-old {person(p.age, p.female)}, {REGION_LABEL[p.region]}, {COV_LABEL[p.coverage]}, {INCOME_LABEL[p.income]}, health {HEALTH[p.health - 1].toLowerCase()}, mental health {HEALTH[p.mental - 1].toLowerCase()}{condNames.length ? `, ${condNames.join(", ").toLowerCase()}` : ", none of the listed conditions"}. Saved: {usd(have)}.{est.oopMax ? ` Plan out-of-pocket maximum: ${usd(est.oopMax.amount)}.` : ""}</p>
                {covered !== null && <p className="mt-1">{usd(liveSv)} saved covers a full year for {covered} of 100 people like you.</p>}
                <p className="mt-1">Source: Medical Expenditure Panel Survey 2022 and 2023, out-of-pocket costs for care and prescriptions, not premiums. Educational estimate, not advice.</p>
              </div>

              <div id="plan" className="scroll-mt-4">
                <p className="max-w-4xl text-[28px] font-extrabold leading-tight sm:text-[38px]">
                  {target.basis === "p90"
                    ? <>Save toward <span className="fig bg-white px-1">{tightCommas(usd(target.amount))}</span>. That covered a year of out-of-pocket health costs for 9 in 10 people like you.</>
                    : <>Save toward <span className="fig bg-white px-1">{tightCommas(usd(target.amount))}</span>, your plan&apos;s out-of-pocket maximum. It is lower than the {usd(est.cushions.p90)} that covered 9 in 10 people like you, and it caps covered, in-network care for the plan year.</>}
                </p>
                {p.coverage === "uninsured" && <p className="mt-3 max-w-3xl bg-white px-3 py-2 text-[16px]">People uninsured all year used little care in the survey, so what they paid is low. That doesn&apos;t make going without coverage cheap: with no plan, nothing caps the bill when something serious happens.</p>}
                <div className="mt-6 max-w-3xl border-t-[3px] border-ink pt-4">
                  <h2 className="text-[24px]">Your savings target</h2>
                  <div className="opener mt-3">
                    <div className="lrow"><span>Target</span><span className="lead" /><span className="fig font-semibold">{usd(target.amount)}</span></div>
                    <div className="lrow"><span>Saved now</span><span className="lead" /><span className="fig">{usd(have)}</span></div>
                    <div className="lrow font-semibold"><span>Still to save</span><span className="lead" /><span className={`fig ${gap.covered ? "text-okay" : "text-short"}`}>{usd(gap.gap)}</span></div>
                  </div>
                  {gap.covered ? (
                    <p className="mt-4 bg-okay-soft px-3 py-2 text-okay">Your savings already reach the target. {est.savings && <>About {pct(est.savings.pExceed)} of people like you spent more than {usd(have)} in a year.</>}</p>
                  ) : (
                    <>
                      <fieldset className="no-print mt-4">
                        <legend className="font-semibold">Spread the gap over</legend>
                        <div className="mt-2 flex max-w-sm">
                          {[6, 12, 24].map((m) => (
                            <label key={m} className="choice -ml-px flex-1 justify-center first:ml-0"><input type="radio" name="months" className="sr-only" checked={months === m} onChange={() => setMonths(m)} />{m} months</label>
                          ))}
                        </div>
                      </fieldset>
                      <p className="mt-4 text-lg">About <strong className="fig">{usd(gap.monthly)}</strong> a month for {months} months closes the gap. {est.savings && <>Today, about <strong>{pct(est.savings.pExceed)}</strong> of people like you would have needed more than the {usd(have)} you have.</>}</p>
                    </>
                  )}
                  <p className="mt-3 text-[15px] text-muted">Plain arithmetic: no interest or investment returns assumed.</p>
                  <div className="no-print mt-4 flex flex-wrap gap-3">
                    <button type="button" className="btn btn-plain" onClick={() => window.print()}>Print this estimate</button>
                    <button type="button" className="btn btn-plain" onClick={copyLink}>Copy a link to these answers</button>
                  </div>
                  {linkNote && <p role="status" className="no-print mt-2 break-all text-[15px] text-muted">{linkNote}</p>}
                </div>
              </div>

              {shownFor && target && <div id="fsa" className="scroll-mt-4"><FsaDecision profile={shownFor.p as ModelProfile} target={target.amount} oopMax={est?.oopMax?.amount} /></div>}

              <div id="spread" className="scroll-mt-4">
                <h2 className="text-[28px]">What people like you paid in a year</h2>
                <div className="opener mt-3">
                  {([["Half paid less than", est.cushions.p50], ["3 in 4 paid less than", est.cushions.p75], ["9 in 10 paid less than", est.cushions.p90], ["19 in 20 paid less than", est.cushions.p95]] as const).map(([l, v]) => (
                    <div key={l} className={`lrow lbar ${l.startsWith("9 in 10") ? "marked font-semibold" : ""}`}><span>{l}</span><Spend v={v} top={est.cushions.p95} saved={est.savings?.amount ?? 0} /><span className="fig">{usd(v)}</span></div>
                  ))}
                  <div className="lrow lbar text-muted"><span>Average</span><Spend v={est.mean} top={est.cushions.p95} saved={est.savings?.amount ?? 0} /><span className="fig">{usd(est.mean)}</span></div>
                  <div className="lrow text-muted"><span>Paid nothing</span><span className="lead" /><span className="fig">{pct(est.pzero)}</span></div>
                </div>
                <p className="mt-2 text-[15px] text-muted">Bars are drawn to scale{est.savings && est.savings.amount > 0 ? <>: the white part is what your <span className="fig">{usd(est.savings.amount)}</span> covers, the red part is what would still be owed</> : ", in black, since nothing is saved yet"}.</p>
                <p className="mt-3 text-[15px] text-muted">How sure: with {est.n.toLocaleString()} people in this group, the 9-in-10 amount could plausibly be anywhere from <span className="fig">{usd(est.p90ci[0])}</span> to <span className="fig">{usd(est.p90ci[1])}</span> (95% bootstrap interval). Everyone in the survey: 9 in 10 under {usd(est.population.p90)}, average {usd(est.population.mean)}.</p>
                {est.drift && est.drift.p90 > est.cushions.p90 && <p className="mt-2 text-[15px] text-muted">Prices and use drift: in the test year, 9-in-10 cushions built on earlier years covered {est.drift.covered !== null ? `${(est.drift.covered * 100).toFixed(1)}%` : "fewer than 90%"} of people. Set at {(est.drift.level * 100).toFixed(1)}% instead of 90%, the level that did cover 9 in 10 then, this cushion would be <span className="fig">{usd(est.drift.p90)}</span>.</p>}
                {est.oopMax && (
                  <p className="mt-2 text-[15px] text-muted">Your plan&apos;s out-of-pocket maximum of {usd(est.oopMax.amount)} limits what you pay for covered, in-network care. {pct(est.oopMax.pAbove)} of people like you spent more than that amount in the survey, which can happen with out-of-network or uncovered care, or more than one plan year. Premiums are extra.</p>
                )}
              </div>

              <div>
                <h2 className="text-[28px]">Chance of spending more than each amount</h2>
                <div className="opener mt-3">
                  <div className="no-print"><ExceedChart curve={est.curve} marks={[{ x: est.cushions.p90, label: `9 in 10: ${usd(est.cushions.p90)}`, color: "#111111" }, ...(est.savings ? [{ x: est.savings.amount, label: `Saved: ${usd(est.savings.amount)}`, color: "#a3150f" }] : [])]} /></div>
                  <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Chance table">
                    <table className="mt-3 w-full text-left text-[14px] sm:text-[15px]">
                      <caption className="sr-only">Chance of spending more than each amount</caption>
                      <thead><tr className="border-b-2 border-ink"><th className="py-2 font-semibold">More than</th>{[250, 1000, 2000, 5000, 10000].map((x) => <th key={x} className="fig py-2 pl-2 text-right font-semibold">{x >= 1000 ? `$${x / 1000}k` : usd(x)}</th>)}</tr></thead>
                      <tbody>
                        <tr className="border-b border-rule"><td className="py-2 font-semibold text-ledger">People like you</td>{[250, 1000, 2000, 5000, 10000].map((x) => <td key={x} className="fig text-right">{pct(est.curve.find((c) => c.x === x)!.exceed)}</td>)}</tr>
                        <tr className="border-b border-rule"><td className="py-2">Everyone</td>{[250, 1000, 2000, 5000, 10000].map((x) => <td key={x} className="fig text-right">{pct(est.curve.find((c) => c.x === x)!.everyone)}</td>)}</tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div id="group" className="no-print scroll-mt-4">
                <h2 className="text-[28px]">Who &ldquo;people like you&rdquo; are</h2>
                <div className="opener mt-3">
                  <p>The model placed you in a group of <span className="fig">{est.n.toLocaleString()}</span> survey respondents, about {(est.share * 100).toFixed(1)}% of the US population. These answers decided the group:</p>
                  <ul className="mt-2 list-disc pl-6">{est.rules.map((r) => <li key={r}>{r}</li>)}</ul>
                  <p className="mt-3 text-[15px] text-muted">Answers that are not in this list didn&apos;t change your group. Costs are what respondents paid themselves in 2022 and 2023 (deductibles, copays, uncovered care, prescriptions), not premiums.</p>
                </div>
                {est.moves && est.moves.length > 0 && (() => { const movesTop = Math.max(est.cushions.p90, ...est.moves.map((m) => m.p90)); return (
                  <div className="mt-6">
                    <h3 className="text-[22px]">Which answers move your 9-in-10 amount</h3>
                    <p className="mt-1 text-[15px] text-muted">If one answer were different, you would land in another group. These are what those groups paid, not a forecast of what a change would do for you.</p>
                    <table className="mt-3 w-full text-[15px]">
                      <caption className="sr-only">The 9-in-10 cushion for the group you would be in if one answer were different</caption>
                      <thead><tr className="border-b-2 border-ink text-left"><th scope="col" className="py-2 font-semibold">If you answered</th><th scope="col" className="py-2 pl-2 text-right font-semibold">9 in 10</th><th scope="col" className="py-2 pl-2 text-right font-semibold">Change</th></tr></thead>
                      <tbody>
                        <tr className="border-b border-line"><th scope="row" className="py-2 text-left font-normal">as you did<MoveBar v={est.cushions.p90} you={est.cushions.p90} top={movesTop} saved={est.savings?.amount ?? 0} /></th><td className="fig py-2 pl-2 text-right font-semibold">{usd(est.cushions.p90)}</td><td className="fig py-2 pl-2 text-right text-muted">&nbsp;</td></tr>
                        {est.moves.map((m) => (
                          <tr key={m.change} className="border-b border-line">
                            <th scope="row" className="py-2 text-left font-normal">{m.change}<MoveBar v={m.p90} you={est.cushions.p90} top={movesTop} saved={est.savings?.amount ?? 0} /></th>
                            <td className="fig py-2 pl-2 text-right">{usd(m.p90)}</td>
                            <td className="fig py-2 pl-2 text-right">{m.diff > 0 ? "+" : "−"}{usd(Math.abs(m.diff))}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <p className="mt-2 text-[15px] text-muted">Bars show each group&apos;s 9-in-10 amount to one scale; the black tick marks yours{est.savings && est.savings.amount > 0 ? <>, white is what your <span className="fig">{usd(est.savings.amount)}</span> covers and red what would still be owed</> : ""}. When two rows show the same amount, both answers lead to the same group. A small group&apos;s amount is less certain.</p>
                  </div>
                ); })()}
              </div>

              <div id="household" className={`scroll-mt-4 ${house && members.length > 1 ? "" : "no-print"}`}>
                <h2 className="text-[28px]">Household</h2>
                <div className="opener mt-3">
                  <p className="no-print">Add this person, change the answers for the next person, and add again. Cushion adds up 20,000 simulated years.</p>
                  <div className="mt-3 flex flex-wrap gap-3">
                    <button ref={addRef} type="button" className="btn btn-plain" onClick={addMember} disabled={members.length >= 8}>Add this person to the household</button>
                    {members.length > 0 && <button type="button" className="btn btn-plain" onClick={() => { setMembers([]); setHouse(null); }}>Clear household</button>}
                  </div>
                  {members.length >= 8 && <p className="mt-2 text-[15px] text-muted">A household here holds up to 8 people. Remove someone to add another.</p>}
                  {members.length > 0 && (
                    <>
                      <div className="mt-4">{members.map((m, i) => <div key={i} className="lrow"><span><span className="text-muted">{i + 1}.</span> {m.label}</span><span className="lead" /><span className="fig">{house ? usd(house.perMember[i]?.p90 ?? 0) : "…"}</span><button type="button" className="no-print ml-1 text-[14px] underline" aria-label={`Remove person ${i + 1}, ${m.label}`} onClick={() => removeMember(i)}>Remove</button></div>)}</div>
                      {members.length === 1 && <p className="mt-3 text-[15px] text-muted">Now change the answers above for the next person and add them to see the household total. Every answer carries over from this person, so a child added next would still have their conditions until you untick them.</p>}
                      {house && members.length > 1 && <p className="mt-3 text-lg">Together: a cushion of <strong className="fig">{usd(house.cushions.p90)}</strong> covers 9 in 10 simulated years (half under {usd(house.cushions.p50)}).{house.pExceed !== null && <> With {usd(Number(wholeDollars(houseSv)) || 0)} saved, about <strong>{pct(house.pExceed)}</strong> of years would need more.</>}</p>}
                      {house && members.length > 1 && (
                        <label className="no-print mt-4 block max-w-xs font-semibold">Family yearly max ($)<input className="field fig" inputMode="numeric" placeholder="optional" aria-describedby="fam-hint" value={familyMax} onChange={(e) => setFamilyMax(dollars(e.target.value))} />
                          <span id="fam-hint" className="mt-1 block text-[14px] font-normal text-muted">The family out-of-pocket maximum on your plan, if you know it.</span></label>
                      )}
                      {house && members.length > 1 && Number(wholeDollars(familyMax)) > 0 && (
                        <p className="print-only mt-3">Family out-of-pocket maximum: <span className="fig">{usd(Number(wholeDollars(familyMax)))}</span></p>
                      )}
                      {house && members.length > 1 && (() => {
                        const t = savingsTarget(house.cushions.p90, Number(wholeDollars(familyMax)) || null);
                        const hg = savingsGap(Number(wholeDollars(houseSv)) || 0, t.amount, months);
                        return <>
                          <p className="mt-3 border-y-2 border-ink py-2 text-lg">{hg.covered ? <>Household savings already cover the {t.basis === "oopMax" ? "family out-of-pocket maximum" : "9-in-10 household cushion"}.</> : <>Household target: <strong className="fig">{usd(t.amount)}</strong>. Still to save: <strong className="fig">{usd(hg.gap)}</strong>, about <strong className="fig">{usd(hg.monthly)}</strong> a month for {months} months.</>}</p>
                          {t.basis === "oopMax" && <p className="mt-2 text-[15px] text-muted">The target is your family maximum of {usd(t.amount)}, which is lower than the 9-in-10 household cushion of {usd(house.cushions.p90)}. The maximum covers in-network, covered care in one plan year; out-of-network or uncovered care and premiums are extra.</p>}
                        </>;
                      })()}
                      <p className="mt-2 text-[15px] text-muted">The simulation treats each person&apos;s costs as independent. Families often share risks (an accident, a new baby), so the real chance of a costly year can be higher.</p>
                    </>
                  )}
                </div>
              </div>

              <div id="check" className="scroll-mt-4">
                <h2 className="text-[28px]">Before you rely on this, check</h2>
                <ul className="opener mt-3 list-disc space-y-1 pl-6">
                  <li>Your plan&apos;s deductible and out-of-pocket maximum, and whether your doctors are in network.</li>
                  <li>Care you already know is coming (a surgery, a pregnancy, a new prescription). The model only knows your answers, not your plans.</li>
                  <li>Premiums, which are separate from these costs.</li>
                  <li>That this is a survey of past spending in 2022 and 2023 dollars. Prices rise; in the test year, 9-in-10 cushions covered 88.6% of people instead of 90%.</li>
                </ul>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
