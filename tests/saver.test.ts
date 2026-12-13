import { expect, it, vi } from "vitest";
import { Saver } from "../src/store/saver";

it("saves only the last keystroke, and flushes on demand", async () => {
  const saved: string[] = [];
  const saver = new Saver(() => {}, 1000);
  for (const text of ["a", "ab", "abc"]) saver.saveSoon("body", async () => saved.push(text));
  expect(saved).toEqual([]);
  await saver.flush();
  expect(saved).toEqual(["abc"]);
});

it("keeps order and carries on after a failure", async () => {
  const onResult = vi.fn();
  const saver = new Saver(onResult);
  const order: number[] = [];
  void saver.save(() => new Promise((r) => setTimeout(() => { order.push(1); r(null); }, 10)));
  void saver.save(() => Promise.reject(new Error("disk full")));
  await saver.save(async () => order.push(2));
  expect(order).toEqual([1, 2]);
  expect(onResult.mock.calls.map(([e]) => e?.message ?? null)).toEqual([null, "disk full", null]);
});
