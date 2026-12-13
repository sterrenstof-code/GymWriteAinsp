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

type Planned = { workoutId: number | null; source: "session" | "plan" | "schedule" };

/**
 * What each day from today up to and including `until` has, in order. Sessions win over the user's
 * own plan, which wins over the weekly template. On an "alternate" day the template picks the
 * alternating workout after the last one before it, so Sessie A and B always take turns.
 */
async function planAhead(db: Db, today: Day, until: Day): Promise<Map<Day, Planned>> {
  const [sessions, plans, schedule, alternating] = await Promise.all([
    db.select<{ date: Day; workout_id: number | null }>("SELECT date, workout_id FROM gym_session WHERE date >= ? AND date <= ?", [today, until]),
    db.select<{ date: Day; workout_id: number | null }>("SELECT date, workout_id FROM gym_plan WHERE date >= ? AND date <= ?", [today, until]),
    db.select<{ weekday: number; workout_id: number | null }>("SELECT weekday, workout_id FROM workout_schedule"),
    db.select<{ id: number }>("SELECT id FROM workout WHERE alternates = 1 ORDER BY id"),
  ]);
  const turns = alternating.map((w) => w.id);
  const [previous] = turns.length
    ? await db.select<{ workout_id: number }>(
      `SELECT workout_id FROM gym_session WHERE date < ? AND workout_id IN (${turns.map(() => "?").join(", ")}) ORDER BY date DESC LIMIT 1`, [today, ...turns])
    : [];
  let last = previous?.workout_id ?? null;
  const result = new Map<Day, Planned>();
  for (let day = today; day <= until; day = addDays(day, 1)) {
    const session = sessions.find((s) => s.date === day);
    const plan = plans.find((p) => p.date === day);
    const template = schedule.find((s) => s.weekday === weekdayNumber(day));
    let planned: Planned;
    if (session) planned = { workoutId: session.workout_id, source: "session" };
    else if (plan) planned = { workoutId: plan.workout_id, source: "plan" };
    else if (template && template.workout_id === null) planned = { workoutId: turns.length ? turns[(turns.indexOf(last ?? -1) + 1) % turns.length] : null, source: "schedule" };
    else planned = { workoutId: template?.workout_id ?? null, source: "schedule" };
    if (planned.workoutId !== null && turns.includes(planned.workoutId)) last = planned.workoutId;
    result.set(day, planned);
  }
  return result;
}

const sessionProgress = (db: Db, date: Day) =>
  db.select<{ id: number; workout_id: number | null; sets: number; touched: number }>(
    `SELECT s.id, s.workout_id, COUNT(g.id) AS sets, COUNT(g.ticked_at) + SUM(g.logged_value <> '') + (s.finished_at IS NOT NULL) AS touched
     FROM gym_session s LEFT JOIN gym_session_exercise e ON e.session_id = s.id LEFT JOIN gym_set g ON g.session_exercise_id = e.id
     WHERE s.date = ? GROUP BY s.id`, [date]).then(([row]) => row);

/** Makes sure today has its session when the plan or the weekly template says so. */
export async function ensureTodaysSession(db: Db, today: Day) {
  const existing = await sessionProgress(db, today);
  if (existing && (existing.sets > 0 || existing.workout_id === null)) return;
  const workoutId = existing?.workout_id ?? (await planAhead(db, today, today)).get(today)?.workoutId;
  if (workoutId) await createSession(db, today, workoutId);
}

/**
 * Plans a workout, or a rest day with null, for today or a coming day. Today's session is
 * replaced as long as nothing in it was logged yet; after that it can no longer change.
 */
export async function planDay(db: Db, today: Day, date: Day, workoutId: number | null): Promise<boolean> {
  if (date < today) return false;
  if (date === today) {
    const existing = await sessionProgress(db, today);
    if (existing?.touched) return false;
    if (existing) await db.execute("DELETE FROM gym_session WHERE id = ?", [existing.id]);
  }
  await db.execute("INSERT INTO gym_plan (date, workout_id) VALUES (?, ?) ON CONFLICT (date) DO UPDATE SET workout_id = excluded.workout_id", [date, workoutId]);
  if (date === today && workoutId !== null) await createSession(db, today, workoutId);
  return true;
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

export async function loadGym(db: Db, today: Day, sessionXp: number, weekOffset = 0): Promise<GymView> {
  const monday = addDays(today, 1 - weekdayNumber(today) + 7 * weekOffset);
  const sunday = addDays(monday, 6);
  const [sessions, workouts, ahead, todays] = await Promise.all([
    db.select<{ id: number; date: Day; workout_id: number | null; name: string; short_name: string; summary: string; finished_at: string | null; done: number; total: number }>(
      `SELECT s.id, s.date, s.workout_id, s.name, s.short_name, s.summary, s.finished_at, COUNT(g.ticked_at) AS done, COUNT(g.id) AS total
       FROM gym_session s LEFT JOIN gym_session_exercise e ON e.session_id = s.id LEFT JOIN gym_set g ON g.session_exercise_id = e.id
       WHERE s.date BETWEEN ? AND ? GROUP BY s.id`, [monday, sunday]),
    db.select<{ id: number; name: string; short_name: string; total: number }>(
      "SELECT w.id, w.name, w.short_name, (SELECT SUM(sets) FROM workout_exercise x WHERE x.workout_id = w.id) AS total FROM workout w ORDER BY w.id"),
    sunday >= today ? planAhead(db, today, sunday) : Promise.resolve(new Map<Day, Planned>()),
    sessionProgress(db, today),
  ]);
  const week = Array.from({ length: 7 }, (_, i): GymDay => {
    const day = addDays(monday, i);
    const date = fromDay(day);
    const isToday = day === today;
    // Today can change until something is logged; coming days always.
    const editable = day > today || (isToday && !todays?.touched);
    const session = sessions.find((s) => s.date === day);
    if (session) {
      const status = session.finished_at ? "done" : isToday ? "now" : "open";
      return { date, isToday, status, workoutId: session.workout_id, editable, short: session.short_name, workoutName: session.name, setsDone: session.done, setsTotal: session.total };
    }
    const workout = workouts.find((w) => w.id === ahead.get(day)?.workoutId);
    if (workout) return { date, isToday, status: "planned", workoutId: workout.id, editable, short: workout.short_name, workoutName: workout.name, setsDone: 0, setsTotal: workout.total };
    return { date, isToday, status: "rest", workoutId: null, editable, short: "Rust", workoutName: null, setsDone: 0, setsTotal: 0 };
  });
  const session = await db.select<{ id: number; name: string; summary: string; finished_at: string | null }>(
    "SELECT id, name, summary, finished_at FROM gym_session WHERE date = ?", [today]).then(([row]) => row);
  return {
    weekOffset,
    week,
    workouts: workouts.map((w) => ({ id: w.id, name: w.name, short: w.short_name })),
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
