-- Workouts that take turns on the alternating schedule days (Sessie A and B).
ALTER TABLE workout ADD COLUMN alternates INTEGER NOT NULL DEFAULT 0;

-- The weekly template now allows "whichever alternating workout is next":
-- a row with workout_id NULL. A weekday without a row is still a rest day.
CREATE TABLE workout_schedule_v2 (
  weekday INTEGER PRIMARY KEY CHECK (weekday BETWEEN 1 AND 7),
  workout_id INTEGER REFERENCES workout(id) ON DELETE CASCADE
);
DROP TABLE workout_schedule;
ALTER TABLE workout_schedule_v2 RENAME TO workout_schedule;

-- What the user planned for a specific day. Overrides the template.
-- workout_id NULL means the user chose a rest day.
CREATE TABLE gym_plan (
  date TEXT PRIMARY KEY,
  workout_id INTEGER REFERENCES workout(id) ON DELETE CASCADE
);

-- Databases seeded by version 1 had Sunday and Monday both on Sessie A.
-- Move them to the new template: Mon, Wed and Sat alternate A and B, Friday sprints.
UPDATE workout SET alternates = 1 WHERE short_name IN ('Sessie A', 'Sessie B');
INSERT INTO workout_schedule (weekday, workout_id)
SELECT d.weekday, CASE WHEN d.weekday = 5 THEN (SELECT id FROM workout WHERE short_name = 'Sprint') END
FROM (SELECT 1 AS weekday UNION ALL SELECT 3 UNION ALL SELECT 5 UNION ALL SELECT 6) d
WHERE EXISTS (SELECT 1 FROM app_meta WHERE key = 'seeded_on');
