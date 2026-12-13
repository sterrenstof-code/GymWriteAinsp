import { useEffect, useState } from "react";
import { Dial } from "../components/Dial";
import { Grain } from "../components/Grain";
import { Glyph, Key, RoundKey } from "../components/Keys";
import { Led as LedSignal, LedLabel, PartDots } from "../components/Signals";
import { Tile } from "../components/Tile";
import { sessionXp } from "../data/profile";
import { dayMonth, isoWeek, weekday, weekdayLong } from "../lib/format";
import type { GymDay, GymExercise, GymView, ProfileView } from "../model/views";
import "./gym.css";

const LED = { done: "done", now: "now", open: "planned", planned: "planned", rest: "planned" } as const;

function overview(day: GymDay) {
  if (day.status === "rest") return { big: "Rust", unit: "", title: "Rustdag", sub: "Geen sessie", pct: 0 };
  const pct = day.setsTotal ? Math.round((day.setsDone / day.setsTotal) * 100) : 0;
  return {
    big: String(pct),
    unit: "% af",
    title: day.isToday ? `${day.workoutName} · vandaag` : day.workoutName,
    sub: `${day.setsDone} van ${day.setsTotal} sets`,
    pct,
  };
}

type SetHandlers = { onValue: (setId: number, value: string) => void; onToggle: (setId: number, done: boolean) => void };

function ExerciseRow({ exercise, order, onValue, onToggle }: { exercise: GymExercise; order: number } & SetHandlers) {
  const complete = exercise.sets.every((s) => s.done);
  return (
    <Tile order={order} className="gym-ex">
      <div className="scr gym-ex__gif">
        {exercise.gif && <img src={exercise.gif} alt="" />}
        <span className="mono">GIF · lus</span>
        <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="#EDEDED" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
          <circle cx="7.5" cy="14" r="3.6" /><circle cx="16.5" cy="14" r="3.6" /><path d="M7.5 10.4V3.5M16.5 10.4V3.5" />
        </svg>
      </div>
      <div>
        <div className="gym-ex__head">
          <h3 className="gym-ex__name">{exercise.name}</h3>
          <span className="tag">Niveau {exercise.level}</span>
          {complete && <LedLabel state="done" className="ink">Klaar</LedLabel>}
        </div>
        <p className="gym-ex__text">{exercise.instruction}</p>
      </div>
      <div className="gym-ex__goal">
        <span className="mono">Doel</span>
        <span className="big">{exercise.sets.length} × {exercise.target}</span>
        <span className="gym-ex__unit">{exercise.unit}</span>
      </div>
      <div className="gym-ex__sets">
        {exercise.sets.map((s) => (
          <div key={s.id} className="gym-set">
            <span className="mono">Set {s.number}</span>
            <div className="gym-set__row">
              <input className="inp" inputMode="numeric" aria-label={`Set ${s.number} ${exercise.name}: wat je deed`} placeholder={String(exercise.target)} value={s.value} onChange={(e) => onValue(s.id, e.target.value)} />
              <RoundKey size={36} aria-pressed={s.done} aria-label={`Set ${s.number} ${exercise.name} afvinken`} onClick={() => onToggle(s.id, !s.done)}>
                <span className={`gym-set__led ${s.done ? "gym-set__led--on" : ""}`} />
              </RoundKey>
            </div>
          </div>
        ))}
      </div>
    </Tile>
  );
}

const Led = ({ on }: { on: boolean }) => <span className={`gym-set__led ${on ? "gym-set__led--on" : ""}`} />;

function PlanTile({ day, gym, order, onPlan, onWeek }: { day: GymDay; gym: GymView; order: number } & Pick<GymScreenProps, "onPlan" | "onWeek">) {
  const reason = day.editable ? null : day.isToday ? "Al begonnen, blijft staan" : "Voorbij";
  const choices = [...gym.workouts.map((w) => ({ id: w.id as number | null, label: w.short })), { id: null, label: "Rust" }];
  return (
    <Tile order={order} className="gym-plan">
      <div className="gym-plan__choose" role="group" aria-label={`Plan voor ${weekdayLong(day.date)} ${dayMonth(day.date)}`}>
        <span className="mono">Plan · {weekday(day.date)} {dayMonth(day.date)}</span>
        {choices.map((c) => (
          <Key key={c.label} glyph={<Led on={day.workoutId === c.id} />} aria-pressed={day.workoutId === c.id} disabled={!day.editable} onClick={() => onPlan(day.date, c.id)}>{c.label}</Key>
        ))}
        {reason && <span className="mono">{reason}</span>}
      </div>
      <div className="gym-plan__weeks" role="group" aria-label="Week kiezen">
        <Key glyph={<Glyph.Back />} onClick={() => onWeek(gym.weekOffset - 1)}>Vorige</Key>
        {gym.weekOffset !== 0 && <Key glyph={<Glyph.Redo />} onClick={() => onWeek(0)}>Deze week</Key>}
        <Key glyph={<span style={{ display: "flex", transform: "scaleX(-1)" }}><Glyph.Back /></span>} onClick={() => onWeek(gym.weekOffset + 1)}>Volgende</Key>
      </div>
    </Tile>
  );
}

type GymScreenProps = {
  gym: GymView;
  profile: ProfileView;
  onFinish: () => void;
  onKeepDraft: () => void;
  onPlan: (date: Date, workoutId: number | null) => void;
  onWeek: (offset: number) => void;
} & SetHandlers;

