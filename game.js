// UI for Puzzle Padlock. The rules live in logic.js (window.PadlockLogic).
// All state is in the variables below; render() redraws the page from it.
(function () {
  "use strict";

  const L = window.PadlockLogic;
  const MAX = L.MAX_ATTEMPTS;

  const KEYS = {
    hard: "padlock.hardMode",
    sound: "padlock.sound",
    stats: "padlock.stats",
    daily: "padlock.daily",
    vault: "padlock.vault",
    notice: "padlock.notice",
  };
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
  let soundOn = store.read(KEYS.sound, true) !== false;
  let stats = readStats();
  let practiceLength = 3;
  let mode = "daily";
  // The privacy notice must be dismissed once before the game can be played.
  let noticeOpen = store.read(KEYS.notice, false) !== true;
  // games.vault is { week, stage, copied, locks: [game, game, game] }.
  const games = { daily: null, practice: null, vault: null };
  const current = () => (mode === "vault" ? games.vault.locks[games.vault.stage] : games[mode]);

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

  // Puts saved progress back into a fresh game, if it has the right shape.
  function restore(game, saved) {
    const validEntry = (entry) => entry === "hint" || L.isCode(entry, game.code.length);

    if (
      saved &&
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

  const snapshot = (game) => ({
    code: game.code,
    entries: game.entries.map((entry) => (entry.hint ? "hint" : entry.guess)),
    gaveUp: game.gaveUp,
    hard: game.hard,
    elapsed: game.elapsed,
  });

  // Today's lock. Its code is random on each device and is saved with the
  // game, so a reload brings back the same lock and any progress on it.
  // Saved progress without a valid code is dropped: its marks would not
  // match a new code.
  function loadDaily() {
    const day = L.dayNumber();
    const saved = store.read(KEYS.daily, null);
    const mine = saved && saved.day === day && L.isCode(saved.code) ? saved : null;
    return restore(createGame("daily", mine ? mine.code : L.generateCode(), { day }), mine);
  }

  // This week's three locks. A lock can only be reached once the one before
  // it is open, so the saved stage is checked against the restored games.
  function loadVault() {
    const week = L.weekNumber();
    const saved = store.read(KEYS.vault, null);
    const mine =
      saved &&
      saved.week === week &&
      Array.isArray(saved.locks) &&
      L.VAULT_LENGTHS.every((length, i) => saved.locks[i] && L.isCode(saved.locks[i].code, length))
        ? saved
        : null;
    const codes = mine ? mine.locks.map((lock) => lock.code) : L.vaultCodes();
    const locks = codes.map((code, index) =>
      restore(createGame("vault", code, { index }), mine ? mine.locks[index] : null)
    );
    let stage = 0;
    while (stage < locks.length - 1 && isWon(locks[stage]) && mine && mine.stage > stage) stage++;
    return { week, stage, copied: false, locks };
  }

  const vaultDone = (vault) => {
    const game = vault.locks[vault.stage];
    return isOver(game) && (!isWon(game) || vault.stage === vault.locks.length - 1);
  };

  function save() {
    if (games.daily) store.write(KEYS.daily, { day: games.daily.day, ...snapshot(games.daily) });
    if (games.vault) {
      store.write(KEYS.vault, {
        week: games.vault.week,
        stage: games.vault.stage,
        locks: games.vault.locks.map(snapshot),
      });
    }
  }

  function newPractice() {
    games.practice = createGame("practice", L.generateCode(Math.random, practiceLength));
  }

  // Call after anything that changes the current game.
  function commit() {
    if (mode !== "practice") save();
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
    feedback("tick");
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
    if (isWon(game)) {
      feedback("open");
      confetti();
    } else {
      replay($("lock"), "shake");
      feedback("wrong");
    }
  }

  function useHint() {
    const game = current();
    if (isOver(game) || hintUsed(game) || left(game) <= 1) return;
    if (game.hard === null) game.hard = hardMode;
    game.started = true;
    addEntry(game, "hint");
    commit();
    replay(dials[0], "roll");
    feedback("tick");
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
    const next = ["nextLockButton", "shareButton", "playAgainButton"].find((id) => !$(id).hidden);
    $(next).focus();
  }

  function nextVaultLock() {
    const vault = games.vault;
    if (mode !== "vault" || vaultDone(vault) || !isWon(current())) return;
    vault.stage++;
    commit();
  }

  function setMode(next) {
    mode = next;
    if (mode === "practice" && !games.practice) newPractice();
    if (mode === "vault" && !games.vault) games.vault = loadVault();
    $("lock").classList.remove("shake");
    render();
  }

  // From a finished daily lock or vault: straight into a practice lock that
  // can be played, not one that was finished earlier.
  function playPractice() {
    if (games.practice && isOver(games.practice)) newPractice();
    setMode("practice");
  }

  function setPracticeLength(length) {
    practiceLength = length;
    newPractice();
    render();
  }

  function setSound(on) {
    soundOn = on;
    store.write(KEYS.sound, on);
    if (on) feedback("tick");
    render();
  }

  function setHardMode(on) {
    hardMode = on;
    store.write(KEYS.hard, on);
    render();
  }

  async function copyResult() {
    const owner = mode === "vault" ? games.vault : games.daily;
    let text;
    if (mode === "vault") {
      text = L.vaultShareText({
        week: owner.week,
        locks: owner.locks.map((lock) => ({
          won: isWon(lock),
          lost: isOver(lock) && !isWon(lock),
          attempts: lock.entries.length,
        })),
      });
    } else {
      text = L.shareText({
        day: owner.day,
        rows: owner.entries.map((entry) => (entry.hint ? "hint" : entry.marks)),
        won: isWon(owner),
        hard: owner.hard === true,
      });
    }
    if (location.protocol === "https:") text += "\n" + location.origin + location.pathname;

    try {
      await navigator.clipboard.writeText(text);
      owner.copied = true;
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
    const shut = game.kind === "vault" ? " The vault stays shut." : "";
    if (isWon(game)) {
      const count = game.entries.filter(isGuess).length;
      const how = `in ${count} ${count === 1 ? "guess" : "guesses"}${hintUsed(game) ? " and a hint" : ""}.`;
      if (game.kind !== "vault") return `Unlocked ${how}`;
      const total = games.vault.locks.length;
      return game.index === total - 1
        ? `Vault open. Last lock ${how}`
        : `Lock ${game.index + 1} of ${total} open ${how}`;
    }
    if (game.gaveUp) return `The code was ${code}.${shut}`;
    if (isOver(game)) return `Out of guesses. The code was ${code}.${shut}`;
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
    const vault = game.kind === "vault";
    const finished = vault ? vaultDone(games.vault) : over; // nothing more to play in this mode
    const nextIndex = over ? -1 : game.slots.indexOf(null);
    const remaining = left(game);

    $("dailyTab").setAttribute("aria-pressed", String(mode === "daily"));
    $("practiceTab").setAttribute("aria-pressed", String(mode === "practice"));
    $("vaultTab").setAttribute("aria-pressed", String(mode === "vault"));
    $("modeNote").hidden = mode === "practice";
    $("modeNote").textContent = daily
      ? `Lock ${game.day}. One new random code a day.`
      : vault
        ? `Vault ${games.vault.week}, lock ${game.index + 1} of ${games.vault.locks.length}. Three locks a week, each one digit longer.`
        : "";
    $("lengthRow").hidden = mode !== "practice";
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
    const canShare = finished && mode !== "practice";
    const copied = vault ? games.vault.copied : game.copied;
    $("nextLockButton").hidden = !(vault && over && !finished);
    $("shareButton").hidden = !canShare;
    $("shareButton").textContent = copied ? "Copied" : "Copy result";
    $("playAgainButton").hidden = mode !== "practice";
    $("nextLock").hidden = !canShare;
    $("practiceButton").hidden = !canShare;
    if (!canShare) $("shareFallback").hidden = true;
    if (canShare && daily) {
      const minutes = Math.ceil(L.msUntilNextDay() / 60000);
      $("nextLock").textContent =
        `One daily lock a day. Next lock in ${Math.floor(minutes / 60)}h ${minutes % 60}m.`;
    } else if (canShare) {
      $("nextLock").textContent = "A new vault opens every Monday.";
    }

    // An unfinished daily or vault lock keeps the hard-mode choice it started with.
    const fixed = mode !== "practice" && !over && game.hard !== null;
    const showCounts = fixed ? game.hard : hardMode;
    $("hardMode").checked = showCounts;
    $("hardMode").disabled = fixed;
    $("sound").checked = soundOn;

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

  // While the notice is open the game is inert: no clicks, no focus, no keys.
  function showNotice() {
    $("notice").hidden = !noticeOpen;
    $("game").inert = noticeOpen;
    if (noticeOpen) $("noticeButton").focus();
  }

  function dismissNotice() {
    noticeOpen = false;
    store.write(KEYS.notice, true);
    showNotice();
  }

  // Restarts a one-shot CSS animation by removing and re-adding its class.
  function replay(element, className) {
    element.classList.remove(className);
    void element.offsetWidth;
    element.classList.add(className);
  }

  // ---- Confetti ----

  // A burst of paper from above the lock when it opens, drawn on a canvas
  // that covers the window and is removed when the last piece has fallen.
  // Skipped when the player has asked for reduced motion.
  const CONFETTI_COLOURS = ["#d9a441", "#18793f", "#d98a00", "#f3f7f4", "#9aa5a9", "#c8452f"];
  let confettiCanvas = null;

  function confetti() {
    try {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      if (confettiCanvas) confettiCanvas.remove();
      const canvas = document.createElement("canvas");
      canvas.className = "confetti";
      canvas.setAttribute("aria-hidden", "true");
      const scale = window.devicePixelRatio || 1;
      const width = window.innerWidth;
      const height = window.innerHeight;
      canvas.width = width * scale;
      canvas.height = height * scale;
      document.body.append(canvas);
      confettiCanvas = canvas;
      const context = canvas.getContext("2d");
      context.scale(scale, scale);

      const lock = $("lock").getBoundingClientRect();
      const originX = lock.left + lock.width / 2;
      const originY = Math.max(lock.top, 0);
      const pieces = Array.from({ length: 140 }, () => {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.4; // mostly upwards
        const speed = 5 + Math.random() * 9;
        return {
          x: originX,
          y: originY,
          dx: Math.cos(angle) * speed,
          dy: Math.sin(angle) * speed,
          size: 6 + Math.random() * 6,
          spin: Math.random() * Math.PI,
          spinSpeed: (Math.random() - 0.5) * 0.4,
          colour: CONFETTI_COLOURS[Math.floor(Math.random() * CONFETTI_COLOURS.length)],
        };
      });

      let last = null;
      function frame(now) {
        if (confettiCanvas !== canvas) return; // replaced by a newer burst
        const step = last === null ? 1 : Math.min((now - last) / 16.7, 3);
        last = now;
        context.clearRect(0, 0, width, height);
        let visible = false;
        pieces.forEach((piece) => {
          piece.dy += 0.28 * step; // gravity
          piece.dx *= 0.99;
          piece.x += piece.dx * step;
          piece.y += piece.dy * step;
          piece.spin += piece.spinSpeed * step;
          if (piece.y < height + 20) visible = true;
          context.save();
          context.translate(piece.x, piece.y);
          context.rotate(piece.spin);
          context.fillStyle = piece.colour;
          // Squashing the height makes the piece look as if it is tumbling.
          context.fillRect(-piece.size / 2, -piece.size / 4, piece.size, (piece.size / 2) * Math.cos(piece.spin * 2));
          context.restore();
        });
        if (visible) {
          requestAnimationFrame(frame);
        } else {
          canvas.remove();
          confettiCanvas = null;
        }
      }
      requestAnimationFrame(frame);
    } catch {
      // Decoration only; the game carries on without it.
    }
  }

  // ---- Sound and vibration ----

  // Sounds are made with Web Audio, so there are no files to load. The audio
  // context can only start after the player has touched the page.
  const TONES = {
    tick: [{ type: "square", from: 1400, to: 900, at: 0, length: 0.03, volume: 0.05 }],
    wrong: [{ type: "sawtooth", from: 160, to: 90, at: 0, length: 0.22, volume: 0.09 }],
    open: [
      { type: "square", from: 500, to: 300, at: 0, length: 0.05, volume: 0.08 },
      { type: "triangle", from: 660, to: 660, at: 0.09, length: 0.12, volume: 0.12 },
      { type: "triangle", from: 990, to: 990, at: 0.21, length: 0.3, volume: 0.12 },
    ],
  };
  const BUZZES = { tick: 8, wrong: [40, 50, 40], open: [20, 60, 140] };
  let audio = null;

  function feedback(name) {
    if (!soundOn) return;
    try {
      if (navigator.vibrate) navigator.vibrate(BUZZES[name]);
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      audio = audio || new AudioContext();
      if (audio.state === "suspended") audio.resume();
      TONES[name].forEach((tone) => {
        const start = audio.currentTime + tone.at;
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();
        oscillator.type = tone.type;
        oscillator.frequency.setValueAtTime(tone.from, start);
        oscillator.frequency.exponentialRampToValueAtTime(tone.to, start + tone.length);
        gain.gain.setValueAtTime(tone.volume, start);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + tone.length);
        oscillator.connect(gain).connect(audio.destination);
        oscillator.start(start);
        oscillator.stop(start + tone.length);
      });
    } catch {
      // Sound is a nicety; the game carries on without it.
    }
  }

  // ---- Clock ----

  // Counts only time spent with the page visible and a game under way.
  function tick() {
    const game = current();
    if (noticeOpen || !game.started || isOver(game) || document.visibilityState !== "visible") return;
    game.elapsed += 1000;
    $("time").textContent = L.formatTime(game.elapsed);
  }

  function onVisibilityChange() {
    if (document.visibilityState === "hidden") {
      save();
      return;
    }
    // The page may have been left open past midnight, or past Sunday.
    let changed = false;
    if (L.dayNumber() !== games.daily.day) {
      games.daily = loadDaily();
      changed = true;
    }
    if (games.vault && L.weekNumber() !== games.vault.week) {
      games.vault = loadVault();
      changed = true;
    }
    if (changed) render();
  }

  // ---- Wiring ----

  function onKeyDown(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (noticeOpen || document.querySelector("dialog[open]")) return;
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
    $("vaultTab").addEventListener("click", () => setMode("vault"));
    $("nextLockButton").addEventListener("click", nextVaultLock);
    $("practiceButton").addEventListener("click", playPractice);
    $("sound").addEventListener("change", (event) => setSound(event.target.checked));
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
    window.addEventListener("pagehide", save);
    setInterval(tick, 1000);

    $("noticeButton").addEventListener("click", dismissNotice);
    // Belt and braces for browsers without inert: swallow clicks on the game.
    $("game").addEventListener(
      "click",
      (event) => {
        if (!noticeOpen) return;
        event.stopPropagation();
        event.preventDefault();
      },
      true
    );

    games.daily = loadDaily();
    render();
    showNotice();

    // Offline support. Only on the published site (or with ?sw for testing),
    // so files are never served stale while developing locally.
    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.search.includes("sw"))) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
  });
})();
