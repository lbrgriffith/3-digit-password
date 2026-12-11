# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Puzzle Padlock: a static, single-page browser game where the player guesses a random 3-digit code in 10 attempts. No framework, no build step, no package manager.

## Commands

```bash
node --test                              # run all tests (Node built-in runner, no packages)
node --test --test-name-pattern="repeated"   # run tests whose name matches
python3 -m http.server 8000              # optional: serve the game at http://localhost:8000
```

The game also runs by opening `index.html` directly from disk. Keep it that way: scripts are classic `<script>` tags, not ES modules, because module scripts do not load from `file://`.

There are no runtime dependencies. Two Google Fonts load from a CDN and fall back to system fonts.

## Architecture

- `logic.js` holds every rule and never touches the DOM or storage, so all of it is testable: code generation, `markGuess()` (per-digit `"hit"` / `"near"` / `"miss"`), the daily lock (`dayNumber()`, `dailyCode()`), stats (`recordResult()`, `currentStreak()`), `shareText()` and `formatTime()`. It exports through `module.exports` under Node and as `window.PadlockLogic` in the browser. Only this file is tested (`test/logic.test.js`). New rules go here, with tests.
- `game.js` is the UI, wrapped in one function so nothing is global. **State lives in closure variables, not in the DOM.** Every action changes state and then calls `commit()` (save the daily game, then `render()`) or `render()` alone. Do not read game state back out of elements.

**A game is a code plus a list of entries.** `games.daily` and `games.practice` both exist side by side and `mode` picks which one is shown, so switching tabs loses nothing. An entry is `{ guess, marks }` or `{ hint: true }`, and each uses one of the 10 attempts. Whether a game is won, lost or over is always derived from the entries (`isWon()`, `isOver()`, `left()`), never stored.

**The daily lock.** `dayNumber()` counts local calendar days from 11 December 2026 (day 1), and `dailyCode(day)` turns that into a code with a seeded generator, so every device gets the same code with no server. Changing `FIRST_DAY`, the seed scramble or `generateCode()` changes every past and future daily code. The daily lock is always 3 digits; practice can be 3, 4 or 5.

**Storage** (`localStorage`, all optional, all validated on read):

| Key | Holds |
| --- | --- |
| `padlock.daily` | Today's entries, elapsed time, hard-mode choice. Ignored if its `day` is not today. |
| `padlock.stats` | Played, wins, streaks, win distribution. Written once per day by `finish()`. |
| `padlock.hardMode` | The Hard mode checkbox. |

**Hard mode** switches history rows between coloured tiles and counts. Rows are rendered from stored marks, so it needs no replay. A daily game records the setting at its first entry (`game.hard`) and the checkbox is disabled until that game ends, so the shared result can say "hard" truthfully.

**The clock** adds a second per tick only while the page is visible and the current game is under way; it is saved with the daily game.

**The lock is CSS, not an image.** `.lock.open` lifts the shackle on a win, `.shake` and `.roll` are one-shot animations restarted by `replay()`, the ten `.rivet` dots show guesses left, and `data-length` on `.lock` sizes it for 3 to 5 dials. All motion is switched off under `prefers-reduced-motion`. Colours are CSS variables with a `prefers-color-scheme: dark` override; the brass, steel and dial colours stay the same in both.

## Checking UI changes

There are no UI tests, and the Claude in Chrome extension may not be connected. Headless Chrome works for a scripted check: serve a copy of the site with a test script added, drive it with `KeyboardEvent`s on `document` and `.click()` on buttons, and read the result with `--dump-dom`, or look at it with `--screenshot`. Stub `Math.random` before `logic.js` loads to fix practice codes; read the daily code from `PadlockLogic.dailyCode(PadlockLogic.dayNumber())`. Runs that share a `--user-data-dir` share `localStorage`, which is how to test reloads; clear it for a fresh start. A test script that navigates the page makes `--dump-dom` hang. Headless Chrome needs `--user-data-dir` pointed at a writable folder, and `--blink-settings=preferredColorScheme=0` gives dark mode.
