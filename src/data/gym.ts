import { addDays, fromDay, weekdayNumber, type Day } from "../lib/day";
import type { GymDay, GymGroup, GymView } from "../model/views";
import { mediaUrl } from "./media";
import type { Db } from "./db";

/** Creates the session for a day by copying the workout. Safe to repeat: it fills in whatever is missing. */
export async function createSession(db: Db, date: Day, workoutId: number): Promise<number> {
  await db.execute(
    `INSERT INTO gym_session (date, workout_id, name, short_name, summary)
     SELECT ?, id, name, short_name, summary FROM workout WHERE id = ? ON CONFLICT (date) DO NOTHING`,
    [date, workoutId],
  );
  const [session] = await db.select<{ id: number }>("SELECT id FROM gym_session WHERE date = ?", [date]);
  await db.execute(
    `INSERT INTO gym_session_exercise (session_id, exercise_id, position, group_label, group_subtitle, name, instruction, level, max_level, unit, media_path, sets, target)
     SELECT ?, e.id, w.position, w.group_label, w.group_subtitle, e.name, e.instruction, e.level, e.max_level, e.unit, e.media_path, w.sets, w.target
     FROM workout_exercise w JOIN exercise e ON e.id = w.exercise_id WHERE w.workout_id = ?
     ON CONFLICT (session_id, position) DO NOTHING`,
    [session.id, workoutId],
  );
  await db.execute(
    `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 50)
     INSERT INTO gym_set (session_exercise_id, number)
     SELECT e.id, n.i FROM gym_session_exercise e JOIN n ON n.i <= e.sets WHERE e.session_id = ?
     ON CONFLICT (session_exercise_id, number) DO NOTHING`,
    [session.id],
  );
  return session.id;
}

/** Makes sure today has its session when the weekly schedule says so. */
export async function ensureTodaysSession(db: Db, today: Day) {
  const [existing] = await db.select<{ workout_id: number | null; sets: number }>(
    `SELECT s.workout_id, (SELECT COUNT(*) FROM gym_session_exercise e JOIN gym_set g ON g.session_exercise_id = e.id WHERE e.session_id = s.id) AS sets
     FROM gym_session s WHERE s.date = ?`, [today]);
  if (existing && (existing.sets > 0 || existing.workout_id === null)) return;
  const [planned] = await db.select<{ workout_id: number }>("SELECT workout_id FROM workout_schedule WHERE weekday = ?", [weekdayNumber(today)]);
  const workoutId = existing?.workout_id ?? planned?.workout_id;
  if (workoutId) await createSession(db, today, workoutId);
}

type SetRow = {
  exercise_id: number; group_label: string; group_subtitle: string; name: string; instruction: string; level: number; max_level: number;
  unit: string; media_path: string | null; target: number; set_id: number; number: number; logged_value: string; ticked_at: string | null;
};

async function loadGroups(db: Db, sessionId: number): Promise<GymGroup[]> {
  const rows = await db.select<SetRow>(
    `SELECT e.id AS exercise_id, e.group_label, e.group_subtitle, e.name, e.instruction, e.level, e.max_level, e.unit, e.media_path, e.target,
       s.id AS set_id, s.number, s.logged_value, s.ticked_at
     FROM gym_session_exercise e JOIN gym_set s ON s.session_exercise_id = e.id
     WHERE e.session_id = ? ORDER BY e.position, s.number`, [sessionId]);
  const groups: GymGroup[] = [];
  for (const r of rows) {
    let group = groups.at(-1);
    if (group?.label !== r.group_label) groups.push((group = { label: r.group_label, subtitle: r.group_subtitle, exercises: [] }));
    let exercise = group.exercises.at(-1);
    if (exercise?.id !== r.exercise_id) {
      exercise = { id: r.exercise_id, name: r.name, instruction: r.instruction, level: `${r.level} / ${r.max_level}`, target: r.target, unit: r.unit, gif: await mediaUrl(r.media_path), sets: [] };
      group.exercises.push(exercise);
    }
    exercise.sets.push({ id: r.set_id, number: r.number, value: r.logged_value, done: r.ticked_at !== null });
  }
  return groups;
}

export async function loadGym(db: Db, today: Day, sessionXp: number): Promise<GymView> {
  const monday = addDays(today, 1 - weekdayNumber(today));
  const [sessions, schedule] = await Promise.all([
    db.select<{ id: number; date: Day; name: string; short_name: string; summary: string; finished_at: string | null; done: number; total: number }>(
      `SELECT s.id, s.date, s.name, s.short_name, s.summary, s.finished_at, COUNT(g.ticked_at) AS done, COUNT(g.id) AS total
       FROM gym_session s LEFT JOIN gym_session_exercise e ON e.session_id = s.id LEFT JOIN gym_set g ON g.session_exercise_id = e.id
       WHERE s.date BETWEEN ? AND ? GROUP BY s.id`, [monday, addDays(monday, 6)]),
    db.select<{ weekday: number; name: string; short_name: string; total: number }>(
      `SELECT c.weekday, w.name, w.short_name, (SELECT SUM(sets) FROM workout_exercise x WHERE x.workout_id = w.id) AS total
       FROM workout_schedule c JOIN workout w ON w.id = c.workout_id`),
  ]);
  const week = Array.from({ length: 7 }, (_, i): GymDay => {
    const day = addDays(monday, i);
    const date = fromDay(day);
    const isToday = day === today;
    const session = sessions.find((s) => s.date === day);
    if (session) {
      const status = session.finished_at ? "done" : isToday ? "now" : "open";
      return { date, isToday, status, short: session.short_name, workoutName: session.name, setsDone: session.done, setsTotal: session.total };
    }
    const planned = day > today ? schedule.find((s) => s.weekday === i + 1) : undefined;
    if (planned) return { date, isToday, status: "planned", short: planned.short_name, workoutName: planned.name, setsDone: 0, setsTotal: planned.total };
    return { date, isToday, status: "rest", short: "Rust", workoutName: null, setsDone: 0, setsTotal: 0 };
  });
  const session = sessions.find((s) => s.date === today);
  return {
    week,
    session: session ? { id: session.id, name: session.name, summary: session.summary, finished: session.finished_at !== null } : null,
    groups: session ? await loadGroups(db, session.id) : [],
    sessionXp,
  };
}

export const tickSet = (db: Db, setId: number, done: boolean) =>
  db.execute("UPDATE gym_set SET ticked_at = ? WHERE id = ?", [done ? new Date().toISOString() : null, setId]);

export const logSetValue = (db: Db, setId: number, value: string) => db.execute("UPDATE gym_set SET logged_value = ? WHERE id = ?", [value, setId]);

/** Finishing awards XP; turning a session back into a draft takes it away again. */
export const setSessionFinished = (db: Db, sessionId: number, finished: boolean) =>
  db.execute("UPDATE gym_session SET finished_at = ? WHERE id = ?", [finished ? new Date().toISOString() : null, sessionId]);
