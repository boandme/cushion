"use client";
import { useEffect, useRef, useState } from "react";
import { snap } from "@/lib/hundred";

const usd = (x: number) => `$${Math.round(x).toLocaleString("en-US")}`;

function useWidth<T extends HTMLElement>(fallback = 900) {
  const ref = useRef<T>(null);
  const [w, setW] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const on = () => setW(Math.max(280, Math.round(el.getBoundingClientRect().width)));
    on();
    const ro = new ResizeObserver(on);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/**
 * 100 people like you, smallest yearly bill to largest, and one savings line across all of them. Under the line a bill is
 * covered (white); the part above it is what that person would still have owed (red). Drag the line, or use the keys.
 */
export function Hundred({ bills, savings, p90, covered, onChange }: { bills: number[]; savings: number; p90: number; covered: number; onChange: (v: number) => void }) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const narrow = W < 560;
  const H = narrow ? 340 : 440, T = 14, B = 30, L = narrow ? 44 : 60;
  const top = Math.max(bills[bills.length - 1], savings, p90) * 1.06;
  const y = (v: number) => T + (1 - Math.min(v, top) / top) * (H - T - B);
  const bw = (W - L) / bills.length;
  const drag = useRef(false);
  // while a finger or mouse holds the line the bars follow it closely; a tap or a key lets them fill at their own pace
  const [held, setHeld] = useState(false);
  const tap = useRef<{ x: number; y: number } | null>(null);
  const fromY = (clientY: number) => {
    const r = ref.current!.getBoundingClientRect();
    const v = ((H - B - (clientY - r.top)) / (H - T - B)) * top;
    onChange(snap(Math.min(top, Math.max(0, v)), p90, top * 0.025));
  };
  const key = (e: React.KeyboardEvent) => {
    const step = e.key === "PageUp" || e.key === "PageDown" ? 500 : 50;
    let v: number | null = null;
    if (e.key === "ArrowUp" || e.key === "ArrowRight" || e.key === "PageUp") v = savings + step;
    if (e.key === "ArrowDown" || e.key === "ArrowLeft" || e.key === "PageDown") v = savings - step;
    if (e.key === "Home") v = 0;
    if (e.key === "End") v = Math.round(bills[bills.length - 1]);
    if (v === null) return;
    e.preventDefault();
    // moving past the 9-in-10 amount stops on it once
    if ((savings < p90 && v > p90) || (savings > p90 && v < p90)) v = p90;
    onChange(Math.max(0, Math.round(v)));
  };
  const ticks = (() => {
    const raw = top / 4, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
    const step = (m <= 1 ? 1 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
    return Array.from({ length: Math.floor(top / step) + 1 }, (_, i) => i * step);
  })();
  const ly = y(savings);
  return (
    // A finger on the line or its handle drags it; a finger anywhere else scrolls the page as usual, and a tap sets the line there.
    // A mouse or pen drags from anywhere on the chart.
    <div ref={ref} className={`relative select-none ${held ? "held" : ""}`} style={{ height: H, touchAction: "pan-y" }}
      onPointerDown={(e) => {
        const grab = (e.target as HTMLElement).closest?.("[data-grab]");
        if (e.pointerType === "touch" && !grab) { tap.current = { y: e.clientY, x: e.clientX }; return; }
        drag.current = true; setHeld(true); (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); if (!grab) fromY(e.clientY);
      }}
      onPointerMove={(e) => { if (drag.current) fromY(e.clientY); else if (tap.current && Math.hypot(e.clientX - tap.current.x, e.clientY - tap.current.y) > 10) tap.current = null; }}
      onPointerUp={(e) => { if (tap.current) fromY(e.clientY); tap.current = null; drag.current = false; setHeld(false); }}
      onPointerCancel={() => { tap.current = null; drag.current = false; setHeld(false); }}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="absolute inset-0 block" role="img"
        aria-label={`100 people like you, from the smallest yearly bill to the largest, ${usd(bills[0])} to ${usd(bills[bills.length - 1])}. ${usd(savings)} covers a full year for ${covered} of them.`}>
        {ticks.map((t) => <g key={t}><line x1={L} x2={W} y1={y(t)} y2={y(t)} stroke="#111" strokeOpacity={0.18} /><text x={L - 6} y={y(t) + 4} textAnchor="end" fontSize={narrow ? 12 : 14} fill="#3d3505" style={{ fontVariantNumeric: "tabular-nums" }}>{t >= 1000 ? `$${t / 1000}k` : `$${t}`}</text></g>)}
        {bills.map((b, i) => {
          const x = L + i * bw, w = Math.max(1, bw - (bw > 5 ? 2 : 1));
          const cov = Math.min(b, savings), owed = Math.max(0, b - savings);
          return (
            <g key={i}>
              {b === 0 && <rect x={x} y={H - B - 2} width={w} height={2} fill="#111" />}
              <rect className="bar-fill" x={x} y={y(cov)} width={w} height={H - B - y(cov)} fill="#fff" />
              {owed > 0 && <rect className="bar-fill" x={x} y={y(b)} width={w} height={y(cov) - y(b)} fill="#d7261e" />}
            </g>
          );
        })}
        <line x1={L} x2={W} y1={H - B} y2={H - B} stroke="#111" strokeWidth={2} />
        <text x={L} y={H - 8} fontSize={narrow ? 12 : 14} fill="#3d3505">smallest bill</text>
        <text x={W} y={H - 8} textAnchor="end" fontSize={narrow ? 12 : 14} fill="#3d3505">largest</text>
        {/* the 9-in-10 amount the line snaps to */}
        <line x1={L} x2={W} y1={y(p90)} y2={y(p90)} stroke="#111" strokeWidth={1.5} strokeDasharray="6 5" />
        <text x={L + 6} y={y(p90) - 6} fontSize={narrow ? 12 : 14} fontWeight={700} fill="#111" stroke="#ffd60a" strokeWidth={4} paintOrder="stroke">9 in 10 covered: {usd(p90)}</text>
        {/* the savings line */}
        <line x1={L - (narrow ? 0 : 8)} x2={W} y1={ly} y2={ly} stroke="#111" strokeWidth={5} />
      </svg>
      {/* the band a finger can take the line by */}
      <div data-grab aria-hidden="true" className="absolute inset-x-0 h-14 -translate-y-1/2 cursor-ns-resize touch-none" style={{ top: ly, left: L }} />
      <div data-grab role="slider" tabIndex={0} aria-label="Savings line" aria-valuemin={0} aria-valuemax={Math.round(bills[bills.length - 1])} aria-valuenow={Math.round(savings)}
        aria-valuetext={`${usd(savings)} saved: covers a full year for ${covered} of 100 people like you`} onKeyDown={key}
        className={`absolute ${narrow ? "left-0" : "right-0"} flex min-h-11 -translate-y-1/2 cursor-ns-resize touch-none items-center gap-2 border-[3px] border-ink bg-ink px-3 text-[17px] font-bold text-white hover:bg-white hover:text-ink focus-visible:bg-white focus-visible:text-ink`}
        style={{ top: ly }}>
        <svg width="12" height="18" viewBox="0 0 12 18" aria-hidden="true"><path d="M6 0l6 7H0zM6 18l6-7H0z" fill="currentColor" /></svg>
        <span className="tabular">{usd(savings)}{narrow ? "" : " saved"}</span>
      </div>
    </div>
  );
}