export function GymScreen({ gym, profile, onValue, onToggle, onFinish, onKeepDraft, onPlan, onWeek }: GymScreenProps) {
  const todayIndex = gym.week.findIndex((d) => d.isToday);
  const [selection, setSelection] = useState({ offset: gym.weekOffset, index: todayIndex });
  // A new week opens on today, or on its Monday.
  const selected = selection.offset === gym.weekOffset ? selection.index : Math.max(0, todayIndex);
  const setSelected = (index: number) => setSelection({ offset: gym.weekOffset, index });
  // Opening Gym always starts at this week.
  useEffect(() => { if (gym.weekOffset !== 0) onWeek(0); }, []);
  const day = gym.week[selected];
  const view = overview(day);
  const { session } = gym;
  const finished = session?.finished ?? false;
  const todaysSets = gym.groups.flatMap((g) => g.exercises.flatMap((e) => e.sets));
  const earned = sessionXp(todaysSets.filter((s) => s.done).length, todaysSets.length, gym.sessionXp);
  // Once finished, the profile already contains this session's XP.
  const xpBefore = profile.xp - (finished ? earned : 0);
  const share = (xp: number) => `${profile.nextLevelXp === null ? 100 : Math.min(100, (xp / profile.nextLevelXp) * 100)}%`;
  const xpLabel = profile.nextLevelXp === null ? "Hoogste level bereikt" : `XP naar level ${profile.level + 1}, nog ${Math.max(0, profile.nextLevelXp - xpBefore - earned)} xp`;
  let order = 3;

  return (
    <div className="gym">
      <div className="gym-top">
        <Tile surface="screen" className="gym-screen">
          <div className="gym-screen__head">
            <div className="gym-screen__title">
              <span className="mono lit">Gym · week {isoWeek(day.date)}</span>
              {!session && <LedLabel state="planned">Rustdag</LedLabel>}
              {session && (finished ? <LedLabel state="done">Sessie klaar</LedLabel> : <LedLabel state="now" blink>Sessie loopt</LedLabel>)}
            </div>
            <span className="mono">{weekday(day.date)} {dayMonth(day.date)}</span>
          </div>
          <div className="gym-week" role="group" aria-label="Dagen van deze week">
            {gym.week.map((d, i) => (
              <button key={d.date.toDateString()} type="button" className="gym-day" aria-pressed={i === selected} aria-label={`${weekday(d.date)} ${dayMonth(d.date)}, ${d.short}`} onClick={() => setSelected(i)}>
                <span className="gym-day__row"><span className="mono">{weekday(d.date)}</span><LedSignal state={LED[d.status]} blink={d.status === "now"} /></span>
                <span className="gym-day__row gym-day__row--base"><span className="big">{d.date.getDate()}</span><span className="mono gym-day__short">{d.short}</span></span>
              </button>
            ))}
          </div>
          <div className="gym-screen__foot">
            <div className="gym-xp" role="img" aria-label={xpLabel}>
              <span style={{ width: share(xpBefore), background: "var(--color-text-on-screen)" }} />
              <span style={{ width: share(earned), background: "linear-gradient(90deg, var(--part-gym-1), var(--part-gym-2))" }} />
            </div>
            <div className="stat__value" style={{ gap: 8 }}>
              <span className="big" style={{ fontSize: 96 }}>{view.big}</span>
              <span className="unit" style={{ fontSize: 20 }}>{view.unit}</span>
            </div>
            <div className="gym-screen__session">
              <span className="mono">{view.sub}</span>
              <span className="gym-screen__name">{view.title}</span>
            </div>
          </div>
        </Tile>
        <Tile surface="plain" order={1} className="chip chip--gym gym-dial">
          <Grain />
          <span className="mono ink gym-dial__label">Sessie af</span>
          <PartDots part="gym" style={{ position: "absolute", right: 22, top: 20 }} />
          <Dial percent={view.pct} size={136} label={`Voortgang van de sessie: ${view.pct} procent`} style={{ position: "absolute", left: 92, top: 76 }} />
          <span className="mono ink" style={{ position: "absolute", left: 74, bottom: 22 }}>0</span>
          <span className="mono ink" style={{ position: "absolute", right: 66, bottom: 22 }}>100</span>
        </Tile>
      </div>

      <PlanTile day={day} gym={gym} order={2} onPlan={onPlan} onWeek={onWeek} />

      {gym.groups.map((group) => (
        <div key={group.label} className="gym-group">
          <div className="gym-group__bar">
            <span className="mono d lit">{group.label}</span>
            <span className="gym-group__line" />
            <span className="mono d">{group.subtitle}</span>
          </div>
          {group.exercises.map((e) => <ExerciseRow key={e.id} exercise={e} order={order++} onValue={onValue} onToggle={onToggle} />)}
        </div>
      ))}

      {!session && <Tile order={2} className="gym-rest"><span className="gym-ex__name">Vandaag staat er geen sessie gepland.</span></Tile>}

      {session && <Tile order={order} className="gym-foot">
        <Key glyph={<Glyph.Stop />} disabled={finished || !todaysSets.some((s) => s.done)} onClick={onFinish}>{finished ? "Sessie afgerond" : "Sessie afronden"} · +{earned} xp</Key>
        <Key glyph={<Glyph.Redo />} onClick={onKeepDraft}>Bewaar als concept</Key>
        <span className="speaker gym-foot__speaker" aria-hidden="true" />
      </Tile>}
    </div>
  );
}
