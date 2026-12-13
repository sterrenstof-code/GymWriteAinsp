-- Dates are local calendar days (YYYY-MM-DD). Timestamps are ISO 8601 in UTC.
-- XP, level and streak are never stored: src/data/profile.ts derives them.

-- Written last when the first-launch seed completes, so an interrupted seed is redone.
CREATE TABLE app_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- The fixed day plan on Home. Minutes since midnight. The calendar will replace this.
CREATE TABLE plan_block (
  kind TEXT PRIMARY KEY CHECK (kind IN ('gym', 'writing', 'copywork', 'ainsp', 'review')),
  name TEXT NOT NULL,
  start_minute INTEGER NOT NULL,
  end_minute INTEGER NOT NULL CHECK (end_minute > start_minute),
  intensity REAL NOT NULL
);

-- Gym: what can be trained.
CREATE TABLE exercise (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  instruction TEXT NOT NULL,
  level INTEGER NOT NULL,
  max_level INTEGER NOT NULL,
  unit TEXT NOT NULL,
  media_path TEXT
);
CREATE TABLE workout (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  summary TEXT NOT NULL
);
CREATE TABLE workout_exercise (
  id INTEGER PRIMARY KEY,
  workout_id INTEGER NOT NULL REFERENCES workout(id) ON DELETE CASCADE,
  exercise_id INTEGER NOT NULL REFERENCES exercise(id),
  position INTEGER NOT NULL,
  group_label TEXT NOT NULL,
  group_subtitle TEXT NOT NULL,
  sets INTEGER NOT NULL CHECK (sets > 0),
  target INTEGER NOT NULL CHECK (target > 0),
  UNIQUE (workout_id, position)
);
-- 1 = Monday ... 7 = Sunday. A weekday without a row is a rest day.
CREATE TABLE workout_schedule (
  weekday INTEGER PRIMARY KEY CHECK (weekday BETWEEN 1 AND 7),
  workout_id INTEGER NOT NULL REFERENCES workout(id) ON DELETE CASCADE
);

-- Gym: what was done. A session copies its workout when it is created, so later
-- changes to a workout or exercise never rewrite history.
CREATE TABLE gym_session (
  id INTEGER PRIMARY KEY,
  date TEXT NOT NULL UNIQUE,
  workout_id INTEGER REFERENCES workout(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  summary TEXT NOT NULL,
  finished_at TEXT
);
CREATE TABLE gym_session_exercise (
  id INTEGER PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES gym_session(id) ON DELETE CASCADE,
  exercise_id INTEGER REFERENCES exercise(id) ON DELETE SET NULL,
  position INTEGER NOT NULL,
  group_label TEXT NOT NULL,
  group_subtitle TEXT NOT NULL,
  name TEXT NOT NULL,
  instruction TEXT NOT NULL,
  level INTEGER NOT NULL,
  max_level INTEGER NOT NULL,
  unit TEXT NOT NULL,
  media_path TEXT,
  sets INTEGER NOT NULL,
  target INTEGER NOT NULL,
  UNIQUE (session_id, position)
);
CREATE TABLE gym_set (
  id INTEGER PRIMARY KEY,
  session_exercise_id INTEGER NOT NULL REFERENCES gym_session_exercise(id) ON DELETE CASCADE,
  number INTEGER NOT NULL,
  -- Exactly what was typed. Empty on a ticked set means: the target was met.
  logged_value TEXT NOT NULL DEFAULT '',
  ticked_at TEXT,
  UNIQUE (session_exercise_id, number)
);

-- Schrijven
CREATE TABLE folder (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  position INTEGER NOT NULL
);
CREATE TABLE document (
  id INTEGER PRIMARY KEY,
  folder_id INTEGER NOT NULL REFERENCES folder(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  created_on TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX document_by_folder ON document (folder_id, created_on);
-- Words per document per day. Written that day = max(0, words - start_words), so
-- deleting text counts down and never goes below zero. The row outlives its document.
CREATE TABLE writing_log (
  id INTEGER PRIMARY KEY,
  date TEXT NOT NULL,
  document_id INTEGER REFERENCES document(id) ON DELETE SET NULL,
  start_words INTEGER NOT NULL,
  words INTEGER NOT NULL,
  UNIQUE (date, document_id)
);
-- The goal of a day is the latest row on or before it, so a new goal leaves old days alone.
CREATE TABLE writing_goal (
  valid_from TEXT PRIMARY KEY,
  words INTEGER NOT NULL CHECK (words > 0)
);
CREATE TABLE copywork_source (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  total_passages INTEGER NOT NULL CHECK (total_passages > 0),
  -- Copied before the app existed.
  passages_before INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE copywork_passage (
  id INTEGER PRIMARY KEY,
  source_id INTEGER NOT NULL REFERENCES copywork_source(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  chapter TEXT NOT NULL,
  text TEXT NOT NULL,
  typed TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL,
  completed_on TEXT,
  UNIQUE (source_id, position)
);

-- AINSP
CREATE TABLE track (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  media_path TEXT,
  duration_seconds INTEGER NOT NULL,
  position_seconds INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE board (
  id INTEGER PRIMARY KEY,
  number INTEGER NOT NULL UNIQUE,
  title TEXT NOT NULL,
  post_at TEXT,
  track_id INTEGER REFERENCES track(id) ON DELETE SET NULL,
  ready_on TEXT
);
CREATE TABLE board_block (
  id INTEGER PRIMARY KEY,
  board_id INTEGER NOT NULL REFERENCES board(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('image', 'title', 'quote', 'palette', 'track')),
  x INTEGER NOT NULL,
  y INTEGER NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  name TEXT NOT NULL,
  type_label TEXT NOT NULL,
  role TEXT NOT NULL,
  phase TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0, 1)),
  -- JSON whose shape depends on type, see BlockContent in src/data/ainsp.ts.
  content TEXT NOT NULL,
  UNIQUE (board_id, position)
);
