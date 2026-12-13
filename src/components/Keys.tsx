import { motion, type HTMLMotionProps } from "framer-motion";
import type { CSSProperties, ReactNode } from "react";
import { useMotionPresets } from "../motion/presets";

/** The concave dimple that carries a key's glyph. */
export const Pad = ({ size, children }: { size: number; children: ReactNode }) => (
  <span className="pad" style={{ width: size, height: size }}>{children}</span>
);

type ButtonProps = HTMLMotionProps<"button">;

export function Key({ glyph, children, ...rest }: Omit<ButtonProps, "children"> & { glyph: ReactNode; children: ReactNode }) {
  const presets = useMotionPresets();
  return (
    <motion.button type="button" className="key" {...presets.key} {...rest}>
      <Pad size={36}>{glyph}</Pad>
      {children}
    </motion.button>
  );
}

export function RoundKey({ size, className = "", style, ...rest }: ButtonProps & { size: number }) {
  const presets = useMotionPresets();
  return <motion.button type="button" className={`pad ${className}`} style={{ width: size, height: size, ...style }} {...presets.roundKey} {...rest} />;
}

/** One block of keys with black seams. Children are KeypadKey cells. */
export const Keypad = ({ style, children }: { style?: CSSProperties; children: ReactNode }) => (
  <div className="keys" style={style}>{children}</div>
);

export function KeypadKey({ padSize, children, ...rest }: Omit<ButtonProps, "children"> & { padSize: number; children: ReactNode }) {
  const { reduced, roundKey } = useMotionPresets();
  // The cell stays put; only the dimple presses in, as in the prototype.
  return (
    <motion.button type="button" className="kc" whileTap={reduced ? undefined : "pressed"} {...rest}>
      <motion.span
        className="pad"
        style={{ width: padSize, height: padSize }}
        variants={{ pressed: roundKey.whileTap ?? {} }}
        transition={roundKey.transition}
      >
        {children}
      </motion.span>
    </motion.button>
  );
}

const stroke = { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "var(--color-glyph)", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

export const Glyph = {
  Record: () => <span style={{ width: 10, height: 10, borderRadius: "50%", background: "var(--color-key-glyph-red)" }} />,
  Stop: () => <span style={{ width: 10, height: 10, borderRadius: 2, background: "var(--color-key-glyph-grey)" }} />,
  Redo: () => <svg {...stroke}><path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v5h-5" /></svg>,
  Back: () => <svg {...stroke}><path d="M15 6l-6 6 6 6" /></svg>,
  Play: ({ size = 16 }: { size?: number }) => (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="var(--color-glyph)" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" /></svg>
  ),
  Pause: ({ size = 16 }: { size?: number }) => (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="var(--color-glyph)" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
  ),
};
