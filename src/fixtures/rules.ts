/**
 * PLACEHOLDER numbers, meant to be replaced. They are read at runtime and not
 * copied into the database: a change here recalculates the whole history.
 */
export const rules = {
  xp: {
    /** A finished session with every set ticked; fewer sets earn their share. */
    gymSession: 120,
    /** A day on which the word goal was met. */
    writingGoal: 60,
    /** A copywork passage typed over without mistakes. */
    copyworkPassage: 20,
    /** A board marked ready. */
    boardReady: 70,
  },
  /** XP needed to reach level 1, 2, 3, ... Only level 8 (3000) comes from the design. */
  levels: [0, 150, 400, 750, 1200, 1700, 2300, 3000, 3800, 4700, 5700, 6800, 8000, 9300, 10700, 12200, 13800, 15500, 17300, 19200],
  /** What reaching a level unlocks, by level number. */
  unlocks: { 8: "de strikte pull-up" } as Record<number, string>,
} as const;

export type Rules = {
  xp: { gymSession: number; writingGoal: number; copyworkPassage: number; boardReady: number };
  levels: readonly number[];
  unlocks: Record<number, string>;
};
