# Puzzle Padlock

<img src="./ppad.png" alt="Puzzle Padlock" width="175" style="height: auto;" />

Puzzle Padlock is a small browser game: crack a combination lock in 10 guesses or fewer. There is one daily lock, the same for everyone, a weekly vault of three locks, and unlimited practice locks.

## Play

```bash
git clone https://github.com/lbrgriffith/3-digit-password.git
cd 3-digit-password
```

Then open `index.html` in a browser. There is nothing to install or build. It has no dependencies. The page loads two fonts from Google Fonts and falls back to system fonts when offline.

## How to play

- Tap the number pad, or type digits on your keyboard, to fill the dials.
- Tap a dial to clear it, or press **Delete** (Backspace) to remove the last digit.
- Press **Unlock** (Enter) to submit the guess. The result appears under Guesses, newest first.
- Each digit is 0 to 9, and a digit can appear more than once.

Each digit of a guess is marked:

| Mark | Meaning |
| --- | --- |
| Solid green | Right digit, right place |
| Amber ring | Right digit, wrong place |
| Dimmed | Not in the code |

**Hard mode** hides the marks and only tells you how many digits are in place and how many are elsewhere. On the daily lock it is fixed once you make your first guess.

**Hint** reveals the first digit and locks it in place, once per game. It uses one of your 10 guesses.

## Daily, practice and the vault

- **Daily**: one 3-digit code a day, the same for everyone, changing at your local midnight. You get one go. Progress is saved, so closing the page does not reset it.
- **Practice**: as many locks as you like, with 3, 4 or 5 digits. Practice games are not counted in your stats.
- **Vault**: three locks in a row with 3, 4 and 5 digits, the same for everyone each week and new every Monday. Each lock gets 10 guesses. Fail one and the vault stays shut for the week. Vault games are not counted in your stats, but the result can be copied.

When you finish the daily lock, **Copy result** puts a summary on your clipboard that shows the colours of each guess but not the digits:

```
Puzzle Padlock #12 3/10
⬛🟨⬛
💡
🟩🟩🟩
```

**Stats** shows games played, how often you unlocked, your current and best streak of daily wins, and how many guesses your wins took. Stats and progress are stored in your browser only; clearing site data resets them.

## Sound, offline play and installing

- **Sound and vibration** can be switched off with the checkbox at the bottom of the page.
- On the published site the game keeps working offline after the first visit, and your browser can install it as an app (for example "Add to Home Screen" on a phone). Neither applies when you open `index.html` straight from disk.

## Development

The rules (`logic.js`) are separate from the page code (`game.js`) and have tests. They need Node.js 18 or later and no packages:

```bash
node --test
```

## Contributing

Suggestions and fixes are welcome: fork the repository, make your change on a branch, run `node --test`, and open a pull request.

## License

Distributed under the MIT License. See `LICENSE.txt`.
