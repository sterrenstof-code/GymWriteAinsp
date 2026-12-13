/**
 * PLACEHOLDER content from the design, loaded into the database on first launch.
 * `content` is what the app needs to work; `demo` is the made-up history that gives
 * every screen something to show. Start with VITE_SEED=content to skip the history.
 */
import type { BlockContent } from "../data/ainsp";
import type { PlanBlockId } from "../model/views";

type Exercise = { name: string; instruction: string; level: number; maxLevel: number; unit: string };
type ExerciseKey = "wrists" | "scapula" | "band" | "rows" | "pushups" | "negatives" | "dips" | "sprints";
type GroupKey = "rehab" | "strength" | "sprint";
type Workout = { name: string; shortName: string; summary: string; exercises: { group: GroupKey; exercise: ExerciseKey; sets: number; target: number }[] };
export type WorkoutKey = "a" | "b" | "sprint";

const groups: Record<GroupKey, { label: string; subtitle: string }> = {
  rehab: { label: "Rehab · eerst", subtitle: "10 min · schouders en polsen" },
  strength: { label: "Kracht", subtitle: "ringen en bar · trekken en duwen" },
  sprint: { label: "Sprint", subtitle: "afsluiter · volledig rusten" },
};

const exercises: Record<ExerciseKey, Exercise> = {
  wrists: { name: "Polsmobiliteit", instruction: "Cirkels en buigingen met gestrekte armen op de grond. Langzaam en zonder pijn.", level: 1, maxLevel: 5, unit: "reps per kant" },
  scapula: { name: "Scapula-pull-ups", instruction: "Hang aan de rek en trek alleen je schouderbladen omlaag. De armen blijven gestrekt.", level: 2, maxLevel: 5, unit: "reps" },
  band: { name: "Band pull-aparts", instruction: "Band op borsthoogte uit elkaar trekken, schouderbladen naar elkaar. Rustig terug.", level: 1, maxLevel: 5, unit: "reps" },
  rows: { name: "Ring-rijen", instruction: "Lichaam recht als een plank, ringen naar je ribben trekken. Hoe horizontaler, hoe zwaarder.", level: 3, maxLevel: 5, unit: "reps" },
  pushups: { name: "Incline ring push-ups", instruction: "Ringen op heuphoogte, romp strak. Draai de handen bovenaan licht naar buiten.", level: 2, maxLevel: 5, unit: "reps" },
  negatives: { name: "Pull-up negatieven", instruction: "Spring naar boven en zak in vijf tellen tot gestrekte armen.", level: 3, maxLevel: 5, unit: "reps · 5 s zakken" },
  dips: { name: "Dips op de bar", instruction: "Steun op gestrekte armen, zak gecontroleerd tot 90° in de ellebogen.", level: 2, maxLevel: 5, unit: "reps" },
  sprints: { name: "Acceleratie-sprints", instruction: "Zes keer 30 meter vanuit een lage start. Twee minuten rust tussen elke run.", level: 2, maxLevel: 5, unit: "meter · rust 2 min" },
};

const rehab: Workout["exercises"] = [
  { group: "rehab", exercise: "wrists", sets: 2, target: 10 },
  { group: "rehab", exercise: "scapula", sets: 2, target: 10 },
  { group: "rehab", exercise: "band", sets: 2, target: 15 },
];

