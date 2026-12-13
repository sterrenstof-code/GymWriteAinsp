import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { openDb } from "../data/db";
import { createRepository, type Repository } from "../data/repository";
import { toDay, type Day } from "../lib/day";
import type { AppView, GymSet } from "../model/views";
import { Saver } from "./saver";

/** VITE_SEED=content starts a new database without the made-up history. */
const WITH_DEMO = import.meta.env.VITE_SEED !== "content";

const samePassage = (a: AppView, b: AppView) => a.writing.copywork?.id === b.writing.copywork?.id;

/** Takes everything derived from a fresh load, but keeps text the user may be typing right now. */
function mergeDerived(current: AppView, fresh: AppView): AppView {
  const sameDocument = current.writing.document?.id === fresh.writing.document?.id;
  const { copywork } = fresh.writing;
  return {
    ...fresh,
    gym: { ...fresh.gym, groups: current.gym.session?.id === fresh.gym.session?.id ? current.gym.groups : fresh.gym.groups },
    writing: {
      ...fresh.writing,
      ...(sameDocument ? {} : { document: current.writing.document, otherWordsToday: current.writing.otherWordsToday, startWords: current.writing.startWords }),
      ...(sameDocument && current.writing.document && fresh.writing.document
        ? { document: { ...fresh.writing.document, title: current.writing.document.title, body: current.writing.document.body } }
        : {}),
      copywork: copywork && current.writing.copywork && samePassage(current, fresh) ? { ...copywork, typed: current.writing.copywork.typed } : copywork,
    },
  };
}

// One connection for the lifetime of the window, also when React mounts twice in development.
let repository: Promise<Repository> | null = null;
const getRepository = () => (repository ??= openDb().then(createRepository));

export function useAppStore(today: Day) {
  const [view, setView] = useState<AppView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const viewRef = useRef(view);
  viewRef.current = view;
  // Which week the Gym screen shows; kept across reloads until the user moves.
  const gymWeekOffset = useRef(0);

  const saver = useMemo(() => new Saver((error) => {
    if (error) console.error("Save failed", error);
    setSaveFailed(error !== null);
  }), []);

  const patch = useCallback((change: (v: AppView) => AppView) => setView((v) => (v ? change(v) : v)), []);

  const refresh = useCallback(async (day: Day) => {
    const fresh = await saver.run(async () => (await getRepository()).loadApp(day, { withDemo: WITH_DEMO, documentId: viewRef.current?.writing.document?.id, gymWeekOffset: gymWeekOffset.current }));
    setView((current) => (current && toDay(current.today) === day ? mergeDerived(current, fresh) : fresh));
  }, [saver]);

  const fail = useCallback((error: unknown) => {
    console.error("Load failed", error);
    setLoadError(error instanceof Error ? error.message : String(error));
  }, []);

  // First load, and again when the clock passes midnight.
  useEffect(() => {
    saver.flush().then(() => refresh(today)).catch(fail);
  }, [today, refresh, saver, fail]);

  // Nothing typed may be lost when the window loses focus or closes.
  useEffect(() => {
    const flush = () => void saver.flush();
    // Cmd is pressed just before Cmd+Q and Cmd+W.
    const onKey = (e: KeyboardEvent) => e.key === "Meta" && flush();
    window.addEventListener("blur", flush);
    window.addEventListener("keydown", onKey);
    let stop: (() => void) | undefined;
    let unmounted = false;
    if ("__TAURI_INTERNALS__" in window) {
      void import("@tauri-apps/api/window").then(async ({ getCurrentWindow }) => {
        const unlisten = await getCurrentWindow().onCloseRequested(() => saver.flush());
        if (unmounted) unlisten();
        else stop = unlisten;
      });
    }
    return () => {
      unmounted = true;
      window.removeEventListener("blur", flush);
      window.removeEventListener("keydown", onKey);
      stop?.();
    };
  }, [saver]);

  const actions = useMemo(() => {
    const write = async (task: (repo: Repository) => Promise<unknown>) => {
      await saver.save(async () => task(await getRepository()));
      await refresh(today).catch(fail);
    };
    const writeSoon = (key: string, task: (repo: Repository) => Promise<unknown>) =>
      saver.saveSoon(key, async () => {
        await task(await getRepository());
        // Queued behind this write, so XP and word counts follow the saved text.
        void refresh(today).catch(fail);
      });
    const patchSet = (id: number, change: Partial<GymSet>) =>
      patch((v) => ({
        ...v,
        gym: { ...v.gym, groups: v.gym.groups.map((g) => ({ ...g, exercises: g.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => (s.id === id ? { ...s, ...change } : s)) })) })) },
      }));

    const openDocument = async (id: number) => {
      await saver.flush();
      const fresh = await saver.run(async () => (await getRepository()).loadApp(today, { documentId: id }));
      patch((v) => ({ ...v, writing: { ...fresh.writing, copywork: v.writing.copywork } }));
    };

    return {
      flush: () => saver.flush(),
      tickSet: (id: number, done: boolean) => {
        patchSet(id, { done });
        void saver.flush();
        return write((r) => r.tickSet(id, done));
      },
      logSetValue: (id: number, value: string) => {
        patchSet(id, { value });
        writeSoon(`set-${id}`, (r) => r.logSetValue(id, value));
      },
      setSessionFinished: (finished: boolean) => {
        const session = viewRef.current?.gym.session;
        return session ? write((r) => r.setSessionFinished(session.id, finished)) : Promise.resolve();
      },
      setBody: (body: string) => {
        const { document, startWords } = viewRef.current!.writing;
        if (!document) return;
        patch((v) => ({ ...v, writing: { ...v.writing, document: { ...document, title: v.writing.document!.title, body } } }));
        writeSoon(`body-${document.id}`, (r) => r.saveBody(today, document.id, body, startWords));
      },
      setTitle: (title: string) => {
        const { document } = viewRef.current!.writing;
        if (!document) return;
        patch((v) => ({ ...v, writing: { ...v.writing, document: { ...v.writing.document!, title } } }));
        writeSoon(`title-${document.id}`, (r) => r.saveTitle(document.id, title));
      },
      openDocument: (id: number) => openDocument(id).catch(fail),
      createDocument: (folderId: number) =>
        saver.run(async () => (await getRepository()).createDocument(today, folderId, "")).then(openDocument).catch(fail),
      setCopywork: (typed: string) => {
        const { copywork } = viewRef.current!.writing;
        if (!copywork) return;
        patch((v) => ({ ...v, writing: { ...v.writing, copywork: { ...copywork, typed } } }));
        writeSoon(`copywork-${copywork.id}`, (r) => r.saveCopywork(today, copywork.id, typed));
      },
      showGymWeek: (offset: number) => {
        gymWeekOffset.current = offset;
        return refresh(today).catch(fail);
      },
      planGymDay: (date: Date, workoutId: number | null) => write((r) => r.planDay(today, toDay(date), workoutId)),
      setBoardReady: (ready: boolean) => {
        const { board } = viewRef.current!;
        return board ? write((r) => r.setBoardReady(board.id, ready ? today : null)) : Promise.resolve();
      },
    };
  }, [today, patch, refresh, saver, fail]);

  return { view, loadError, saveFailed, actions };
}
