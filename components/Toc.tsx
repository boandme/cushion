"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const MAIN: [string, string][] = [["you", "Your sentence"], ["hundred", "100 people like you"], ["plan", "Your plan"], ["fsa", "Where to keep it"], ["spread", "What they paid"], ["group", "Who they are"], ["household", "Household"], ["check", "Before you rely on it"], ["why", "Why a cushion"]];
const APPENDIX: [string, string][] = [["/evaluation", "A. How well it works"], ["/about", "B. Method and data"]];

/** The table of contents in the page margin: it follows the scroll and marks the section in view. */
export function Toc() {
  const path = usePathname().replace(/\/$/, "") || "/";
  const onMain = path === "/" || path === "/estimate";
  const [cur, setCur] = useState("you");
  // a jump from this list keeps its target marked (a short section may end above the reading line) until the reader scrolls on
  const held = useRef<{ id: string; t: number; y: number | null } | null>(null);
  useEffect(() => {
    if (!onMain) return;
    // the section in view is the last one whose top has passed a reading line 35% down the window
    let raf = 0;
    const pick = () => {
      raf = 0;
      const h = held.current;
      if (h) {
        if (Date.now() - h.t < 900) return void (raf = requestAnimationFrame(pick));
        if (h.y === null) h.y = window.scrollY;
        if (Math.abs(window.scrollY - h.y) < 60) return setCur(h.id);
        held.current = null;
      }
      const line = window.innerHeight * 0.35;
      // looked up each time: the plan sections appear once the estimate has loaded
      const els = MAIN.map(([id]) => document.getElementById(id)).filter((e): e is HTMLElement => !!e);
      let id = els[0]?.id ?? "you";
      for (const e of els) if (e.getBoundingClientRect().top <= line) id = e.id;
      setCur(id);
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(pick); };
    pick();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("resize", on); if (raf) cancelAnimationFrame(raf); };
  }, [onMain, path]);
  const base = onMain ? "" : "/";
  return (
    <ul className="toc text-[16px]">
      {MAIN.map(([id, label]) => <li key={id}><Link href={`${base}#${id}`} onClick={() => { if (onMain) { held.current = { id, t: Date.now(), y: null }; setCur(id); } }} aria-current={onMain && cur === id ? "true" : undefined}>{label}</Link></li>)}
      <li className="mt-4 border-t-[3px] border-ink pt-3 font-extrabold" aria-hidden="true">Appendix</li>
      {APPENDIX.map(([h, label]) => <li key={h}><Link href={h} aria-current={path === h ? "page" : undefined}>{label}</Link></li>)}
    </ul>
  );
}
