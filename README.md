# Puzzle Padlock

<img src="./ppad.png" alt="Puzzle Padlock" width="175" style="height: auto;" />

Puzzle Padlock is a small browser game: crack a randomly generated 3-digit code in 10 attempts or fewer. After each guess the game tells you how many digits are correct and in the right place, and how many are correct but in the wrong place.

## Play

```bash
git clone https://github.com/lbrgriffith/3-digit-password.git
cd 3-digit-password
```

Then open `index.html` in a browser. There is nothing to install or build. The page loads Bootstrap and Hammer.js from a CDN, so it needs an internet connection.

## How to play

- Drag a number from the number pad onto each of the three slots. Click a filled slot to empty it.
- Press **UNLOCK** to submit the guess. The result appears in the history, newest first.
- Each digit is 0 to 9, and a digit can appear more than once.
- **Hint** reveals the first digit and locks it in place. It can be used once per game.
- **Quit** ends the game and shows the code.
- **Play again** starts a new game with a new code.

## Scoring

You start with 100 points. Each wrong guess costs 10 points, and so does the hint. Quitting sets the score to 0. The game ends when you crack the code, use all 10 attempts, or reach 0 points, so using the hint leaves you 9 guesses.

## Development

The rules (`logic.js`) are separate from the page code (`game.js`) and have tests. They need Node.js 18 or later and no packages:

```bash
node --test
```

## Contributing

Suggestions and fixes are welcome: fork the repository, make your change on a branch, run `node --test`, and open a pull request.

## License

Distributed under the MIT License. See `LICENSE.txt`.
