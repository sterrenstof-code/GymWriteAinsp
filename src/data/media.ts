/** Media files live in <app data>/media; the database only holds the path below that folder. */
export async function mediaUrl(path: string | null): Promise<string | null> {
  if (!path || !("window" in globalThis) || !("__TAURI_INTERNALS__" in window)) return null;
  const [{ convertFileSrc }, { appDataDir, join }] = await Promise.all([import("@tauri-apps/api/core"), import("@tauri-apps/api/path")]);
  return convertFileSrc(await join(await appDataDir(), "media", path));
}
