const test = require("node:test");
const assert = require("node:assert/strict");
const {
  CODE_LENGTH,
  generateCode,
  markGuess,
  scoreGuess,
  dayNumber,
  msUntilNextDay,
  dailyCode,
  emptyStats,
  recordResult,
  currentStreak,
  shareText,
  formatTime,
  VAULT_LENGTHS,
  weekNumber,
  vaultCodes,
  vaultShareText,
} = require("../logic.js");

test("generateCode returns three digits from 0 to 9", () => {
  for (let i = 0; i < 500; i++) {
    const code = generateCode();
    assert.equal(code.length, CODE_LENGTH);
    code.forEach((d) => assert.ok(Number.isInteger(d) && d >= 0 && d <= 9));
  }
});

test("generateCode can start with 0 and can end with 9", () => {
  assert.deepEqual(generateCode(() => 0), [0, 0, 0]);
  assert.deepEqual(generateCode(() => 0.999), [9, 9, 9]);
});

test("exact match scores three well placed", () => {
  assert.deepEqual(scoreGuess([1, 2, 3], [1, 2, 3]), { wellPlaced: 3, misplaced: 0 });
});

test("no shared digits scores nothing", () => {
  assert.deepEqual(scoreGuess([1, 2, 3], [4, 5, 6]), { wellPlaced: 0, misplaced: 0 });
});

test("right digits in the wrong places are misplaced", () => {
  assert.deepEqual(scoreGuess([1, 2, 3], [3, 1, 2]), { wellPlaced: 0, misplaced: 3 });
  assert.deepEqual(scoreGuess([1, 2, 3], [1, 3, 2]), { wellPlaced: 1, misplaced: 2 });
});

test("a repeated guess digit is not counted more often than the code has it", () => {
  assert.deepEqual(scoreGuess([1, 2, 3], [1, 1, 1]), { wellPlaced: 1, misplaced: 0 });
  assert.deepEqual(scoreGuess([1, 2, 3], [2, 2, 2]), { wellPlaced: 1, misplaced: 0 });
  assert.deepEqual(scoreGuess([1, 2, 3], [4, 1, 1]), { wellPlaced: 0, misplaced: 1 });
});

test("a repeated code digit can match twice", () => {
  assert.deepEqual(scoreGuess([1, 1, 2], [1, 2, 1]), { wellPlaced: 1, misplaced: 2 });
  assert.deepEqual(scoreGuess([1, 1, 2], [2, 1, 1]), { wellPlaced: 1, misplaced: 2 });
  assert.deepEqual(scoreGuess([7, 7, 7], [7, 0, 7]), { wellPlaced: 2, misplaced: 0 });
});

test("an exact match is not also counted as misplaced", () => {
  assert.deepEqual(scoreGuess([1, 2, 1], [1, 1, 3]), { wellPlaced: 1, misplaced: 1 });
});

test("scoreGuess does not change its arguments", () => {
  const code = [1, 2, 3];
  const guess = [3, 2, 1];
  scoreGuess(code, guess);
  assert.deepEqual(code, [1, 2, 3]);
  assert.deepEqual(guess, [3, 2, 1]);
});

test("markGuess marks each digit by position", () => {
  assert.deepEqual(markGuess([1, 2, 3], [1, 2, 3]), ["hit", "hit", "hit"]);
  assert.deepEqual(markGuess([1, 2, 3], [4, 5, 6]), ["miss", "miss", "miss"]);
  assert.deepEqual(markGuess([1, 2, 3], [1, 3, 5]), ["hit", "near", "miss"]);
});

test("markGuess gives a near to the first spare copy only", () => {
  assert.deepEqual(markGuess([1, 2, 3], [4, 1, 1]), ["miss", "near", "miss"]);
  assert.deepEqual(markGuess([1, 2, 3], [1, 1, 1]), ["hit", "miss", "miss"]);
  assert.deepEqual(markGuess([1, 2, 1], [1, 1, 3]), ["hit", "near", "miss"]);
});

