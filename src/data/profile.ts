import type { Rules } from "../fixtures/rules";
import { addDays, type Day } from "../lib/day";
import type { ProfileView } from "../model/views";
import type { Db } from "./db";

/** Everything XP and streak are derived from. */
export type Activity = {
  finishedSessions: { date: Day; setsDone: number; setsTotal: number }[];
  writingDays: { date: Day; words: number; goal: number }[];
  completedPassages: { date: Day }[];
  readyBoards: { date: Day }[];
};

export const sessionXp = (setsDone: number, setsTotal: number, full: number) => (setsTotal ? Math.round((full * setsDone) / setsTotal) : 0);

export function deriveProfile(activity: Activity, today: Day, rules: Rules): ProfileView {
  const goalDays = activity.writingDays.filter((d) => d.words >= d.goal);
  const xp =
    activity.finishedSessions.reduce((sum, s) => sum + sessionXp(s.setsDone, s.setsTotal, rules.xp.gymSession), 0) +
    goalDays.length * rules.xp.writingGoal +
    activity.completedPassages.length * rules.xp.copyworkPassage +
    activity.readyBoards.length * rules.xp.boardReady;

  const maxLevel = rules.levels.length;
  const level = Math.max(1, rules.levels.filter((needed) => xp >= needed).length);
  const nextLevelXp = level < maxLevel ? rules.levels[level] : null;

  // A day counts when at least one of the three parts was completed.
  const active = new Set([...activity.finishedSessions, ...goalDays, ...activity.completedPassages, ...activity.readyBoards].map((a) => a.date));
  // Today only adds to the streak; until it is done it does not break it.
  let streakDays = active.has(today) ? 1 : 0;
  for (let day = addDays(today, -1); active.has(day); day = addDays(day, -1)) streakDays++;

  return {
    xp,
    level,
    maxLevel,
    nextLevelXp,
    // Share of the total needed for the next level, as in the design (2.480 of 3.000 = 83%).
    progressPct: nextLevelXp === null ? 100 : Math.min(99, Math.round((xp / nextLevelXp) * 100)),
    unlock: nextLevelXp === null ? null : (rules.unlocks[level + 1] ?? null),
    streakDays,
    last14Days: Array.from({ length: 14 }, (_, i) => active.has(addDays(today, i - 13))),
  };
}

export const WRITING_DAYS_SQL = `
  SELECT date, SUM(MAX(0, words - start_words)) AS words,
    (SELECT g.words FROM writing_goal g WHERE g.valid_from <= writing_log.date ORDER BY g.valid_from DESC LIMIT 1) AS goal
  FROM writing_log GROUP BY date`;

export async function loadActivity(db: Db): Promise<Activity> {
  const [finishedSessions, writingDays, completedPassages, readyBoards] = await Promise.all([
    db.select<Activity["finishedSessions"][number]>(`
      SELECT s.date, COUNT(gs.ticked_at) AS setsDone, COUNT(gs.id) AS setsTotal
      FROM gym_session s JOIN gym_session_exercise e ON e.session_id = s.id JOIN gym_set gs ON gs.session_exercise_id = e.id
      WHERE s.finished_at IS NOT NULL GROUP BY s.id`),
    db.select<Activity["writingDays"][number]>(WRITING_DAYS_SQL),
    db.select<{ date: Day }>("SELECT completed_on AS date FROM copywork_passage WHERE completed_on IS NOT NULL"),
    db.select<{ date: Day }>("SELECT ready_on AS date FROM board WHERE ready_on IS NOT NULL"),
  ]);
  return { finishedSessions, writingDays, completedPassages, readyBoards };
}
