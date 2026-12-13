import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { deriveProfile } from "../src/data/profile";
import { createRepository, type Repository } from "../src/data/repository";
import { rules } from "../src/fixtures/rules";
import { addDays } from "../src/lib/day";
import { countWords } from "../src/lib/format";
import { openTestDb } from "./testDb";

const TODAY = "2026-12-13";
const allSets = (view: Awaited<ReturnType<Repository["loadApp"]>>) => view.gym.groups.flatMap((g) => g.exercises.flatMap((e) => e.sets));

let repo: Repository;
beforeEach(() => { repo = createRepository(openTestDb()); });

describe("first launch", () => {
  it("shows the profile from the design, derived from seeded activity", async () => {
    const { profile } = await repo.loadApp(TODAY);
    expect(profile).toMatchObject({ xp: 2480, level: 7, maxLevel: 20, nextLevelXp: 3000, progressPct: 83, streakDays: 12, unlock: "de strikte pull-up" });
    expect(profile.last14Days).toEqual([false, ...Array(12).fill(true), false]);
  });

  it("fills every screen and seeds only once", async () => {
    await repo.loadApp(TODAY);
    const view = await repo.loadApp(TODAY);
    expect(view.gym.week.map((d) => [d.short, d.status, d.setsTotal])).toEqual([
      ["Sessie A", "done", 27], ["Rust", "rest", 0], ["Sessie B", "done", 24], ["Rust", "rest", 0], ["Sprint", "done", 12], ["Rust", "rest", 0], ["Sessie A", "now", 27],
    ]);
    expect(allSets(view).filter((s) => s.done)).toHaveLength(10);
    expect(view.writing.document?.title).toBe("Ochtendlicht");
    expect(view.writing.history).toEqual([0, 610, 640, 580, 720, 600, 615, 690, 605, 750, 620, 640, 660]);
    expect(view.writing.otherWordsToday).toBe(372);
    expect(view.writing.copywork?.bookPct).toBe(34);
    expect(view.board?.blocks).toHaveLength(8);
    expect(view.board?.blocks.filter((b) => b.done)).toHaveLength(5);
    expect(view.home.blocks).toHaveLength(5);
  });

  it("starts at zero without the demo history", async () => {
    const view = await repo.loadApp(TODAY, { withDemo: false });
    expect(view.profile).toMatchObject({ xp: 0, level: 1, streakDays: 0 });
    expect(view.writing.document).toBeNull();
    // Sunday is a rest day in the template; the first alternate day starts with Sessie A.
    expect(view.gym.session).toBeNull();
    expect((await repo.loadApp(addDays(TODAY, 1), { withDemo: false })).gym.session?.name).toBe("Sessie A");
  });

  it("starts over after an interrupted seed", async () => {
    const db = openTestDb();
    let calls = 0;
    const failing = { ...db, execute: (sql: string, p?: (string | number | null)[]) => (++calls === 60 ? Promise.reject(new Error("crash")) : db.execute(sql, p)) };
    await expect(createRepository(failing).loadApp(TODAY)).rejects.toThrow("crash");
    expect((await createRepository(db).loadApp(TODAY)).profile.xp).toBe(2480);
  });
});

