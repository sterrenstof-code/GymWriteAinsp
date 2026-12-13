import { addDays, fromDay, type Day } from "../lib/day";
import { countWords, dayMonth } from "../lib/format";
import type { CopyworkView, DocumentView, FolderView, WritingView } from "../model/views";
import { insert, type Db } from "./db";
import { WRITING_DAYS_SQL } from "./profile";

async function loadFolders(db: Db): Promise<FolderView[]> {
  const [folders, documents] = await Promise.all([
    db.select<{ id: number; name: string }>("SELECT id, name FROM folder ORDER BY position"),
    db.select<{ id: number; folder_id: number; title: string; created_on: Day }>("SELECT id, folder_id, title, created_on FROM document ORDER BY created_on DESC, id DESC"),
  ]);
  return folders.map((f) => ({
    ...f,
    documents: documents.filter((d) => d.folder_id === f.id).map((d) => ({ id: d.id, title: d.title, label: dayMonth(fromDay(d.created_on)) })),
  }));
}

export async function loadDocument(db: Db, id: number): Promise<DocumentView | null> {
  const [d] = await db.select<{ id: number; folder_id: number; folder: string; title: string; body: string; created_on: Day; updated_at: string }>(
    "SELECT d.id, d.folder_id, f.name AS folder, d.title, d.body, d.created_on, d.updated_at FROM document d JOIN folder f ON f.id = d.folder_id WHERE d.id = ?", [id]);
  return d ? { id: d.id, folderId: d.folder_id, folderName: d.folder, title: d.title, body: d.body, date: fromDay(d.created_on), savedAt: new Date(d.updated_at) } : null;
}

/** Words written on a day in every document except the given one. */
export async function otherWords(db: Db, day: Day, documentId: number | null) {
  const [row] = await db.select<{ words: number | null }>(
    "SELECT SUM(MAX(0, words - start_words)) AS words FROM writing_log WHERE date = ? AND document_id IS NOT ?", [day, documentId]);
  return row.words ?? 0;
}

/** Word count of the document when today's writing in it began. */
export async function startWords(db: Db, day: Day, document: DocumentView) {
  const [row] = await db.select<{ start_words: number }>("SELECT start_words FROM writing_log WHERE date = ? AND document_id = ?", [day, document.id]);
  return row?.start_words ?? countWords(document.body);
}

async function loadCopywork(db: Db): Promise<CopyworkView | null> {
  const [source] = await db.select<{ id: number; title: string; author: string; total_passages: number; passages_before: number }>("SELECT * FROM copywork_source ORDER BY id LIMIT 1");
  if (!source) return null;
  const passages = await db.select<{ id: number; chapter: string; text: string; typed: string; updated_at: string; completed_on: Day | null }>(
    "SELECT id, chapter, text, typed, updated_at, completed_on FROM copywork_passage WHERE source_id = ? ORDER BY position", [source.id]);
  const current = passages.find((p) => !p.completed_on) ?? passages.at(-1);
  if (!current) return null;
  const copied = source.passages_before + passages.filter((p) => p.completed_on).length;
  return {
    id: current.id, title: source.title, byline: `${source.author} · ${current.chapter}`, source: current.text, typed: current.typed,
    completedOn: current.completed_on, bookPct: Math.min(100, Math.round((copied / source.total_passages) * 100)), savedAt: new Date(current.updated_at),
  };
}

export async function loadWriting(db: Db, today: Day, documentId?: number): Promise<WritingView> {
  const [folders, copywork, days, [goal], [latest]] = await Promise.all([
    loadFolders(db),
    loadCopywork(db),
    db.select<{ date: Day; words: number }>(WRITING_DAYS_SQL),
    db.select<{ words: number }>("SELECT words FROM writing_goal WHERE valid_from <= ? ORDER BY valid_from DESC LIMIT 1", [today]),
    db.select<{ id: number }>("SELECT id FROM document ORDER BY updated_at DESC, id DESC LIMIT 1"),
  ]);
  const openId = documentId ?? latest?.id;
  const document = openId === undefined ? null : await loadDocument(db, openId);
  const words = new Map(days.map((d) => [d.date, d.words]));
  return {
    folders,
    document,
    copywork,
    goalWords: goal.words,
    history: Array.from({ length: 13 }, (_, i) => words.get(addDays(today, i - 13)) ?? 0),
    otherWordsToday: await otherWords(db, today, document?.id ?? null),
    startWords: document ? await startWords(db, today, document) : 0,
  };
}

/** Saves the text and the day's word count. `start` is the word count before today's first edit. */
export async function saveBody(db: Db, today: Day, documentId: number, body: string, start: number): Promise<Date> {
  const savedAt = new Date();
  await db.execute("UPDATE document SET body = ?, updated_at = ? WHERE id = ?", [body, savedAt.toISOString(), documentId]);
  await db.execute(
    `INSERT INTO writing_log (date, document_id, start_words, words) VALUES (?, ?, ?, ?)
     ON CONFLICT (date, document_id) DO UPDATE SET words = excluded.words`, [today, documentId, start, countWords(body)]);
  return savedAt;
}

export async function saveTitle(db: Db, documentId: number, title: string): Promise<Date> {
  const savedAt = new Date();
  await db.execute("UPDATE document SET title = ?, updated_at = ? WHERE id = ?", [title, savedAt.toISOString(), documentId]);
  return savedAt;
}

export const createDocument = (db: Db, today: Day, folderId: number, title: string) =>
  insert(db, "document", { folder_id: folderId, title, created_on: today, updated_at: new Date().toISOString() });

/** Saves the typed text. The first time it matches the passage exactly, the passage is complete for good. */
export async function saveCopywork(db: Db, today: Day, passageId: number, typed: string): Promise<Date> {
  const savedAt = new Date();
  await db.execute(
    "UPDATE copywork_passage SET typed = ?, updated_at = ?, completed_on = CASE WHEN completed_on IS NULL AND text = ? THEN ? ELSE completed_on END WHERE id = ?",
    [typed, savedAt.toISOString(), typed.trimEnd(), today, passageId]);
  return savedAt;
}
