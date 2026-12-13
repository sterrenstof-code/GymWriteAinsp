/**
 * Runs database work one piece at a time, in order, and holds back keystrokes.
 * A failed write is kept out of the way of later ones and reported.
 */
export class Saver {
  private tail: Promise<unknown> = Promise.resolve();
  private pending = new Map<string, { timer: ReturnType<typeof setTimeout>; task: () => Promise<unknown> }>();

  constructor(private onResult: (error: unknown | null) => void = () => {}, private delayMs = 300) {}

  /** Queues work that must not overlap with other work, such as loading. Rejects when it fails. */
  run<T>(task: () => Promise<T>): Promise<T> {
    const result = this.tail.then(task);
    this.tail = result.catch(() => {});
    return result;
  }

  /** Queues a write and reports whether it worked. */
  save(task: () => Promise<unknown>): Promise<void> {
    return this.run(task).then(() => this.onResult(null), (error) => this.onResult(error));
  }

  /** Saves once typing pauses. A newer task with the same key replaces the waiting one. */
  saveSoon(key: string, task: () => Promise<unknown>) {
    clearTimeout(this.pending.get(key)?.timer);
    this.pending.set(key, { task, timer: setTimeout(() => this.release(key), this.delayMs) });
  }

  /** Saves everything still waiting, now. Resolves when the queue is empty. */
  async flush() {
    for (const key of [...this.pending.keys()]) this.release(key);
    await this.tail;
  }

  private release(key: string) {
    const entry = this.pending.get(key);
    if (!entry) return;
    clearTimeout(entry.timer);
    this.pending.delete(key);
    void this.save(entry.task);
  }
}
