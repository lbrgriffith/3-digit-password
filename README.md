# Puzzle Padlock

<img src="./ppad.png" alt="Puzzle Padlock" width="175" style="height: auto;" />

Puzzle Padlock is a small browser game: crack a combination lock in 10 guesses or fewer. There is one random daily lock, a weekly vault of three locks, and unlimited practice locks.

**Play it now: [puzzle-padlock.pages.dev](https://puzzle-padlock.pages.dev)**

This is **version 2**, a complete rewrite of the 2023 original.

## What's new in version 2

| | Version 1 (2023) | Version 2 |
| --- | --- | --- |
| Games | One random 3-digit code per page load | A daily lock, a weekly vault of three locks, and practice locks of 3, 4 or 5 digits |
| Feedback | Counts of digits in place and elsewhere | A mark on every digit, with the counts kept as Hard mode |
| Input | Drag-and-drop number tiles | Number pad and keyboard |
| Progress | Lost on reload | The daily lock, the vault, stats and streaks are saved in the browser |
| Sharing | None | A spoiler-free result to copy |
| Offline | No | Works offline and can be installed as an app |
| Code | Bootstrap and Hammer.js from CDNs, no tests | No dependencies, no requests to other sites, rules covered by tests |

Version 1 is still in the history, at commit `7a1af5d`.

## Play

The game is live at [puzzle-padlock.pages.dev](https://puzzle-padlock.pages.dev). To run your own copy instead:

```bash
git clone https://github.com/lbrgriffith/3-digit-password.git
cd 3-digit-password
```

Then open `index.html` in a browser. There is nothing to install or build, and it has no dependencies.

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

- **Daily**: one random 3-digit code a day, different on every device, changing at your local midnight. You get one go. Progress is saved, so closing the page does not reset it.
- **Practice**: as many locks as you like, with 3, 4 or 5 digits. Practice games are not counted in your stats.
- **Vault**: three locks in a row with 3, 4 and 5 digits, picked at random and new every Monday. Each lock gets 10 guesses. Fail one and the vault stays shut for the week. Vault games are not counted in your stats, but the result can be copied.

When you finish the daily lock, **Copy result** puts a summary on your clipboard that shows the colours of each guess but not the digits:

```
Puzzle Padlock #12 3/10
⬛🟨⬛
💡
🟩🟩🟩
```

**Stats** shows games played, how often you unlocked, your current and best streak of daily wins, and how many guesses your wins took. Stats and progress are stored in your browser only; clearing site data resets them.

## Sound, offline play and installing

- **Sound and vibration** can be switched off with the switch at the bottom of the page.
- On the live site, or any copy served over HTTPS, the game keeps working offline after the first visit, and your browser can install it as an app (for example "Add to Home Screen" on a phone). Neither applies when you open `index.html` straight from disk.

## Privacy and security

- **No accounts, cookies, analytics or ads.** The page loads nothing from any other site: the scripts, styles, icons and both fonts are files in this repository.
- **Your progress stays on your device.** The daily lock, the vault, stats and the two settings are kept in your browser's `localStorage` and are never sent anywhere. Clearing site data removes them.
- **Copy result only writes to the clipboard**, and only when you press the button. The game never reads it.
- **The codes are not secret.** Each code is picked at random in your browser and kept in `localStorage` with your progress, so anyone using your browser can read it there. This is a puzzle, not a security product.
- Whoever hosts the game sees what any web host sees (IP address and browser type in its request logs).

The full [privacy policy](https://puzzle-padlock.pages.dev/privacy.html) is on the site and in `privacy.html`. To report a security problem, open an issue on GitHub.

## Hosting

The game is a folder of static files, so any static host works: there is no build command, and the folder to publish is the repository root. It must be served over HTTPS for offline play and installing to work.

The live site runs on Cloudflare Pages, which publishes the `main` branch on every push.

`_headers` sets a Content-Security-Policy (`default-src 'self'`) and other security headers, and stops the service worker from being cached. Cloudflare Pages and Netlify read that file; on another host, set the same headers in its own configuration.

## Development

The rules (`logic.js`) are separate from the page code (`game.js`) and have tests. They need Node.js 18 or later and no packages:

```bash
node --test
```

## Contributing

Suggestions and fixes are welcome: fork the repository, make your change on a branch, run `node --test`, and open a pull request. Please keep the game free of dependencies and of requests to other sites.

## License

Distributed under the MIT License. See `LICENSE.txt`.

The fonts in `fonts/`, Big Shoulders Display and Familjen Grotesk, are under the SIL Open Font License; each licence is next to its font.
