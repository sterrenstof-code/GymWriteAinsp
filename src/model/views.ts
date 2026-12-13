/**
 * What the screens need to draw, independent of how it is stored. The data layer
 * returns these shapes; screens never see tables or SQL.
 */
export type ProfileView = {
  xp: number;
  level: number;
  maxLevel: number;
  /** Total XP needed for the next level; null at the highest level. */
  nextLevelXp: number | null;
  progressPct: number;
  unlock: string | null;
  streakDays: number;
  /** Oldest first, today last. */
  last14Days: boolean[];
};

export type TrackView = { title: string; durationSeconds: number; positionSeconds: number };

export type PlanBlockId = "gym" | "writing" | "copywork" | "ainsp" | "review";
/** Times are hours since midnight, 9.5 = 09:30. */
export type PlanBlock = { id: PlanBlockId; name: string; start: number; end: number; intensity: number };

export type HomeView = { blocks: PlanBlock[]; copyworkDone: boolean };

export type GymSet = { id: number; number: number; value: string; done: boolean };
export type GymExercise = {
  id: number;
  name: string;
  instruction: string;
  level: string;
  target: number;
  unit: string;
  gif: string | null;
  sets: GymSet[];
};
export type GymGroup = { label: string; subtitle: string; exercises: GymExercise[] };
export type GymDay = {
  date: Date;
  isToday: boolean;
  /** open = a past session that was never finished; planned = a coming day with a workout. */
  status: "done" | "now" | "open" | "planned" | "rest";
  /** The workout this day has or will have; null on a rest day. */
  workoutId: number | null;
  /** Whether the user can still choose another workout for this day. */
  editable: boolean;
  short: string;
  workoutName: string | null;
  setsDone: number;
  setsTotal: number;
};
export type GymWorkout = { id: number; name: string; short: string };
export type GymView = {
  /** Weeks from the current one: 0 is this week, 1 next week. */
  weekOffset: number;
  week: GymDay[];
  workouts: GymWorkout[];
  /** Today's session, or null on a rest day. */
  session: { id: number; name: string; summary: string; finished: boolean } | null;
  groups: GymGroup[];
  /** XP for a session with every set ticked. */
  sessionXp: number;
};

export type DocumentSummary = { id: number; title: string; label: string };
export type FolderView = { id: number; name: string; documents: DocumentSummary[] };
export type DocumentView = { id: number; folderId: number; folderName: string; title: string; date: Date; body: string; savedAt: Date };
export type CopyworkView = { id: number; title: string; byline: string; source: string; typed: string; completedOn: string | null; bookPct: number; savedAt: Date };
export type WritingView = {
  folders: FolderView[];
  document: DocumentView | null;
  copywork: CopyworkView | null;
  goalWords: number;
  /** Words per day for the 13 days before today, oldest first. */
  history: number[];
  /** Words written today in other documents than the open one. */
  otherWordsToday: number;
  /** Word count of the open document before today's first edit. */
  startWords: number;
};

type BlockBase = {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  name: string;
  typeLabel: string;
  role: string;
  phase: string;
  done: boolean;
};
export type BoardBlock =
  | (BlockBase & { type: "image"; caption: string; src: string | null })
  | (BlockBase & { type: "title"; text: string; subtitle: string })
  | (BlockBase & { type: "quote"; text: string })
  | (BlockBase & { type: "palette"; colors: string[] })
  | (BlockBase & { type: "track"; track: TrackView | null });
export type BoardView = { id: number; number: number; title: string; readyOn: string | null; postAt: Date | null; track: TrackView | null; blocks: BoardBlock[] };

export type AppView = { today: Date; profile: ProfileView; home: HomeView; gym: GymView; writing: WritingView; board: BoardView | null };
