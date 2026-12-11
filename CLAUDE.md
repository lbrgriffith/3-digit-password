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

Bootstrap 5.0.2, Bootstrap Icons and Hammer.js 2.0.8 load from CDNs, so the page needs network access.

## Architecture

- `logic.js` holds the rules and never touches the DOM: `generateCode()`, `scoreGuess(code, guess)` and the constants (attempts, starting score, penalty). It exports through `module.exports` under Node and as `window.PadlockLogic` in the browser. Only this file is tested (`test/logic.test.js`).
- `game.js` is the UI, wrapped in one function so nothing is global. Game state (`code`, `attempts`, `score`, `history`, `hintUsed`, `gameOver`) lives in that closure. `newGame()` resets everything and is also what "Play again" calls. Every state change ends in `render()`, which redraws the score, attempts left, UNLOCK button state and history.

**Input is drag-and-drop through Hammer.js pan events, not the HTML5 drag API.** The tile follows the pointer with a CSS transform. On `panend`, `document.elementFromPoint` finds the `.dropzone` under the pointer and `fillZone()` writes the digit and adds the `filled` class. The dragged tile has `pointer-events: none` so it does not hide the zone beneath it. A filled zone refuses another digit until it is clicked (which clears it) or a guess is submitted.

**Dropzone classes carry meaning.** `filled` means it holds a digit. `disabled` means locked: set on the first zone by the hint and on all zones when the game ends, and skipped by `clearZones()`.

**Scoring:** starts at 100; each wrong guess and the hint cost 10; Quit sets it to 0. The game ends on a correct guess, at 10 attempts, or when the score reaches 0. Because the hint costs 10, a game with a hint ends after 9 wrong guesses with "1 remaining" still showing.

## Checking UI changes

There are no UI tests. The Claude in Chrome extension may not be connected; headless Chrome works for a scripted check: serve a copy of the site, dispatch synthetic `PointerEvent`s (`pointerdown` on the tile, `pointermove` and `pointerup` on `window`) to drive Hammer, and read the result with `--dump-dom`. Headless Chrome needs `--user-data-dir` pointed at a writable folder.
