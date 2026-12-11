// Pure game rules: no DOM access and no storage. Loaded as a classic script
// in the browser (so the game still runs from file://) and with require() in
// the tests.
(function (root) {
  "use strict";

  const CODE_LENGTH = 3; // the daily lock; practice games can be longer
  const MAX_ATTEMPTS = 10;
  const DAY_MS = 24 * 60 * 60 * 1000;
  const FIRST_DAY = Date.UTC(2026, 11, 11); // lock #1 is 11 December 2026

  // ---- Codes and guesses ----

  // Each digit is drawn independently from 0 to 9; repeats are allowed.
  function generateCode(random = Math.random, length = CODE_LENGTH) {
    return Array.from({ length }, () => Math.floor(random() * 10));
  }

  // Marks each guess digit as "hit" (right digit, right place), "near"
  // (right digit, wrong place) or "miss". A code digit is used at most once:
  // hits are taken first, then nears from whatever code digits remain.
  function markGuess(code, guess) {
    const remaining = [...code];
    const marks = guess.map((digit, i) => {
      if (digit !== code[i]) return "miss";
      remaining[i] = null;
      return "hit";
    });

    guess.forEach((digit, i) => {
      if (marks[i] === "hit") return;
      const index = remaining.indexOf(digit);
      if (index !== -1) {
        marks[i] = "near";
        remaining[index] = null;
      }
    });

    return marks;
  }

  // The same result as counts, for hard mode.
  function scoreGuess(code, guess) {
    const marks = markGuess(code, guess);
    return {
      wellPlaced: marks.filter((m) => m === "hit").length,
      misplaced: marks.filter((m) => m === "near").length,
    };
  }

  // ---- The daily lock ----

  // Counts calendar days in the player's own time zone, so the lock changes
  // at their midnight. 11 December 2026 is day 1.
  function dayNumber(date = new Date()) {
    const local = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
    return Math.round((local - FIRST_DAY) / DAY_MS) + 1;
  }

  function msUntilNextDay(date = new Date()) {
    const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
    return next - date;
  }

  // A small deterministic generator (mulberry32), so one day number always
  // gives the same code on every device.
  function seededRandom(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function dailyCode(day) {
    // Scramble the day first: neighbouring seeds would give related codes.
    return generateCode(seededRandom(Math.imul(day, 0x9e3779b1) ^ 0x5f3759df));
  }

  // ---- The weekly vault ----

  const VAULT_LENGTHS = [3, 4, 5]; // three locks, opened in this order

  // Weeks run Monday to Sunday in the player's time zone. Week 1 is the
  // week of 11 December 2026 (a Friday), so day 4 starts week 2.
  function weekNumber(date = new Date()) {
    return Math.floor((dayNumber(date) + 3) / 7) + 1;
  }

  function vaultCodes(week) {
    return VAULT_LENGTHS.map((length, i) =>
      generateCode(seededRandom(Math.imul(week * 3 + i, 0x85ebca6b) ^ 0xc2b2ae35), length)
    );
  }

  // ---- Stats for the daily lock ----

  function emptyStats() {
    return {
      played: 0,
      wins: 0,
      streak: 0,
      bestStreak: 0,
      lastWonDay: null,
      lastPlayedDay: null,
      distribution: Array(MAX_ATTEMPTS).fill(0), // wins by attempts used, 1 to 10
    };
  }

  // Returns new stats with one finished daily game added. A day is only
  // counted once.
  function recordResult(stats, { day, won, attempts }) {
    if (stats.lastPlayedDay === day) return stats;
    const next = { ...stats, distribution: [...stats.distribution] };
    next.played++;
    next.lastPlayedDay = day;
    if (won) {
      next.wins++;
      next.streak = stats.lastWonDay === day - 1 ? stats.streak + 1 : 1;
      next.bestStreak = Math.max(next.bestStreak, next.streak);
      next.lastWonDay = day;
      next.distribution[attempts - 1]++;
    } else {
      next.streak = 0;
    }
    return next;
  }

  // A streak survives until a day is missed, so it still counts today if the
  // last win was yesterday.
  function currentStreak(stats, day) {
    return stats.lastWonDay !== null && stats.lastWonDay >= day - 1 ? stats.streak : 0;
  }

  // ---- Sharing ----

  const SHARE_MARKS = { hit: "🟩", near: "🟨", miss: "⬛" };

  // A spoiler-free summary: colours only, no digits. Each row is an array of
  // marks, or the string "hint". Rows are in the order they were played.
  function shareText({ day, rows, won, hard }) {
    const result = won ? rows.length : "X";
    const lines = rows.map((row) =>
      row === "hint" ? "💡" : row.map((mark) => SHARE_MARKS[mark]).join("")
    );
    return [`Puzzle Padlock #${day} ${result}/${MAX_ATTEMPTS}${hard ? " hard" : ""}`, ...lines].join("\n");
  }

  // One line per lock: guesses used if it was opened, X if it beat the
  // player, a dash if it was never reached.
  function vaultShareText({ week, locks }) {
    const opened = locks.filter((lock) => lock.won).length;
    const lines = locks.map((lock) => {
      if (lock.won) return `🔓 ${lock.attempts}/${MAX_ATTEMPTS}`;
      return lock.lost ? `🔒 X/${MAX_ATTEMPTS}` : "🔒 -";
    });
    return [`Puzzle Padlock vault #${week} ${opened}/${locks.length} locks`, ...lines].join("\n");
  }

  function formatTime(ms) {
    const seconds = Math.floor(ms / 1000);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  }

  const api = {
    CODE_LENGTH,
    MAX_ATTEMPTS,
    generateCode,
    markGuess,
    scoreGuess,
    dayNumber,
    msUntilNextDay,
    dailyCode,
    VAULT_LENGTHS,
    weekNumber,
    vaultCodes,
    emptyStats,
    recordResult,
    currentStreak,
    shareText,
    vaultShareText,
    formatTime,
  };

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.PadlockLogic = api;
  }
})(typeof self !== "undefined" ? self : this);
