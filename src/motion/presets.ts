import { useReducedMotion, type HTMLMotionProps, type Transition } from "framer-motion";
import { tokens } from "../tokens/tokens";

const m = tokens.motion;
const ease = [...m.ease] as [number, number, number, number];
const rad = (deg: string) => parseFloat(deg);

type Preset = Pick<HTMLMotionProps<"div">, "initial" | "animate" | "exit" | "transition" | "whileTap" | "whileHover">;

/** Every animation in the app comes from here, with the values in tokens.json under "motion". */
export function useMotionPresets() {
  const reduced = useReducedMotion() ?? false;
  const off = (preset: Preset): Preset => (reduced ? { initial: false } : preset);
  const keySpring: Transition = { type: "spring", ...m.key.spring };

  return {
    reduced,
    page: off({
      initial: { x: m.page.enter.x[0] },
      animate: { x: m.page.enter.x[1], transition: { duration: m.page.enter.duration, ease } },
      exit: { x: m.page.exit.x[1], opacity: m.page.exit.opacity[1], transition: { duration: m.page.exit.duration, ease } },
    }),
    tile: (order: number): Preset =>
      off({
        initial: { opacity: m.tile.opacity[0], y: m.tile.y[0], scale: m.tile.scale[0] },
        animate: {
          opacity: m.tile.opacity[1],
          y: m.tile.y[1],
          scale: m.tile.scale[1],
          // The prototype caps the stagger at the ninth tile.
          transition: { duration: m.tile.duration, ease, delay: Math.min(order, 8) * m.tile.stagger },
        },
      }),
    cardHover: reduced ? {} : { whileHover: { y: m.cardHover.y, transition: { duration: m.cardHover.duration, ease } } },
    rail: (order: number): Preset =>
      off({
        initial: { opacity: m.rail.opacity[0], x: m.rail.x[0] },
        animate: {
          opacity: m.rail.opacity[1],
          x: m.rail.x[1],
          transition: { duration: m.rail.duration, ease, delay: order * m.rail.stagger },
        },
      }),
    key: reduced ? {} : { whileTap: { scale: m.key.whileTap.scale }, transition: keySpring },
    roundKey: reduced ? {} : { whileTap: { scale: m.roundKey.whileTap.scale }, transition: keySpring },
    bar: (index: number, baseDelay = 0.2): Preset =>
      off({
        initial: { scaleY: m.bars.scaleY[0] },
        animate: {
          scaleY: m.bars.scaleY[1],
          transition: { duration: m.bars.duration, ease, delay: baseDelay + (index * m.bars.staggerMs) / 1000 },
        },
      }),
    knobFrom: rad(m.knob.from),
    knobDelay: m.knob.delay,
    knobSpring: { type: "spring", ...m.knob.spring } satisfies Transition,
  };
}
