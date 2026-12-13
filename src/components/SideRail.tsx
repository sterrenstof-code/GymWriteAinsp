import { motion } from "framer-motion";
import type { ReactNode } from "react";
import type { ProfileView, TrackView } from "../model/views";
import { useMotionPresets } from "../motion/presets";
import { Glyph, Pad, RoundKey } from "./Keys";
import { Tile } from "./Tile";

export type Page = "home" | "gym" | "writing" | "ainsp";

const ITEMS: { page: Page; label: string; icon: ReactNode }[] = [
  { page: "home", label: "Home", icon: <path d="M3 17.5h18M6.2 17.5a5.8 5.8 0 0 1 11.6 0M12 5.5v2.6M4.9 9.4l1.8 1.8M19.1 9.4l-1.8 1.8" /> },
  { page: "gym", label: "Gym", icon: <><circle cx="7.5" cy="14" r="3.6" /><circle cx="16.5" cy="14" r="3.6" /><path d="M7.5 10.4V3.5M16.5 10.4V3.5" /></> },
  { page: "writing", label: "Schrijven", icon: <><path d="M4 20l1-4.2L16.6 4.2a1.8 1.8 0 0 1 2.6 0l.6.6a1.8 1.8 0 0 1 0 2.6L8.2 19z" /><path d="M14.5 6.4l3.1 3.1" /></> },
  { page: "ainsp", label: "AINSP", icon: <><rect x="3.5" y="3.5" width="7.5" height="10" rx="2" /><rect x="13" y="3.5" width="7.5" height="6" rx="2" /><rect x="13" y="11.5" width="7.5" height="9" rx="2" /><rect x="3.5" y="15.5" width="7.5" height="5" rx="2" /></> },
];

type SideRailProps = {
  page: Page;
  onNavigate: (page: Page) => void;
  profile: ProfileView;
  track: TrackView | null;
  playing: boolean;
  onTogglePlay: () => void;
};

export function SideRail({ page, onNavigate, profile, track, playing, onTogglePlay }: SideRailProps) {
  const presets = useMotionPresets();
  return (
    <nav className="rail" aria-label="Onderdelen">
      {ITEMS.map((item, i) => (
        <motion.button
          key={item.page}
          type="button"
          className="nav"
          aria-current={item.page === page ? "page" : undefined}
          onClick={() => onNavigate(item.page)}
          {...presets.rail(i)}
          {...(presets.reduced ? {} : { whileHover: { y: -2 } })}
        >
          <Pad size={44}><svg viewBox="0 0 24 24" aria-hidden="true">{item.icon}</svg></Pad>
          <span className="nav__label">{item.label}</span>
        </motion.button>
      ))}
      <Tile order={4} className="rail__player">
        <div className={`speaker ${playing ? "speaker--playing" : ""}`} aria-hidden="true" />
        <span className="mono ink" style={{ fontSize: 8.5 }}>Spotify</span>
        <div className="rail__track">
          <span style={{ fontSize: 11, fontWeight: 500, lineHeight: 1.2 }}>{track?.title ?? "Geen track"}</span>
          <span className="mono" style={{ fontSize: 7.5, letterSpacing: ".1em" }}>{playing ? "Speelt nu" : "Pauze"}</span>
        </div>
        <RoundKey size={44} aria-label={playing ? "Pauzeer muziek" : "Speel muziek"} aria-pressed={playing} disabled={!track} onClick={onTogglePlay}>
          {playing ? <Glyph.Pause /> : <Glyph.Play />}
        </RoundKey>
      </Tile>
      <Tile surface="screen" order={5} className="rail__level" role="img" aria-label={profile.nextLevelXp === null ? `Level ${profile.level}` : `Level ${profile.level}, ${profile.progressPct} procent naar level ${profile.level + 1}`}>
        <span className="mono" style={{ fontSize: 8.5 }}>LVL</span>
        <span className="big" style={{ fontSize: 38 }}>{profile.level}</span>
      </Tile>
    </nav>
  );
}