describe("gym", () => {
  it("awards XP for a finished session by share of ticked sets, and takes it back for a draft", async () => {
    const view = await repo.loadApp(TODAY);
    await repo.setSessionFinished(view.gym.session!.id, true);
    let after = await repo.loadApp(TODAY);
    expect(after.profile.xp).toBe(2480 + 44);
    expect(after.profile.streakDays).toBe(13);
    for (const s of allSets(view)) await repo.tickSet(s.id, true);
    after = await repo.loadApp(TODAY);
    expect(after.profile.xp).toBe(2600);
    await repo.setSessionFinished(view.gym.session!.id, false);
    expect((await repo.loadApp(TODAY)).profile.xp).toBe(2480);
  });

  it("plans the next days so the same workout never comes twice in a row", async () => {
    await repo.loadApp(TODAY);
    const monday = await repo.loadApp(addDays(TODAY, 1));
    // Sunday was Sessie A, so Monday is B, then A, sprint, B.
    expect(monday.gym.session?.name).toBe("Sessie B");
    expect(monday.gym.week.map((d) => [d.status, d.short])).toEqual([
      ["now", "Sessie B"], ["rest", "Rust"], ["planned", "Sessie A"], ["rest", "Rust"], ["planned", "Sprint"], ["planned", "Sessie B"], ["rest", "Rust"],
    ]);
    const tuesday = await repo.loadApp(addDays(TODAY, 2));
    expect(tuesday.gym.session).toBeNull();
    expect(tuesday.gym.week[0].status).toBe("open");
    expect(tuesday.home.blocks.map((b) => b.id)).not.toContain("gym");
    const later = await repo.loadApp(addDays(TODAY, 2), { gymWeekOffset: 1 });
    expect(later.gym.week.filter((d) => d.status === "planned").map((d) => d.short)).toEqual(["Sessie A", "Sessie B", "Sprint", "Sessie A"]);
  });

  it("lets the user plan coming days and today until it is started", async () => {
    const view = await repo.loadApp(TODAY, { gymWeekOffset: 1 });
    const [a, b, sprint] = view.gym.workouts;
    const wednesday = addDays(TODAY, 3);
    expect(await repo.planDay(TODAY, wednesday, b.id)).toBe(true);
    let next = (await repo.loadApp(TODAY, { gymWeekOffset: 1 })).gym.week;
    // Wednesday is now B, so Saturday switches to A to keep the turns.
    expect(next.map((d) => d.short)).toEqual(["Sessie B", "Rust", "Sessie B", "Rust", "Sprint", "Sessie A", "Rust"]);
    await repo.planDay(TODAY, addDays(TODAY, 1), null);
    await repo.planDay(TODAY, addDays(TODAY, 2), sprint.id);
    next = (await repo.loadApp(TODAY, { gymWeekOffset: 1 })).gym.week;
    expect(next.slice(0, 2).map((d) => d.short)).toEqual(["Rust", "Sprint"]);
    expect(next.every((d) => d.editable)).toBe(true);

    // Today already has logged sets, so it stays.
    expect(view.gym.week).toHaveLength(7);
    expect(await repo.planDay(TODAY, TODAY, b.id)).toBe(false);
    expect(await repo.planDay(TODAY, addDays(TODAY, -1), a.id)).toBe(false);
    const thisWeek = await repo.loadApp(TODAY);
    expect(thisWeek.gym.week[6]).toMatchObject({ short: "Sessie A", editable: false });
    expect(thisWeek.gym.week[5].editable).toBe(false);
  });

  it("replaces today's session while nothing is logged", async () => {
    const tomorrow = addDays(TODAY, 1);
    await repo.loadApp(TODAY);
    const before = await repo.loadApp(tomorrow);
    const sprint = before.gym.workouts.find((w) => w.short === "Sprint")!;
    expect(before.gym.week[0].editable).toBe(true);
    expect(await repo.planDay(tomorrow, tomorrow, sprint.id)).toBe(true);
    const after = await repo.loadApp(tomorrow);
    expect(after.gym.session?.name).toBe("Sprintdag");
    expect(allSets(after)).toHaveLength(12);
    await repo.planDay(tomorrow, tomorrow, null);
    const rest = await repo.loadApp(tomorrow);
    expect(rest.gym.session).toBeNull();
    expect(rest.gym.week[0]).toMatchObject({ status: "rest", editable: true });
  });
});

