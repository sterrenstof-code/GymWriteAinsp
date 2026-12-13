import { content, demo, type WorkoutKey } from "../fixtures/content";
import { addDays, fromDay, type Day } from "../lib/day";
import { insert, type Db } from "./db";
import { createSession } from "./gym";
import { createDocument, saveBody } from "./writing";

const TABLES = ["board_block", "board", "track", "copywork_passage", "copywork_source", "writing_goal", "writing_log", "document", "folder", "gym_set", "gym_session_exercise", "gym_session", "gym_plan", "workout_schedule", "workout_exercise", "workout", "exercise", "plan_block"];

/** Fills an empty database on first launch. The marker comes last, so a half-finished seed starts over. */
export async function seedIfNeeded(db: Db, today: Day, withDemo: boolean) {
  const [marker] = await db.select<{ value: string }>("SELECT value FROM app_meta WHERE key = 'seeded_on'");
  if (marker) return;
  for (const table of TABLES) await db.execute(`DELETE FROM ${table}`);

  for (const b of content.plan) await insert(db, "plan_block", { kind: b.kind, name: b.name, start_minute: b.start, end_minute: b.end, intensity: b.intensity });

  const exerciseIds = new Map<string, number>();
  for (const [key, e] of Object.entries(content.exercises)) {
    exerciseIds.set(key, await insert(db, "exercise", { name: e.name, instruction: e.instruction, level: e.level, max_level: e.maxLevel, unit: e.unit }));
  }
  const workoutIds = new Map<string, number>();
  for (const [key, w] of Object.entries(content.workouts)) {
    const id = await insert(db, "workout", { name: w.name, short_name: w.shortName, summary: w.summary, alternates: content.alternating.includes(key as WorkoutKey) ? 1 : 0 });
    workoutIds.set(key, id);
    for (const [position, x] of w.exercises.entries()) {
      const group = content.groups[x.group];
      await insert(db, "workout_exercise", { workout_id: id, exercise_id: exerciseIds.get(x.exercise)!, position, group_label: group.label, group_subtitle: group.subtitle, sets: x.sets, target: x.target });
    }
  }
  for (const [weekday, key] of Object.entries(content.schedule)) await insert(db, "workout_schedule", { weekday: Number(weekday), workout_id: key === "alternate" ? null : workoutIds.get(key)! });

  const folderIds = new Map<string, number>();
  for (const [position, name] of content.folders.entries()) folderIds.set(name, await insert(db, "folder", { name, position }));
  // Far in the past, so every day in the history has a goal.
  await insert(db, "writing_goal", { valid_from: "2000-01-01", words: content.goalWords });

  const now = new Date().toISOString();
  const { copywork } = content;
  const sourceId = await insert(db, "copywork_source", { title: copywork.title, author: copywork.author, total_passages: copywork.totalPassages, passages_before: withDemo ? copywork.passagesBefore : 0 });
  for (const [position, p] of copywork.passages.entries()) {
    await insert(db, "copywork_passage", { source_id: sourceId, position, chapter: p.chapter, text: p.text, typed: withDemo && position === 0 ? demo.copyworkTyped : "", updated_at: now });
  }
  const trackId = await insert(db, "track", { title: content.track.title, duration_seconds: content.track.duration, position_seconds: withDemo ? content.track.position : 0 });

  const post = fromDay(addDays(today, demo.board.postInDays));
  post.setHours(demo.board.postHour, demo.board.postMinute);
  const boardId = await insert(db, "board", { number: demo.board.number, title: demo.board.title, post_at: post.toISOString(), track_id: trackId });
  for (const [position, b] of demo.board.blocks.entries()) {
    await insert(db, "board_block", {
      board_id: boardId, position, type: b.content.type, x: b.x, y: b.y, width: b.width, height: b.height, name: b.name,
      type_label: b.typeLabel, role: b.role, phase: b.phase, done: b.done ? 1 : 0, content: JSON.stringify(b.content),
    });
  }

  if (withDemo) await seedHistory(db, today, workoutIds, folderIds);
  await insert(db, "app_meta", { key: "seeded_on", value: today });
}

async function seedHistory(db: Db, today: Day, workoutIds: Map<string, number>, folderIds: Map<string, number>) {
  for (const { day, workout } of demo.finishedSessions) {
    const date = addDays(today, day);
    const id = await createSession(db, date, workoutIds.get(workout)!);
    const at = fromDay(date).toISOString();
    await db.execute("UPDATE gym_set SET ticked_at = ? WHERE session_exercise_id IN (SELECT id FROM gym_session_exercise WHERE session_id = ?)", [at, id]);
    await db.execute("UPDATE gym_session SET finished_at = ? WHERE id = ?", [at, id]);
  }

  const todayId = await createSession(db, today, workoutIds.get(demo.today.workout)!);
  for (const [key, values] of Object.entries(demo.today.logged)) {
    const name = content.exercises[key as keyof typeof content.exercises].name;
    for (const [i, value] of values.entries()) {
      await db.execute(
        "UPDATE gym_set SET logged_value = ?, ticked_at = ? WHERE number = ? AND session_exercise_id = (SELECT id FROM gym_session_exercise WHERE session_id = ? AND name = ?)",
        [value, new Date().toISOString(), i + 1, todayId, name]);
    }
  }

  for (const [i, words] of demo.wordsPerDay.entries()) await insert(db, "writing_log", { date: addDays(today, i - demo.wordsPerDay.length), start_words: 0, words });
  await insert(db, "writing_log", { date: today, start_words: 0, words: demo.otherWordsToday });
  for (const d of demo.documents) {
    const date = addDays(today, d.day);
    const id = await createDocument(db, date, folderIds.get(d.folder)!, d.title);
    // Only today's document counts here; the totals of earlier days are set above.
    if (d.day === 0) await saveBody(db, date, id, d.body, 0);
    else await db.execute("UPDATE document SET body = ?, updated_at = ? WHERE id = ?", [d.body, fromDay(date).toISOString(), id]);
  }
  for (const b of demo.readyBoards) await insert(db, "board", { number: b.number, title: b.title, ready_on: addDays(today, b.day) });
}
