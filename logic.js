// Pure game rules: no DOM access. Loaded as a classic script in the browser
// (so the game still runs from file://) and with require() in the tests.
(function (root) {
  "use strict";

  const CODE_LENGTH = 3;
  const MAX_ATTEMPTS = 10;
  const START_SCORE = 100;
  const PENALTY = 10; // cost of a wrong guess, and of the hint

  // Each digit is drawn independently from 0 to 9; repeats are allowed.
  function generateCode(random = Math.random) {
    return Array.from({ length: CODE_LENGTH }, () => Math.floor(random() * 10));
  }

  // Compares a guess with the code. A digit counts at most once: exact
  // position matches are taken first, then right-digit-wrong-place matches
  // are taken from whatever code digits remain.
  function scoreGuess(code, guess) {
    const remaining = [...code];
    let wellPlaced = 0;
    let misplaced = 0;

    guess.forEach((digit, i) => {
      if (digit === code[i]) {
        wellPlaced++;
        remaining[i] = null;
      }
    });

    guess.forEach((digit, i) => {
      if (digit === code[i]) return;
      const index = remaining.indexOf(digit);
      if (index !== -1) {
        misplaced++;
        remaining[index] = null;
      }
    });

    return { wellPlaced, misplaced };
  }

  const api = {
    CODE_LENGTH,
    MAX_ATTEMPTS,
    START_SCORE,
    PENALTY,
    generateCode,
    scoreGuess,
  };

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.PadlockLogic = api;
  }
})(typeof self !== "undefined" ? self : this);