test("markGuess takes hits before nears", () => {
  // The second 2 is a hit, so the first 2 has no spare copy left to match.
  assert.deepEqual(markGuess([5, 2, 7], [2, 2, 9]), ["miss", "hit", "miss"]);
});

test("generateCode makes longer codes for practice", () => {
  assert.equal(generateCode(Math.random, 5).length, 5);
  assert.deepEqual(markGuess([1, 2, 3, 4, 5], [5, 2, 9, 4, 1]), ["near", "hit", "miss", "hit", "near"]);
});

test("dayNumber counts local calendar days from 11 December 2026", () => {
  assert.equal(dayNumber(new Date(2026, 11, 11, 0, 0, 0)), 1);
  assert.equal(dayNumber(new Date(2026, 11, 11, 23, 59, 59)), 1);
  assert.equal(dayNumber(new Date(2026, 11, 12, 0, 0, 0)), 2);
  assert.equal(dayNumber(new Date(2027, 0, 1, 12)), 22);
  // Across a daylight-saving change the count still moves one per day.
  assert.equal(dayNumber(new Date(2027, 2, 29, 12)) - dayNumber(new Date(2027, 2, 28, 12)), 1);
});

test("msUntilNextDay is the time left to local midnight", () => {
  assert.equal(msUntilNextDay(new Date(2026, 11, 11, 23, 0, 0)), 60 * 60 * 1000);
  assert.equal(msUntilNextDay(new Date(2026, 11, 31, 23, 59, 0)), 60 * 1000);
});

test("dailyCode is the same every time for a day, and three digits", () => {
  for (let day = 1; day <= 400; day++) {
    const code = dailyCode(day);
    assert.deepEqual(code, dailyCode(day));
    assert.equal(code.length, 3);
    code.forEach((d) => assert.ok(Number.isInteger(d) && d >= 0 && d <= 9));
  }
});

test("dailyCode varies from day to day and uses every digit", () => {
  const codes = Array.from({ length: 400 }, (_, i) => dailyCode(i + 1).join(""));
  assert.ok(new Set(codes).size > 300);
  let repeats = 0;
  for (let i = 1; i < codes.length; i++) if (codes[i] === codes[i - 1]) repeats++;
  assert.ok(repeats <= 2);
  for (let position = 0; position < 3; position++) {
    assert.equal(new Set(codes.map((c) => c[position])).size, 10);
  }
});

test("recordResult counts wins, the distribution and a running streak", () => {
  let stats = emptyStats();
  stats = recordResult(stats, { day: 5, won: true, attempts: 4 });
  stats = recordResult(stats, { day: 6, won: true, attempts: 4 });
  stats = recordResult(stats, { day: 7, won: true, attempts: 10 });
  assert.equal(stats.played, 3);
  assert.equal(stats.wins, 3);
  assert.equal(stats.streak, 3);
  assert.equal(stats.bestStreak, 3);
  assert.equal(stats.distribution[3], 2);
  assert.equal(stats.distribution[9], 1);
});

test("a loss or a missed day resets the streak but keeps the best", () => {
  let stats = emptyStats();
  stats = recordResult(stats, { day: 1, won: true, attempts: 3 });
  stats = recordResult(stats, { day: 2, won: true, attempts: 3 });
  const lost = recordResult(stats, { day: 3, won: false, attempts: 10 });
  assert.equal(lost.streak, 0);
  assert.equal(lost.bestStreak, 2);
  assert.equal(lost.played, 3);
  assert.equal(lost.wins, 2);
  const skipped = recordResult(stats, { day: 4, won: true, attempts: 2 });
  assert.equal(skipped.streak, 1);
  assert.equal(skipped.bestStreak, 2);
});

