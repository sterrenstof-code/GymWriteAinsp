import { motion, type HTMLMotionProps } from "framer-motion";
import { useMotionPresets } from "../motion/presets";
import type { Part } from "../tokens/tokens";
import { Grain } from "./Grain";

type TileProps = HTMLMotionProps<"section"> & {
  /** glass = frosted light tile, screen = dark with scanlines, paper = opaque, plain = no surface. */
  surface?: "glass" | "screen" | "paper" | "plain";
  /** Position in the staggered entry. */
  order?: number;
  /** Lifts on hover, for the cards on Home. */
  lift?: boolean;
};

const surfaces = { glass: "lt", screen: "scr", paper: "paper", plain: "" };

export function Tile({ surface = "glass", order = 0, lift = false, className = "", ...rest }: TileProps) {
  const presets = useMotionPresets();
  return (
    <motion.section
      className={`tile ${surfaces[surface]} ${className}`}
      {...presets.tile(order)}
      {...(lift ? presets.cardHover : {})}
      {...rest}
    />
  );
}

export function GradientChip({ part, className = "" }: { part: Part; className?: string }) {
  return (
    <div className={`chip chip--${part} ${className}`}>
      <Grain />
    </div>
  );
}
