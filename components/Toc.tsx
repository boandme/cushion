"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const MAIN: [string, string][] = [["you", "Your sentence"], ["hundred", "100 people like you"], ["plan", "Your plan"], ["fsa", "Where to keep it"], ["spread", "What they paid"], ["group", "Who they are"], ["household", "Household"], ["check", "Before you rely on it"], ["why", "Why a cushion"]];
const APPENDIX: [string, string][] = [["/evaluation", "A. How well it works"], ["/about", "B. Method and data"]];

/** The table of contents in the page margin: it follows the scroll and marks the section in view. */
export function Toc() {
  const path = usePathname().replace(/\/$/, "") || "/";
  const onMain = path === "/" || path === "/estimate";
  const [cur, setCur] = useState("you");
  useEffect(() => {
    if (!onMain) return;
    const els = MAIN.map(([id]) => document.getElementById(id)).filter((e): e is HTMLElement => !!e);
    const io = new IntersectionObserver((es) => {
      const vis = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (vis[0]) setCur(vis[0].target.id);
    }, { rootMargin: "-10% 0px -60% 0px" });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [onMain, path]);
  const base = onMain ? "" : "/";
  return (
    <ul className="toc text-[16px]">
      {MAIN.map(([id, label]) => <li key={id}><Link href={`${base}#${id}`} aria-current={onMain && cur === id ? "true" : undefined}>{label}</Link></li>)}
      <li className="mt-4 border-t-[3px] border-ink pt-3 font-extrabold" aria-hidden="true">Appendix</li>
      {APPENDIX.map(([h, label]) => <li key={h}><Link href={h} aria-current={path === h ? "page" : undefined}>{label}</Link></li>)}
    </ul>
  );
}
