# GymWriteAinsp

Personal Mac desktop app with three parts that share one profile: Gym, Schrijven (writing) and AINSP (moodboards), tied together by XP, streaks and levels. Everything stays on this Mac: no accounts, no sync, no network calls.

The design lives in [`design/README.md`](design/README.md).

## Run

Needs Node 22+, Rust and the Xcode command line tools.

| Command | What it does |
| --- | --- |
| `npm install` | Once, after cloning |
| `npm run tauri dev` | The app, with hot reload |
| `npm run tauri build` | `src-tauri/target/release/bundle/macos/GymWriteAinsp.app` |
| `npm run dev` | The UI in a browser with an in-memory database, gone after a reload |
| `npm test` | Data layer and autosave tests |

Flags, set in front of a command:

- `VITE_TIME_SELECTOR=1` shows the prototype's time-of-day selector on Home. Development only.
- `VITE_SEED=content` fills a new database without the made-up history, so XP starts at 0.

## Data

`~/Library/Application Support/app.gymwriteainsp.desktop/`

- `gymwriteainsp.db` (plus `-wal` and `-shm`): the SQLite database.
- `media/`: files for exercises, boards and tracks. The database stores paths below this folder.

To start over, quit the app and move that folder away. The next launch fills a new one from `src/fixtures`.

## Code

- `design/tokens.json` is the source for `src/tokens/*`. `npm run tokens` regenerates them, as do `dev` and `build`.
- `src-tauri/migrations/` holds the schema versions. Never edit one that has shipped: add a file and register it in `src-tauri/src/lib.rs`.
- `src/data/` is the only place with SQL. `repository.ts` is its one entrance.
- `src/fixtures/rules.ts` holds XP amounts, levels and unlocks. They are read at runtime, so a change recalculates the whole history.
- `src/fixtures/content.ts` holds exercises, workouts, schedule and sample history. They are copied into the database on first launch only.
