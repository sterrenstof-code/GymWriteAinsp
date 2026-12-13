import { useState } from "react";
import { Dial } from "../components/Dial";
import { Grain } from "../components/Grain";
import { Glyph, Key } from "../components/Keys";
import type { Page } from "../components/SideRail";
import { ColorDots, LedLabel, Playhead, Stat, Waveform, type LedState } from "../components/Signals";
import { GradientChip, Tile } from "../components/Tile";
import { clock, countWords, dayMonth, dayMonthYear, hoursLabel, hoursOf, lightOfDay, number, UNTITLED, weekday, weekdayLong } from "../lib/format";
import { useNow } from "../lib/useNow";
import type { AppView, PlanBlock, PlanBlockId, ProfileView } from "../model/views";
import { tokens, type Part } from "../tokens/tokens";
import "./home.css";

/** Prototype aid. Start the dev server with VITE_TIME_SELECTOR=1 to show it. */
const SHOW_TIME_SELECTOR = import.meta.env.DEV && import.meta.env.VITE_TIME_SELECTOR === "1";
const TIMES = [["klok", "Klok", null], ["ochtend", "Ochtend", 9.75], ["middag", "Middag", 14.5], ["avond", "Avond", 19], ["nacht", "Nacht", 23]] as const;

type BlockStatus = LedState | "missed";
const STATUS_TEXT: Record<BlockStatus, string> = { done: "Klaar", now: "Nu bezig", planned: "Gepland", missed: "Gemist" };
const ledOf = (status: BlockStatus): LedState => (status === "missed" ? "planned" : status);

/** Green means really done. The clock only decides between now, planned and missed. */
function blockStatus(block: PlanBlock, hours: number, { home, gym, writing, board }: AppView): BlockStatus {
  const past = hours >= block.end;
  const words = writing.otherWordsToday + countWords(writing.document?.body ?? "") - writing.startWords;
  const done: Record<PlanBlockId, boolean> = {
    gym: gym.session?.finished ?? false,
    writing: words >= writing.goalWords,
    copywork: home.copyworkDone,
    ainsp: board !== null && board.readyOn !== null,
    // Nothing to log for the look back yet, so it simply follows the clock.
    review: past,
  };
  if (done[block.id]) return "done";
  const started = block.id === "gym" && gym.groups.some((g) => g.exercises.some((e) => e.sets.some((s) => s.done)));
  if (started || (hours >= block.start && !past)) return "now";
  return past ? "missed" : "planned";
}

/** Fixed noise, so the day's waveform looks the same every time. */
const noise = (i: number) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };

function dayBars(blocks: PlanBlock[], hours: number) {
  return Array.from({ length: 96 }, (_, i) => {
    const t = i / 4;
    const block = blocks.find((b) => t >= b.start && t < b.end);
    const past = t < hours;
    return {
      height: block ? Math.round(34 + block.intensity * 136 * (0.5 + 0.5 * noise(i))) : 5,
      color: block ? (past ? "var(--color-bar-past)" : "var(--color-bar-idle)") : past ? "var(--color-idle)" : "#4A4A46",
    };
  });
}

type CardProps = { index: string; part: Part; name: string; order: number; status: BlockStatus; title: string; summary: string; value: string; unit: string; onOpen: () => void };

function PartCard({ index, part, name, order, status, title, summary, value, unit, onOpen }: CardProps) {
  return (
    <Tile order={order} lift className="home-card">
      <div className="home-card__head">
        <span className="mono ink">{index} · {name}</span>
        <LedLabel state={ledOf(status)} blink={status === "now"}>{STATUS_TEXT[status]}</LedLabel>
      </div>
      <GradientChip part={part} className="home-card__chip" />
      <div className="home-card__text">
        <span className="home-card__title">{title}</span>
        <span className="home-card__summary">{summary}</span>
      </div>
      <div className="home-card__foot">
        <Stat value={value} unit={unit} size={84} unitSize={15} />
        <Key glyph={<Glyph.Record />} aria-label={`${name} openen`} onClick={onOpen}>Open</Key>
      </div>
    </Tile>
  );
}

function xpText({ nextLevelXp, xp, level, unlock }: ProfileView) {
  if (nextLevelXp === null) return "Hoogste level bereikt.";
  return `Nog ${number(nextLevelXp - xp)} xp.${unlock ? ` Level ${level + 1} ontgrendelt ${unlock}.` : ""}`;
}

