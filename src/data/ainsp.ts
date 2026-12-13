import type { Day } from "../lib/day";
import type { BoardBlock, BoardView, TrackView } from "../model/views";
import type { Db, SqlValue } from "./db";
import { mediaUrl } from "./media";

/** The JSON in board_block.content. A track block plays whatever track its board has selected. */
export type BlockContent =
  | { type: "image"; caption: string; path: string | null }
  | { type: "title"; text: string; subtitle: string }
  | { type: "quote"; text: string }
  | { type: "palette"; colors: string[] }
  | { type: "track" };

type BlockRow = { id: number; type: BlockContent["type"]; x: number; y: number; width: number; height: number; name: string; type_label: string; role: string; phase: string; done: number; content: string };

async function toBlock(row: BlockRow, track: TrackView | null): Promise<BoardBlock> {
  const { type_label, done, content: json, type, ...rest } = row;
  const base = { ...rest, typeLabel: type_label, done: done === 1 };
  const content = { ...JSON.parse(json), type } as BlockContent;
  if (content.type === "image") return { ...base, type: "image", caption: content.caption, src: await mediaUrl(content.path) };
  if (content.type === "track") return { ...base, type: "track", track };
  return { ...base, ...content };
}

/** The board being worked on: the one with the highest number. */
export async function loadBoard(db: Db): Promise<BoardView | null> {
  const [board] = await db.select<{ id: number; number: number; title: string; post_at: string | null; track_id: number | null; ready_on: Day | null }>("SELECT * FROM board ORDER BY number DESC LIMIT 1");
  if (!board) return null;
  const [rows, [track]] = await Promise.all([
    db.select<BlockRow>("SELECT id, type, x, y, width, height, name, type_label, role, phase, done, content FROM board_block WHERE board_id = ? ORDER BY position", [board.id]),
    db.select<{ title: string; duration_seconds: number; position_seconds: number }>("SELECT * FROM track WHERE id = ?", [board.track_id]),
  ]);
  const trackView = track ? { title: track.title, durationSeconds: track.duration_seconds, positionSeconds: track.position_seconds } : null;
  return {
    id: board.id, number: board.number, title: board.title, readyOn: board.ready_on, postAt: board.post_at ? new Date(board.post_at) : null,
    track: trackView, blocks: await Promise.all(rows.map((r) => toBlock(r, trackView))),
  };
}

export type BlockPatch = Partial<{ x: number; y: number; width: number; height: number; done: boolean; content: BlockContent }>;

export async function updateBlock(db: Db, blockId: number, patch: BlockPatch) {
  const values: Record<string, SqlValue> = {};
  for (const key of ["x", "y", "width", "height"] as const) if (patch[key] !== undefined) values[key] = patch[key];
  if (patch.done !== undefined) values.done = patch.done ? 1 : 0;
  if (patch.content) Object.assign(values, { type: patch.content.type, content: JSON.stringify(patch.content) });
  const columns = Object.keys(values);
  if (!columns.length) return;
  await db.execute(`UPDATE board_block SET ${columns.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`, [...Object.values(values), blockId]);
}

export const selectTrack = (db: Db, boardId: number, trackId: number | null) => db.execute("UPDATE board SET track_id = ? WHERE id = ?", [trackId, boardId]);

export const setBoardReady = (db: Db, boardId: number, readyOn: Day | null) => db.execute("UPDATE board SET ready_on = ? WHERE id = ?", [readyOn, boardId]);
