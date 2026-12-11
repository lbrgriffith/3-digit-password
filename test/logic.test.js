const test = require("node:test");
const assert = require("node:assert/strict");
const { generateCode, scoreGuess, CODE_LENGTH } = require("../logic.js");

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
