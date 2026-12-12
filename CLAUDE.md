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

There are no runtime dependencies and the page makes no requests to other sites: the two fonts are self-hosted in `fonts/` (latin subset, SIL Open Font License, licence texts alongside). Keep it that way; `_headers` sets a Content-Security-Policy of `default-src 'self'` on Cloudflare Pages, so anything loaded from elsewhere, and any inline script or style, is blocked there.

**Privacy pages.** `privacy.html` is the privacy policy (Bermuda, PIPA 2016), linked from the footer and from the notice bar in `index.html`. Until the bar is dismissed (`noticeOpen` in `game.js`), `<main>` is `inert` and key presses are ignored, so the game cannot be played. The policy lists every `localStorage` key and says there are no cookies, analytics or third-party requests: if any of that changes, change the policy and its "Last updated" date in the same commit. The version in the footer of `index.html` is typed by hand; bump it with each release.

## Architecture

- `logic.js` holds every rule and never touches the DOM or storage, so all of it is testable: code generation, `markGuess()` (per-digit `"hit"` / `"near"` / `"miss"`), the daily lock (`dayNumber()`), the weekly vault (`weekNumber()`, `vaultCodes()`), stats (`recordResult()`, `currentStreak()`), the share texts and `formatTime()`. It exports through `module.exports` under Node and as `window.PadlockLogic` in the browser. Only this file is tested (`test/logic.test.js`). New rules go here, with tests.
- `game.js` is the UI, wrapped in one function so nothing is global. **State lives in closure variables, not in the DOM.** Every action changes state and then calls `commit()` (save the daily game, then `render()`) or `render()` alone. Do not read game state back out of elements.

**A game is a code plus a list of entries.** `games.daily`, `games.practice` and `games.vault` exist side by side and `mode` picks which is shown, so switching tabs loses nothing. Always get the game on screen from `current()`: the vault is `{ week, stage, locks: [game, game, game] }` and `current()` returns the lock at `stage`. An entry is `{ guess, marks }` or `{ hint: true }`, and each uses one of the 10 attempts. Whether a game is won, lost or over is always derived from the entries (`isWon()`, `isOver()`, `left()`), never stored.

**The daily lock.** `dayNumber()` counts local calendar days from 11 December 2026 (day 1). The code is drawn with `Math.random` on each device, so two devices get different codes on the same day; it is saved in `padlock.daily` so a reload brings back the same lock. Saved progress without a valid code (`isCode()`) is dropped, because its marks would not match a new code. The daily lock is always 3 digits; practice can be 3, 4 or 5.

**The weekly vault** works the same way from `weekNumber()` (Monday to Sunday), with three random locks of 3, 4 and 5 digits from `vaultCodes()`, each saved with its code in `padlock.vault`. `vaultDone()` says whether there is nothing left to play: a lost lock, or the last lock opened. A won lock that is not the last shows "Next lock" instead of the share button. The vault has no stats.

**Storage** (`localStorage`, all optional, all validated on read):

| Key | Holds |
| --- | --- |
| `padlock.daily` | Today's code, entries, elapsed time, hard-mode choice. Ignored if its `day` is not today. |
| `padlock.stats` | Played, wins, streaks, win distribution. Written once per day by `finish()`. |
| `padlock.vault` | This week's stage and each lock's code and entries. Ignored if its `week` is not this week. |
| `padlock.hardMode` | The Hard mode switch. |
| `padlock.sound` | The Sound and vibration switch (on unless set to `false`). |
| `padlock.notice` | `true` once the privacy notice has been acknowledged. |

**Hard mode** switches history rows between coloured tiles and counts. Rows are rendered from stored marks, so it needs no replay. A daily or vault lock records the setting at its first entry (`game.hard`) and the checkbox is disabled until that game ends, so the shared result can say "hard" truthfully.

**The clock** adds a second per tick only while the page is visible and the current game is under way; it is saved with the daily and vault games.

**Confetti** on a win is drawn by `confetti()` on a temporary full-window canvas (no library, no files) and is skipped under `prefers-reduced-motion`.

**Sound** is synthesised with Web Audio in `feedback()` (`tick`, `wrong`, `open`), with matching vibration patterns; there are no audio files. It is wrapped in `try` so a browser without audio still plays.

**Offline and install.** `sw.js` caches the files listed in its `SHELL` array and serves them cache-first while refreshing in the background, so a deployed change appears on the second visit after it. Add any new file the page loads to `SHELL`. The service worker is only registered on `https:` (or with `?sw` in the URL for local testing), so local development never sees stale files. `manifest.webmanifest` and the `icon-*.png` files make the site installable; the PNGs are renders of `icon.svg`.

**The lock is CSS, not an image.** `.lock.open` lifts the shackle on a win, `.shake` and `.roll` are one-shot animations restarted by `replay()`, the ten `.rivet` dots show guesses left, and `data-length` on `.lock` sizes it for 3 to 5 dials. All motion is switched off under `prefers-reduced-motion`. Colours are CSS variables with a `prefers-color-scheme: dark` override; the brass, steel and dial colours stay the same in both.

## Checking UI changes

There are no UI tests, and the Claude in Chrome extension may not be connected. Headless Chrome works for a scripted check: serve a copy of the site with a test script added, drive it with `KeyboardEvent`s on `document` and `.click()` on buttons, and read the result with `--dump-dom`, or look at it with `--screenshot`. Stub `Math.random` before `logic.js` loads to fix practice codes; stub it the same way to fix the daily and vault codes, or read them from `localStorage` after the first key press. Runs that share a `--user-data-dir` share `localStorage`, which is how to test reloads; clear it for a fresh start. A test script that navigates the page makes `--dump-dom` hang. The service worker does not run under `--virtual-time-budget`; to test offline play, start Chrome with `--remote-debugging-port`, drive it over the DevTools protocol from Node (global `fetch` and `WebSocket`), and use `Network.emulateNetworkConditions` with `offline: true` before a reload. Headless Chrome needs `--user-data-dir` pointed at a writable folder, and `--blink-settings=preferredColorScheme=0` gives dark mode.
