/** The one door between the UI and the database. Screens and the store only see this file. */
import { rules } from "../fixtures/rules";
import { fromDay, type Day } from "../lib/day";
import type { AppView, HomeView, PlanBlockId, ProfileView } from "../model/views";
import * as ainsp from "./ainsp";
import type { Db } from "./db";
import * as gym from "./gym";
import { deriveProfile, loadActivity } from "./profile";
import { seedIfNeeded } from "./seed";
import * as writing from "./writing";

export function createRepository(db: Db) {
  const loadProfile = async (today: Day): Promise<ProfileView> => deriveProfile(await loadActivity(db), today, rules);

  return {
    /** Seeds on first launch, creates today's session if one is planned, and loads every screen. */
    async loadApp(today: Day, options: { withDemo?: boolean; documentId?: number; gymWeekOffset?: number } = {}): Promise<AppView> {
      await seedIfNeeded(db, today, options.withDemo ?? true);
      await gym.ensureTodaysSession(db, today);
      const [profile, gymView, writingView, board, blocks, [passage]] = await Promise.all([
        loadProfile(today),
        gym.loadGym(db, today, rules.xp.gymSession, options.gymWeekOffset),
        writing.loadWriting(db, today, options.documentId),
        ainsp.loadBoard(db),
        db.select<{ kind: PlanBlockId; name: string; start_minute: number; end_minute: number; intensity: number }>("SELECT * FROM plan_block ORDER BY start_minute"),
        db.select<{ n: number }>("SELECT COUNT(*) AS n FROM copywork_passage WHERE completed_on = ?", [today]),
      ]);
      const home: HomeView = {
        // A rest day has no gym block.
        blocks: blocks
          .filter((b) => b.kind !== "gym" || gymView.session)
          .map((b) => ({ id: b.kind, name: b.name, start: b.start_minute / 60, end: b.end_minute / 60, intensity: b.intensity })),
        copyworkDone: passage.n > 0,
      };
      return { today: fromDay(today), profile, home, gym: gymView, writing: writingView, board };
    },

    tickSet: (setId: number, done: boolean) => gym.tickSet(db, setId, done),
    logSetValue: (setId: number, value: string) => gym.logSetValue(db, setId, value),
    /** Returns false when the day can no longer change: it is past, or today's session was already started. */
    planDay: (today: Day, date: Day, workoutId: number | null) => gym.planDay(db, today, date, workoutId),
    setSessionFinished: (sessionId: number, finished: boolean) => gym.setSessionFinished(db, sessionId, finished),

    saveBody: (today: Day, documentId: number, body: string, startWords: number) => writing.saveBody(db, today, documentId, body, startWords),
    saveTitle: (documentId: number, title: string) => writing.saveTitle(db, documentId, title),
    createDocument: (today: Day, folderId: number, title: string) => writing.createDocument(db, today, folderId, title),
    saveCopywork: (today: Day, passageId: number, typed: string) => writing.saveCopywork(db, today, passageId, typed),

    updateBlock: (blockId: number, patch: ainsp.BlockPatch) => ainsp.updateBlock(db, blockId, patch),
    selectTrack: (boardId: number, trackId: number | null) => ainsp.selectTrack(db, boardId, trackId),
    setBoardReady: (boardId: number, readyOn: Day | null) => ainsp.setBoardReady(db, boardId, readyOn),
  };
}

export type Repository = ReturnType<typeof createRepository>;