describe("writing", () => {
  it("counts words written today against the goal and awards XP when it is met", async () => {
    const { writing } = await repo.loadApp(TODAY);
    const doc = writing.document!;
    const longer = `${doc.body} ${"woord ".repeat(121)}`;
    await repo.saveBody(TODAY, doc.id, longer, writing.startWords);
    const after = await repo.loadApp(TODAY);
    expect(after.writing.document?.body).toBe(longer);
    expect(after.writing.otherWordsToday + countWords(longer)).toBe(600);
    expect(after.profile.xp).toBe(2540);
  });

  it("only counts what is added today to an older document", async () => {
    const before = await repo.loadApp(TODAY);
    const old = before.writing.folders[0].documents.find((d) => d.title === "Rustdag")!;
    const view = await repo.loadApp(TODAY, { documentId: old.id });
    const start = view.writing.startWords;
    await repo.saveBody(TODAY, old.id, `${view.writing.document!.body} drie woorden erbij`, start);
    const after = await repo.loadApp(TODAY, { documentId: old.id });
    expect(after.writing.startWords).toBe(start);
    const other = await repo.loadApp(TODAY, { documentId: before.writing.document!.id });
    expect(other.writing.otherWordsToday).toBe(375);
    await repo.saveBody(TODAY, old.id, "", start);
    expect((await repo.loadApp(TODAY, { documentId: before.writing.document!.id })).writing.otherWordsToday).toBe(372);
  });

  it("creates and renames documents", async () => {
    const { writing } = await repo.loadApp(TODAY);
    const id = await repo.createDocument(TODAY, writing.folders[1].id, "Naamloos");
    await repo.saveTitle(id, "Het begin");
    expect((await repo.loadApp(TODAY)).writing.folders[1].documents).toEqual([{ id, title: "Het begin", label: "13 dec" }]);
  });

  it("completes a passage once, on an exact match", async () => {
    const { writing } = await repo.loadApp(TODAY);
    const passage = writing.copywork!;
    await repo.saveCopywork(TODAY, passage.id, passage.source.slice(0, -1));
    expect((await repo.loadApp(TODAY)).writing.copywork?.completedOn).toBeNull();
    await repo.saveCopywork(TODAY, passage.id, `${passage.source}\n`);
    await repo.saveCopywork(addDays(TODAY, 1), passage.id, "opnieuw");
    const after = await repo.loadApp(TODAY);
    expect(after.writing.copywork).toMatchObject({ completedOn: TODAY, bookPct: 36, typed: "opnieuw" });
    expect(after.home.copyworkDone).toBe(true);
    expect(after.profile.xp).toBe(2500);
  });
});

describe("ainsp", () => {
  it("stores blocks, the selected track and readiness", async () => {
    const { board } = await repo.loadApp(TODAY);
    await repo.updateBlock(board!.blocks[4].id, { x: 10, height: 99, done: false, content: { type: "title", text: "Nieuw", subtitle: "sub" } });
    await repo.selectTrack(board!.id, null);
    await repo.setBoardReady(board!.id, TODAY);
    const after = await repo.loadApp(TODAY);
    expect(after.board!.blocks[4]).toMatchObject({ x: 10, y: 446, height: 99, done: false, type: "title", text: "Nieuw" });
    expect(after.board!.track).toBeNull();
    expect(after.profile.xp).toBe(2550);
  });
});

it("keeps everything when the file is opened again", async () => {
  const path = join(mkdtempSync(join(tmpdir(), "gwa-")), "test.db");
  const first = openTestDb(path);
  const view = await createRepository(first).loadApp(TODAY);
  const set = allSets(view).find((s) => !s.done)!;
  await createRepository(first).logSetValue(set.id, "9");
  await createRepository(first).tickSet(set.id, true);
  first.close();
  const again = await createRepository(openTestDb(path, false)).loadApp(TODAY);
  expect(allSets(again).find((s) => s.id === set.id)).toMatchObject({ value: "9", done: true });
});

describe("deriveProfile", () => {
  const empty = { finishedSessions: [], writingDays: [], completedPassages: [], readyBoards: [] };
  it("breaks the streak after a missed day, not during today", () => {
    const boards = (...days: number[]) => ({ ...empty, readyBoards: days.map((d) => ({ date: addDays(TODAY, d) })) });
    expect(deriveProfile(boards(-1, -2), TODAY, rules).streakDays).toBe(2);
    expect(deriveProfile(boards(0, -1), TODAY, rules).streakDays).toBe(2);
    expect(deriveProfile(boards(-2, -3), TODAY, rules).streakDays).toBe(0);
  });
  it("handles the highest level", () => {
    const top = { ...rules, levels: [0, 10] };
    expect(deriveProfile({ ...empty, readyBoards: [{ date: TODAY }] }, TODAY, top)).toMatchObject({ level: 2, nextLevelXp: null, progressPct: 100, unlock: null });
  });
});
