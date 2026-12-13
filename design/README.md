# Design handoff

Design for a personal Mac desktop app with three parts that share one profile: **Gym**, **Schrijven** (writing) and **AINSP** (moodboards). Interface text is Dutch. Light theme only so far.

Live design canvas (source of truth while the design is still moving):
https://claude.ai/code/artifact/0eb1d6e4-b167-4fed-88df-afc47fb27e3b

This folder is a snapshot of that canvas taken on 2026-12-13.

## What is here

| Path | What it is |
| --- | --- |
| `screens/Main.dc.html` | Home: the day as a 24-hour waveform with a playhead, XP, streak, one card per part |
| `screens/Gym.dc.html` | Gym, today's session (Sessie A): rehab block first, sets to log and tick off |
| `screens/Writing.dc.html` | Schrijven: folders, editor, daily goal, copywork view |
| `screens/AINSP.dc.html` | AINSP: one board on a free canvas with images, text and a track |
| `screens/Foundation.dc.html` | Colours, type, components and motion values |
| `screens/Knob-versies.dc.html` | Ten explored dial variants. **I · Mat** is the chosen one |
| `screens/canvas.json` | Artboard sizes and positions on the canvas |
| `styles.css` | The shared CSS, extracted from the screens |
| `tokens.json` | Colours, type, spacing, radii, component notes and motion values |

## Reading the screen files

The `.dc.html` files are the canvas's own format. They do **not** render when opened directly in a browser, because they depend on the canvas runtime (`support.js`). Read them as source:

- Markup is plain HTML with inline styles between `<x-dc>` and `</x-dc>`.
- `{{name}}` is a value from `renderVals()` in the script block at the bottom of the file.
- `<sc-for list="{{items}}" as="item">` is a loop, `<sc-if value="{{flag}}">` is a conditional.
- The script block is a small React-style class (`state`, `setState`, `renderVals`). It holds the sample data and the prototype logic, and is a good starting point for component state.

To see the screens rendered and click through them, open the canvas link above and press Play on an artboard.

## Design rules

- **Glass tiles on a soft backdrop.** Light tiles are frosted glass (blur 28px) over a pale grey backdrop with a faint glow in the part's colour. Dark "screen" tiles and the writing paper stay opaque.
- **One grain gradient per part**, used as a signal and never as decoration: orange-red for Gym, blue for Schrijven, violet-pink for AINSP. Every gradient carries film grain (SVG `feTurbulence`, overlay blend).
- **Two type voices.** Tiny uppercase mono labels (JetBrains Mono) and very large thin numbers (Inter Tight 200). Units and secondary text are small and grey.
- **Screens show what is running.** Waveform bars plus a red playhead: the day on Home, the sets on Gym, words per day on Schrijven.
- **Keys** are flat light-grey cells with a concave dimple and a muted red or grey glyph. Grouped keys share one block with thin black seams.
- **Dial** is variant I · Mat: a matte white dome with a grey dot as pointer.
- **LEDs carry status**: green is done, red is now, grey is planned.

## Motion

The prototype uses CSS animations. The values in `tokens.json` under `motion` are written to be used directly with Framer Motion (`initial` / `animate` / `exit`, `whileTap`, spring settings, `AnimatePresence mode="wait"` for page changes). Respect `prefers-reduced-motion`.

## Sample data, not real data

- The exercises in Sessie A, the levels ("Niveau 2 / 5"), XP numbers, streak and dates are placeholders. The real A/B training schema and graded exercise list still have to be supplied.
- GIF slots and board images are empty slots. The track name is a placeholder.
- Copywork uses the opening of *Max Havelaar* (public domain).

## Not designed yet

Calendar with reminders, the skill tree, workout-type editor, Instagram export, Dutch voice dictation, dark theme, and all empty, loading and error states.

## Open decisions for dev

- App shell: not chosen. The design assumes a web stack (React plus Framer Motion) inside a Mac wrapper such as Tauri or Electron. `backdrop-filter` and SVG grain both work there.
- Window size: screens are drawn at 1440 × 960. Resizing behaviour is not designed.
- Fonts are loaded from Google Fonts in the prototype and should be bundled in the app.