// The design only spells out Sessie A. B and Sprintdag reuse its exercises to reach
// the set counts the design shows for them (24 and 12).
const workouts: Record<WorkoutKey, Workout> = {
  a: { name: "Sessie A", shortName: "Sessie A", summary: "Rehab, ringen, bar en sprints.", exercises: [
    ...rehab,
    { group: "strength", exercise: "rows", sets: 4, target: 8 },
    { group: "strength", exercise: "pushups", sets: 4, target: 10 },
    { group: "strength", exercise: "negatives", sets: 4, target: 4 },
    { group: "strength", exercise: "dips", sets: 3, target: 6 },
    { group: "sprint", exercise: "sprints", sets: 6, target: 30 },
  ] },
  b: { name: "Sessie B", shortName: "Sessie B", summary: "Rehab, ringen en bar.", exercises: [
    ...rehab,
    { group: "strength", exercise: "rows", sets: 5, target: 8 },
    { group: "strength", exercise: "pushups", sets: 5, target: 10 },
    { group: "strength", exercise: "negatives", sets: 4, target: 4 },
    { group: "strength", exercise: "dips", sets: 4, target: 6 },
  ] },
  sprint: { name: "Sprintdag", shortName: "Sprint", summary: "Rehab en sprints.", exercises: [...rehab, { group: "sprint", exercise: "sprints", sets: 6, target: 30 }] },
};

export const content = {
  groups,
  exercises,
  workouts,
  /** Workouts that take turns, in this order, on the "alternate" days of the schedule. */
  alternating: ["a", "b"] as WorkoutKey[],
  /** 1 = Monday ... 7 = Sunday. "alternate" picks the alternating workout that is next in line; missing days are rest days. */
  schedule: { 1: "alternate", 3: "alternate", 5: "sprint", 6: "alternate" } as Record<number, WorkoutKey | "alternate">,
  plan: [
    { kind: "gym", name: "Gym", start: 570, end: 630, intensity: 1 },
    { kind: "writing", name: "Schrijven", start: 660, end: 720, intensity: 0.62 },
    { kind: "copywork", name: "Copywork", start: 810, end: 855, intensity: 0.5 },
    { kind: "ainsp", name: "AINSP", start: 1200, end: 1260, intensity: 0.72 },
    { kind: "review", name: "Terugblik", start: 1320, end: 1350, intensity: 0.36 },
  ] satisfies { kind: PlanBlockId; name: string; start: number; end: number; intensity: number }[],
  folders: ["Dagboek", "Verhalen", "Gedichten", "Ideeën"],
  goalWords: 600,
  copywork: {
    title: "Max Havelaar",
    author: "Multatuli",
    totalPassages: 50,
    passagesBefore: 17,
    passages: [{
      chapter: "hoofdstuk 1",
      text: "Ik ben makelaar in koffie, en woon op de Lauriergracht, No. 37. Het is mijn gewoonte niet, romans te schrijven, of zulke dingen, en het heeft dus lang geduurd, voor ik er toe overging een paar riem papier extra te bestellen, en het werk aan te vangen, dat gij, lieve lezer, zoo-even in de hand hebt genomen.",
    }],
  },
  track: { title: "Ochtendzone (demo)", duration: 161, position: 58 },
};

type Block = { name: string; typeLabel: string; role: string; phase: string; x: number; y: number; width: number; height: number; done: boolean; content: BlockContent };

