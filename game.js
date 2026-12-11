// UI for Puzzle Padlock. The rules live in logic.js (window.PadlockLogic).
// All state is in the variables below; render() redraws the page from it.
(function () {
  "use strict";

  const L = window.PadlockLogic;
  const MAX = L.MAX_ATTEMPTS;

  const KEYS = { hard: "padlock.hardMode", stats: "padlock.stats", daily: "padlock.daily" };
  const MARK_WORDS = { hit: "in place", near: "elsewhere", miss: "not in the code" };
  const PRACTICE_LENGTHS = [3, 4, 5];

  // Storage can be blocked (private browsing, file:// in some browsers). The
  // game then still works, it just forgets everything on reload.
  const store = {
    read(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch {
        return fallback;
      }
    },
    write(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        // Nothing to do.
      }
    },
  };

  let hardMode = Boolean(store.read(KEYS.hard, false));
  let stats = readStats();
  let practiceLength = 3;
  let mode = "daily";
  const games = { daily: null, practice: null };
  const current = () => games[mode];

  const $ = (id) => document.getElementById(id);
  let dials = [];
  let rivets = [];

  // Saved stats are only trusted if they have the expected shape.
  function readStats() {
    const empty = L.emptyStats();
    const saved = store.read(KEYS.stats, null);
    const count = (value) => Number.isInteger(value) && value >= 0;
    const valid =
      saved &&
      ["played", "wins", "streak", "bestStreak"].every((key) => count(saved[key])) &&
      Array.isArray(saved.distribution) &&
      saved.distribution.length === empty.distribution.length &&
      saved.distribution.every(count);
    return valid ? { ...empty, ...saved } : empty;
  }

  // ---- Games ----

  // A game is a code plus the entries played against it. An entry is either
  // { guess, marks } or { hint: true }; each one uses up one of the attempts.
  function createGame(kind, code, extra) {
    return {
      kind,
      code,
      entries: [],
      gaveUp: false,
      hard: null, // the daily lock fixes hard mode at the first entry
      elapsed: 0,
      started: false,
      copied: false,
      slots: Array(code.length).fill(null), // the guess being typed
      locked: Array(code.length).fill(false), // true for the dial fixed by the hint
      ...extra,
    };
  }

  function addEntry(game, raw) {
    if (raw === "hint") {
      game.entries.push({ hint: true });
      game.slots[0] = String(game.code[0]);
      game.locked[0] = true;
    } else {
      game.entries.push({ guess: raw, marks: L.markGuess(game.code, raw) });
    }
  }

  const isGuess = (entry) => !entry.hint;
  const left = (game) => MAX - game.entries.length;
  const hintUsed = (game) => game.entries.some((entry) => entry.hint);

  function isWon(game) {
    const last = game.entries[game.entries.length - 1];
    return Boolean(last && isGuess(last) && last.marks.every((mark) => mark === "hit"));
  }

  const isOver = (game) => isWon(game) || game.gaveUp || left(game) <= 0;

  // Today's lock, with any progress saved earlier today put back.
  function loadDaily() {
    const day = L.dayNumber();
    const game = createGame("daily", L.dailyCode(day), { day });
    const saved = store.read(KEYS.daily, null);
    const validEntry = (entry) =>
      entry === "hint" ||
      (Array.isArray(entry) &&
        entry.length === game.code.length &&
        entry.every((d) => Number.isInteger(d) && d >= 0 && d <= 9));

    if (
      saved &&
      saved.day === day &&
      Array.isArray(saved.entries) &&
      saved.entries.length <= MAX &&
      saved.entries.every(validEntry)
    ) {
      saved.entries.forEach((entry) => addEntry(game, entry));
      game.gaveUp = saved.gaveUp === true;
      game.hard = typeof saved.hard === "boolean" ? saved.hard : null;
      game.elapsed = Number(saved.elapsed) || 0;
      game.started = game.entries.length > 0 || game.elapsed > 0;
    }
    if (isOver(game)) game.slots = game.code.map(String);
    return game;
  }

  function saveDaily() {
    const game = games.daily;
    store.write(KEYS.daily, {
      day: game.day,
      entries: game.entries.map((entry) => (entry.hint ? "hint" : entry.guess)),
      gaveUp: game.gaveUp,
      hard: game.hard,
      elapsed: game.elapsed,
    });
  }

  function newPractice() {
    games.practice = createGame("practice", L.generateCode(Math.random, practiceLength));
  }

  // Call after anything that changes the current game.
  function commit() {
    if (mode === "daily") saveDaily();
    render();
  }

  // ---- Actions ----

  function pressDigit(digit) {
    const game = current();
    if (isOver(game)) return;
    const index = game.slots.indexOf(null);
    if (index === -1) return;
    game.slots[index] = String(digit);
    game.started = true;
    commit();
    replay(dials[index], "roll");
  }

  function deleteLast() {
    const game = current();
    if (isOver(game)) return;
    for (let i = game.slots.length - 1; i >= 0; i--) {
      if (game.slots[i] !== null && !game.locked[i]) {
        game.slots[i] = null;
        break;
      }
    }
    render();
  }

  function clearSlot(index) {
    const game = current();
    if (isOver(game) || game.locked[index]) return;
    game.slots[index] = null;
    render();
  }

  function submitGuess() {
    const game = current();
    if (isOver(game) || game.slots.includes(null)) return;
    if (game.hard === null) game.hard = hardMode;
    addEntry(game, game.slots.map(Number));

    if (isOver(game)) {
      finish(game);
    } else {
      game.slots = game.slots.map((digit, i) => (game.locked[i] ? digit : null));
      commit();
    }
    if (!isWon(game)) replay($("lock"), "shake");
  }

  function useHint() {
    const game = current();
    if (isOver(game) || hintUsed(game) || left(game) <= 1) return;
    if (game.hard === null) game.hard = hardMode;
    game.started = true;
    addEntry(game, "hint");
    commit();
    replay(dials[0], "roll");
  }

  function giveUp() {
    const game = current();
    if (isOver(game)) return;
    game.gaveUp = true;
    finish(game);
  }

  function finish(game) {
    game.slots = game.code.map(String);
    if (game.kind === "daily") {
      stats = L.recordResult(stats, {
        day: game.day,
        won: isWon(game),
        attempts: game.entries.length,
      });
      store.write(KEYS.stats, stats);
    }
    commit();
    $(game.kind === "daily" ? "shareButton" : "playAgainButton").focus();
  }

  function setMode(next) {
    mode = next;
    if (mode === "practice" && !games.practice) newPractice();
    $("lock").classList.remove("shake");
    render();
  }

  function setPracticeLength(length) {
    practiceLength = length;
    newPractice();
    render();
  }

  function setHardMode(on) {
    hardMode = on;
    store.write(KEYS.hard, on);
    render();
  }

  async function copyResult() {
    const game = games.daily;
    let text = L.shareText({
      day: game.day,
      rows: game.entries.map((entry) => (entry.hint ? "hint" : entry.marks)),
      won: isWon(game),
      hard: game.hard === true,
    });
    if (location.protocol === "https:") text += "\n" + location.origin + location.pathname;

    try {
      await navigator.clipboard.writeText(text);
      game.copied = true;
      render();
    } catch {
      // No clipboard access: show the text so it can be copied by hand.
      const box = $("shareFallback");
      box.value = text;
      box.hidden = false;
      box.focus();
      box.select();
    }
  }

  // ---- Rendering ----

  function messageFor(game) {
    const code = game.code.join("");
    if (isWon(game)) {
      const count = game.entries.filter(isGuess).length;
      return `Unlocked in ${count} ${count === 1 ? "guess" : "guesses"}${hintUsed(game) ? " and a hint" : ""}.`;
    }
    if (game.gaveUp) return `The code was ${code}.`;
    if (isOver(game)) return `Out of guesses. The code was ${code}.`;
    return "";
  }

  function buildDials(count) {
    dials = Array.from({ length: count }, (_, i) => {
      const dial = document.createElement("button");
      dial.type = "button";
      dial.className = "dial";
      dial.append(document.createElement("span"));
      dial.addEventListener("click", () => clearSlot(i));
      return dial;
    });
    $("dials").replaceChildren(...dials);
    $("lock").dataset.length = count;
  }

  function render() {
    const game = current();
    const over = isOver(game);
    const daily = game.kind === "daily";
    const nextIndex = over ? -1 : game.slots.indexOf(null);
    const remaining = left(game);

    $("dailyTab").setAttribute("aria-pressed", String(mode === "daily"));
    $("practiceTab").setAttribute("aria-pressed", String(mode === "practice"));
    $("modeNote").hidden = !daily;
    $("modeNote").textContent = daily
      ? `Lock ${game.day}. One code a day, the same for everyone.`
      : "";
    $("lengthRow").hidden = daily;
    document.querySelectorAll("#lengthButtons button").forEach((button) => {
      button.setAttribute("aria-pressed", String(Number(button.textContent) === practiceLength));
    });

    if (dials.length !== game.code.length) buildDials(game.code.length);
    dials.forEach((dial, i) => {
      const digit = game.slots[i];
      const locked = game.locked[i];
      dial.firstChild.textContent = digit ?? "";
      dial.classList.toggle("next", i === nextIndex);
      dial.classList.toggle("locked", locked && !over);
      dial.disabled = over || locked || digit === null;
      dial.setAttribute(
        "aria-label",
        `Digit ${i + 1}: ` +
          (digit === null ? "empty" : locked ? `${digit}, from the hint` : `${digit}. Clear`)
      );
    });

    rivets.forEach((rivet, i) => rivet.classList.toggle("used", i >= remaining));
    $("lock").classList.toggle("open", isWon(game));

    $("attemptsLeft").textContent = `${remaining} ${remaining === 1 ? "guess" : "guesses"} left`;
    $("time").textContent = L.formatTime(game.elapsed);
    $("message").textContent = messageFor(game);

    document.querySelectorAll("#keypad .key").forEach((key) => {
      key.disabled = over || nextIndex === -1;
    });
    $("deleteButton").disabled =
      over || !game.slots.some((digit, i) => digit !== null && !game.locked[i]);
    $("unlockButton").disabled = over || game.slots.includes(null);
    $("hintButton").disabled = over || hintUsed(game) || remaining <= 1;
    $("giveUpButton").disabled = over;

    $("unlockButton").hidden = over;
    $("deleteButton").hidden = over;
    $("endActions").hidden = !over;
    $("shareButton").hidden = !daily;
    $("shareButton").textContent = game.copied ? "Copied" : "Copy result";
    $("playAgainButton").hidden = daily;
    $("nextLock").hidden = !daily;
    if (!daily || !over) $("shareFallback").hidden = true;
    if (daily && over) {
      const minutes = Math.ceil(L.msUntilNextDay() / 60000);
      $("nextLock").textContent =
        `Next lock in ${Math.floor(minutes / 60)}h ${minutes % 60}m. Practice locks are unlimited.`;
    }

    // An unfinished daily game keeps the hard-mode choice it started with.
    const fixed = daily && !over && game.hard !== null;
    const showCounts = fixed ? game.hard : hardMode;
    $("hardMode").checked = showCounts;
    $("hardMode").disabled = fixed;

    renderHistory(game, showCounts);
  }

  function renderHistory(game, showCounts) {
    $("historyEmpty").hidden = game.entries.length > 0;
    const rows = game.entries.map((entry, i) => {
      const row = document.createElement("li");
      const number = document.createElement("span");
      number.className = "number";
      number.textContent = i + 1;
      row.append(number);

      if (entry.hint) {
        const text = document.createElement("span");
        text.className = "hint-row";
        text.textContent = `Hint: the first digit is ${game.code[0]}`;
        row.append(text);
        return row;
      }

      entry.guess.forEach((digit, j) => {
        const tile = document.createElement("span");
        tile.className = showCounts ? "tile" : `tile ${entry.marks[j]}`;
        tile.textContent = digit;
        if (!showCounts) {
          const words = document.createElement("span");
          words.className = "visually-hidden";
          words.textContent = ` ${MARK_WORDS[entry.marks[j]]}, `;
          tile.append(words);
        }
        row.append(tile);
      });

      if (showCounts) {
        const hits = entry.marks.filter((mark) => mark === "hit").length;
        const nears = entry.marks.filter((mark) => mark === "near").length;
        const counts = document.createElement("span");
        counts.className = "counts";
        counts.textContent = `${hits} in place, ${nears} elsewhere`;
        row.append(counts);
      }
      return row;
    });
    $("history").replaceChildren(...rows.reverse()); // newest first
  }

  function showStats() {
    $("statPlayed").textContent = stats.played;
    $("statWinRate").textContent =
      stats.played === 0 ? "0%" : `${Math.round((stats.wins / stats.played) * 100)}%`;
    $("statStreak").textContent = L.currentStreak(stats, L.dayNumber());
    $("statBest").textContent = stats.bestStreak;
    $("statDistribution").replaceChildren(
      ...stats.distribution.map((wins, i) => {
        const cell = document.createElement("li");
        const guesses = document.createElement("span");
        guesses.className = "guesses";
        guesses.textContent = i + 1;
        const count = document.createElement("span");
        count.className = "wins";
        count.textContent = wins;
        cell.append(guesses, count);
        cell.setAttribute("aria-label", `${i + 1} ${i === 0 ? "guess" : "guesses"}: ${wins} ${wins === 1 ? "win" : "wins"}`);
        return cell;
      })
    );
    $("stats").showModal();
  }

  // Restarts a one-shot CSS animation by removing and re-adding its class.
  function replay(element, className) {
    element.classList.remove(className);
    void element.offsetWidth;
    element.classList.add(className);
  }

  // ---- Clock ----

  // Counts only time spent with the page visible and a game under way.
  function tick() {
    const game = current();
    if (!game.started || isOver(game) || document.visibilityState !== "visible") return;
    game.elapsed += 1000;
    $("time").textContent = L.formatTime(game.elapsed);
  }

  function onVisibilityChange() {
    if (document.visibilityState === "hidden") {
      saveDaily();
    } else if (L.dayNumber() !== games.daily.day) {
      // The page was left open past midnight: bring in the new lock.
      games.daily = loadDaily();
      render();
    }
  }

  // ---- Wiring ----

  function onKeyDown(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (document.querySelector("dialog[open]")) return;
    const game = current();

    if (/^[0-9]$/.test(event.key)) {
      pressDigit(event.key);
    } else if (event.key === "Backspace") {
      deleteLast();
    } else if (event.key === "Enter" && !isOver(game) && !game.slots.includes(null)) {
      // Submit the guess whatever has focus. Ignoring key repeat stops a held
      // Enter from also pressing the button that takes focus when the game ends.
      event.preventDefault();
      if (!event.repeat) submitGuess();
    } else if (event.key === "Enter" && event.repeat) {
      event.preventDefault();
    }
  }

  function addButton(parent, label, onClick, className) {
    const button = document.createElement("button");
    button.type = "button";
    if (className) button.className = className;
    button.textContent = label;
    button.addEventListener("click", onClick);
    parent.append(button);
  }

  document.addEventListener("DOMContentLoaded", () => {
    rivets = Array.from({ length: MAX }, () => {
      const rivet = document.createElement("span");
      rivet.className = "rivet";
      return rivet;
    });
    $("rivets").append(...rivets);

    [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].forEach((digit) =>
      addButton($("keypad"), digit, () => pressDigit(digit), "key")
    );
    PRACTICE_LENGTHS.forEach((length) =>
      addButton($("lengthButtons"), length, () => setPracticeLength(length))
    );

    $("dailyTab").addEventListener("click", () => setMode("daily"));
    $("practiceTab").addEventListener("click", () => setMode("practice"));
    $("unlockButton").addEventListener("click", submitGuess);
    $("deleteButton").addEventListener("click", deleteLast);
    $("hintButton").addEventListener("click", useHint);
    $("giveUpButton").addEventListener("click", giveUp);
    $("shareButton").addEventListener("click", copyResult);
    $("playAgainButton").addEventListener("click", () => {
      newPractice();
      render();
    });
    $("helpButton").addEventListener("click", () => $("help").showModal());
    $("statsButton").addEventListener("click", showStats);
    $("hardMode").addEventListener("change", (event) => setHardMode(event.target.checked));
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", saveDaily);
    setInterval(tick, 1000);

    games.daily = loadDaily();
    render();
  });
})();
