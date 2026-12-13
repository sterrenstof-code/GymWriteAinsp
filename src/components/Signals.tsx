import { motion } from "framer-motion";
import type { CSSProperties, ReactNode } from "react";
import { useMotionPresets } from "../motion/presets";
import { tokens, type Part } from "../tokens/tokens";

export type LedState = "done" | "now" | "planned";

export function Led({ state, blink = false }: { state: LedState; blink?: boolean }) {
  return <span className={`led led--${state} ${blink ? "led--blink" : ""}`} />;
}

export function LedLabel({ state, blink, children, className = "" }: { state: LedState; blink?: boolean; children: ReactNode; className?: string }) {
  return (
    <span className={`mono led-label ${className}`}>
      <Led state={state} blink={blink} />
      {children}
    </span>
  );
}

/** A tiny mono label above one very large thin number with a small grey unit. */
export function Stat({ label, value, unit, size, unitSize = 17 }: { label?: string; value: ReactNode; unit?: string; size: number; unitSize?: number }) {
  return (
    <div className="stat">
      {label && <span className="mono">{label}</span>}
      <div className="stat__value">
        <span className="big" style={{ fontSize: size }}>{value}</span>
        {unit && <span className="unit" style={{ fontSize: unitSize }}>{unit}</span>}
      </div>
    </div>
  );
}

export type WaveBar = { height: number; color: string };

export function Waveform({ bars, gap, align = "center", className = "", label }: { bars: WaveBar[]; gap: number; align?: "center" | "bottom"; className?: string; label?: string }) {
  const presets = useMotionPresets();
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };
  return (
    <div className={`bars ${align === "bottom" ? "bars--bottom" : ""} ${className}`} style={{ gap }} {...a11y}>
      {bars.map((bar, i) => (
        <motion.span key={i} className="bar" style={{ height: bar.height, background: bar.color }} {...presets.bar(i)} />
      ))}
    </div>
  );
}

export function Playhead({ percent, overshoot = 8 }: { percent: number; overshoot?: number }) {
  return <div className="playhead" style={{ left: `${percent}%`, top: -overshoot, bottom: -overshoot }} />;
}

export function ColorDots({ colors, style }: { colors: readonly string[]; style?: CSSProperties }) {
  return (
    <span className="dots" style={style} aria-hidden="true">
      {colors.map((c) => <span key={c} style={{ background: c }} />)}
    </span>
  );
}

export const PartDots = ({ part, style }: { part: Part; style?: CSSProperties }) => (
  <ColorDots colors={tokens.part[part].stops} style={style} />
);