test("recordResult counts a day once and does not change its input", () => {
  const start = emptyStats();
  const once = recordResult(start, { day: 9, won: true, attempts: 2 });
  assert.equal(recordResult(once, { day: 9, won: true, attempts: 2 }), once);
  assert.deepEqual(start, emptyStats());
});

test("currentStreak lasts through the next day, then lapses", () => {
  const stats = recordResult(emptyStats(), { day: 10, won: true, attempts: 5 });
  assert.equal(currentStreak(stats, 10), 1);
  assert.equal(currentStreak(stats, 11), 1);
  assert.equal(currentStreak(stats, 12), 0);
  assert.equal(currentStreak(emptyStats(), 1), 0);
});

test("shareText shows colours only, with the hint and hard mode noted", () => {
  const rows = [["miss", "near", "miss"], "hint", ["hit", "hit", "hit"]];
  assert.equal(
    shareText({ day: 12, rows, won: true, hard: false }),
    "Puzzle Padlock #12 3/10\n⬛🟨⬛\n💡\n🟩🟩🟩"
  );
  assert.equal(
    shareText({ day: 12, rows: [["miss", "miss", "miss"]], won: false, hard: true }),
    "Puzzle Padlock #12 X/10 hard\n⬛⬛⬛"
  );
  assert.ok(!/[0-9]/.test(shareText({ day: 12, rows, won: true }).split("\n").slice(1).join("")));
});

test("formatTime shows minutes and seconds", () => {
  assert.equal(formatTime(0), "0:00");
  assert.equal(formatTime(59999), "0:59");
  assert.equal(formatTime(61000), "1:01");
  assert.equal(formatTime(3725000), "62:05");
});

test("weekNumber changes on Monday", () => {
  assert.equal(weekNumber(new Date(2026, 11, 11, 12)), 1); // Friday
  assert.equal(weekNumber(new Date(2026, 11, 13, 23, 59)), 1); // Sunday
  assert.equal(weekNumber(new Date(2026, 11, 14, 0, 0)), 2); // Monday
  assert.equal(weekNumber(new Date(2026, 11, 20, 12)), 2);
  assert.equal(weekNumber(new Date(2026, 11, 21, 12)), 3);
});

test("vaultCodes gives the same three locks all week, 3 to 5 digits", () => {
  assert.deepEqual(VAULT_LENGTHS, [3, 4, 5]);
  for (let week = 1; week <= 60; week++) {
    const codes = vaultCodes(week);
    assert.deepEqual(codes, vaultCodes(week));
    assert.deepEqual(codes.map((code) => code.length), [3, 4, 5]);
    codes.flat().forEach((d) => assert.ok(Number.isInteger(d) && d >= 0 && d <= 9));
  }
});

test("vaultCodes differ between weeks", () => {
  const seen = new Set(Array.from({ length: 60 }, (_, i) => vaultCodes(i + 1).map((c) => c.join("")).join("-")));
  assert.equal(seen.size, 60);
});

test("vaultShareText shows each lock without digits from the codes", () => {
  assert.equal(
    vaultShareText({ week: 2, locks: [{ won: true, attempts: 4 }, { won: true, attempts: 7 }, { won: true, attempts: 10 }] }),
    "Puzzle Padlock vault #2 3/3 locks\n🔓 4/10\n🔓 7/10\n🔓 10/10"
  );
  assert.equal(
    vaultShareText({ week: 2, locks: [{ won: true, attempts: 4 }, { won: false, lost: true, attempts: 10 }, { won: false, attempts: 0 }] }),
    "Puzzle Padlock vault #2 1/3 locks\n🔓 4/10\n🔒 X/10\n🔒 -"
  );
  // Giving up before any guess still counts as a lock that beat the player.
  assert.equal(
    vaultShareText({ week: 3, locks: [{ won: false, lost: true, attempts: 0 }, { won: false, attempts: 0 }, { won: false, attempts: 0 }] }),
    "Puzzle Padlock vault #3 0/3 locks\n🔒 X/10\n🔒 -\n🔒 -"
  );
});