const boardBlocks: Block[] = [
  { name: "Afbeelding 1", typeLabel: "Foto · portret", role: "Opening van het bord", phase: "01 · Inspo", x: 40, y: 170, width: 230, height: 310, done: true, content: { type: "image", caption: "01 Inspo · ringen bij ochtendlicht", path: null } },
  { name: "Afbeelding 2", typeLabel: "Foto · liggend", role: "Sfeer, sprintwerk", phase: "01 · Inspo", x: 300, y: 196, width: 320, height: 214, done: true, content: { type: "image", caption: "01 Inspo · sprintbaan, laag zonlicht", path: null } },
  { name: "Afbeelding 3", typeLabel: "Foto · detail", role: "Accent", phase: "02 · Shoot", x: 660, y: 170, width: 190, height: 190, done: false, content: { type: "image", caption: "02 Shoot · detail magnesium", path: null } },
  { name: "Afbeelding 4", typeLabel: "Foto · portret", role: "Persoonlijk merk", phase: "03 · Eigen beeld", x: 724, y: 410, width: 240, height: 320, done: false, content: { type: "image", caption: "03 Eigen beeld · portret", path: null } },
  { name: "Titelblok", typeLabel: "Tekst · 60 px", role: "Slogan van het bord", phase: "Instagram", x: 400, y: 446, width: 310, height: 90, done: true, content: { type: "title", text: "Rustig sterk.", subtitle: "Ringen · sprints · woorden" } },
  { name: "Citaatblok", typeLabel: "Tekst · 20 px", role: "Ondertoon", phase: "Instagram", x: 400, y: 600, width: 300, height: 58, done: true, content: { type: "quote", text: "Wie traag kan zakken, kan later ook omhoog." } },
  { name: "Muziektrack", typeLabel: "Audio · 2:41", role: "Klank bij de post", phase: "Instagram", x: 40, y: 530, width: 330, height: 128, done: false, content: { type: "track" } },
  { name: "Kleuren", typeLabel: "Palet · 4 tinten", role: "Houdt het bord samenhangend", phase: "01 · Inspo", x: 40, y: 700, width: 190, height: 66, done: true, content: { type: "palette", colors: ["#6B4BFF", "#C267F2", "#F5A3D0", "#F4F4F1"] } },
];

/**
 * Day numbers count back from the first launch: 0 is that day, -1 the day before.
 * Adds up to the design's profile: 2.480 xp, level 7, a streak of 12 days.
 */
export const demo = {
  finishedSessions: ([
    [-2, "sprint"], [-4, "b"], [-6, "a"], [-7, "b"], [-9, "sprint"], [-10, "a"], [-12, "b"],
    [-14, "a"], [-16, "sprint"], [-18, "b"], [-20, "a"], [-21, "b"], [-23, "sprint"], [-25, "a"],
  ] as [number, WorkoutKey][]).map(([day, workout]) => ({ day, workout })),
  today: { workout: "a" as WorkoutKey, logged: { wrists: ["10", "10"], scapula: ["10", "10"], band: ["15", "15"], rows: ["8", "8", "7", "8"] } as Partial<Record<ExerciseKey, string[]>> },
  /** Words on day -12 up to day -1, then words written today outside the open document. */
  wordsPerDay: [610, 640, 580, 720, 600, 615, 690, 605, 750, 620, 640, 660],
  otherWordsToday: 372,
  documents: [
    { folder: "Dagboek", day: -4, title: "Terugblik week 49", body: "Voorbeeldtekst. Deze week drie keer getraind en elke dag geschreven." },
    { folder: "Dagboek", day: -2, title: "Sprintdag", body: "Voorbeeldtekst. Zes keer dertig meter, de laatste was de beste." },
    { folder: "Dagboek", day: -1, title: "Rustdag", body: "Voorbeeldtekst. Niets hoeven, alleen een wandeling." },
    { folder: "Dagboek", day: 0, title: "Ochtendlicht", body: "Het licht valt laag door het raam en legt een streep over de ringen die aan de balk hangen. Ik sta er een tijdje naar te kijken voor ik begin. Mijn schouders voelen beter dan vorige week, rustiger, minder gespannen. Dat zal het werk van de rehab zijn, drie weken lang elke ochtend hetzelfde zachte begin.\n\nVandaag wil ik de negatieven langzamer doen. Vijf tellen omlaag, niet vier. Het gaat niet om het getal maar om de controle: wie traag kan zakken, kan later ook omhoog. Straks nog sprints, zes keer dertig meter. Daarna schrijven, en pas daarna kijken wat het bord voor donderdag nog nodig heeft." },
  ],
  copyworkTyped: "Ik ben makelaar in koffie, en woon op de Lauriergracht, No. 37. Het is mijn gewoonte niet",
  readyBoards: [{ number: 1, title: "Bord 01", day: -30 }, { number: 2, title: "Bord 02", day: -20 }],
  board: { number: 3, title: "Ochtendlicht", postInDays: 4, postHour: 18, postMinute: 30, blocks: boardBlocks },
};
