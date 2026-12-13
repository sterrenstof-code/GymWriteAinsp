import { animate, motion, useMotionValue } from "framer-motion";
import { useEffect, useRef, type CSSProperties } from "react";
import { useMotionPresets } from "../motion/presets";

/** Variant "I · Mat": a matte dome whose dot runs from -135deg (0) to 135deg (100). */
export function Dial({ percent, size, label, style }: { percent: number; size: number; label: string; style?: CSSProperties }) {
  const { reduced, knobFrom, knobDelay, knobSpring } = useMotionPresets();
  const target = Math.round(-135 + 2.7 * Math.max(0, Math.min(100, percent)));
  const rotate = useMotionValue(reduced ? target : knobFrom);
  const entered = useRef(false);

  useEffect(() => {
    if (reduced) {
      rotate.set(target);
      return;
    }
    const controls = animate(rotate, target, { ...knobSpring, delay: entered.current ? 0 : knobDelay });
    const done = window.setTimeout(() => { entered.current = true; }, knobDelay * 1000);
    return () => { controls.stop(); window.clearTimeout(done); };
    // The spring settings are constants from the tokens file.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, reduced]);

  return (
    <div className="knob" role="img" aria-label={label} style={{ width: size, height: size, ...style }}>
      <motion.i style={{ rotate, transformOrigin: "50% 100%" }} />
    </div>
  );
}