export function HomeScreen({ view, onNavigate }: { view: AppView; onNavigate: (page: Page) => void }) {
  const { home, profile, gym, writing, board } = view;
  const now = useNow();
  const [override, setOverride] = useState<(typeof TIMES)[number]>(TIMES[0]);
  const hours = override[2] ?? hoursOf(now);
  const light = lightOfDay(hours);
  const stops = tokens.lightOfDay[light].stops;

  const status = Object.fromEntries(home.blocks.map((b) => [b.id, blockStatus(b, hours, view)])) as Record<PlanBlockId, BlockStatus>;
  const startOf = (id: PlanBlockId) => { const b = home.blocks.find((x) => x.id === id); return b ? ` · ${hoursLabel(b.start)}` : ""; };
  const doneCount = home.blocks.filter((b) => status[b.id] === "done").length;
  const planPct = home.blocks.length ? Math.round((doneCount / home.blocks.length) * 100) : 0;
  const setsToday = gym.groups.reduce((n, g) => n + g.exercises.reduce((m, e) => m + e.sets.length, 0), 0);
  const streakCount = profile.last14Days.filter(Boolean).length;

  return (
    <div className="home">
      <Tile surface="screen" className="home-day">
        <div className="home-day__head">
          <div className="home-day__date">
            <span className="mono lit">{weekday(now)} {dayMonthYear(now)}</span>
            <LedLabel state="now" blink>Dag loopt</LedLabel>
          </div>
          <span className="mono">Plan · {home.blocks.length} blokken · 24 uur</span>
        </div>
        <div className="home-day__wave">
          <div className="home-day__bars">
            <Waveform bars={dayBars(home.blocks, hours)} gap={6} />
            <Playhead percent={(hours / 24) * 100} />
          </div>
          <div className="home-day__hours" aria-hidden="true">
            {["00", "03", "06", "09", "12", "15", "18", "21", "24"].map((h) => <span key={h} className="mono">{h}</span>)}
          </div>
          <div className="home-day__blocks">
            {home.blocks.map((b) => (
              <LedLabel key={b.id} state={ledOf(status[b.id])} blink={status[b.id] === "now"} className={ledOf(status[b.id]) === "planned" ? "" : "lit"}>
                {hoursLabel(b.start)} {b.name}
              </LedLabel>
            ))}
          </div>
        </div>
        <div className="home-day__foot">
          <div className="home-day__now">
            <span className="mono">Nu</span>
            <span className="big" style={{ fontSize: 128 }}>{hoursLabel(hours)}</span>
          </div>
          <div className="home-day__stats">
            <Stat label="Plan af" value={planPct} unit="%" size={60} />
            <Stat label="Streak" value={profile.streakDays} unit={profile.streakDays === 1 ? "dag" : "dagen"} size={60} />
            <Stat label="Level" value={profile.level} unit={`van ${profile.maxLevel}`} size={60} />
          </div>
        </div>
      </Tile>

      <div className="home-side">
        <Tile order={1} className="home-xp">
          <div className="home-card__head">
            <span className="mono">XP · één profiel</span>
            <span className="mono">{profile.nextLevelXp === null ? `Level ${profile.level}` : `${profile.progressPct}% naar level ${profile.level + 1}`}</span>
          </div>
          <div className="home-xp__row">
            <Dial percent={profile.progressPct} size={136} label={`XP op ${profile.progressPct} procent`} />
            <div className="home-xp__text">
              <Stat value={number(profile.xp)} unit="xp" size={76} unitSize={16} />
              <span className="home-card__summary">{xpText(profile)}</span>
            </div>
          </div>
          <div className="home-xp__streak">
            <span className="mono">Streak · laatste 14 dagen</span>
            <div className="home-xp__leds" role="img" aria-label={`${streakCount} van de laatste 14 dagen gehaald`}>
              {profile.last14Days.map((on, i) => <span key={i} className={on ? "streak streak--on" : "streak"} />)}
            </div>
          </div>
        </Tile>

        <Tile
          surface="plain"
          order={2}
          className="home-light"
          style={{ background: `radial-gradient(120% 160% at 0% 55%, ${stops[0]} 0%, ${stops[1]} 34%, ${stops[2]} 66%, #DEDDD9 100%)` }}
        >
          <Grain />
          <div className="home-light__head">
            <span className="mono ink">Licht van de dag · {light}</span>
            <ColorDots colors={stops} />
          </div>
          {SHOW_TIME_SELECTOR && (
            <div className="home-light__times" role="group" aria-label="Tijdstip">
              {TIMES.map((t) => (
                <button key={t[0]} type="button" className="seg" aria-pressed={t === override} onClick={() => setOverride(t)}>{t[1]}</button>
              ))}
            </div>
          )}
        </Tile>
      </div>

      <PartCard
        index="01" part="gym" name="Gym" order={3} status={status.gym ?? "planned"}
        title={gym.session?.name ?? "Rustdag"} summary={gym.session?.summary ?? "Vandaag geen sessie."}
        value={String(setsToday)} unit={`sets${startOf("gym")}`} onOpen={() => onNavigate("gym")}
      />
      <PartCard
        index="02" part="writing" name="Schrijven" order={4} status={status.writing}
        title={writing.document ? writing.document.title || UNTITLED : "Nog geen document"}
        summary={[writing.document?.folderName, writing.copywork && `${writing.document ? "daarna copywork" : "Copywork"} uit ${writing.copywork.title}`].filter(Boolean).join(", ") + "."}
        value={String(writing.goalWords)} unit={`woorden${startOf("writing")}`} onOpen={() => onNavigate("writing")}
      />
      <PartCard
        index="03" part="ainsp" name="AINSP" order={5} status={status.ainsp}
        title={board ? `Bord ${String(board.number).padStart(2, "0")} · ${board.title}` : "Nog geen bord"}
        summary={board?.postAt ? `Post ${weekdayLong(board.postAt).toLowerCase()} ${dayMonth(board.postAt)}, ${clock(board.postAt)}.` : "Geen post gepland."}
        value={String(board?.blocks.length ?? 0)} unit={`elementen${startOf("ainsp")}`} onOpen={() => onNavigate("ainsp")}
      />
    </div>
  );
}
