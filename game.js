// UI for Puzzle Padlock. The rules live in logic.js (window.PadlockLogic).
(function () {
  "use strict";

  const { MAX_ATTEMPTS, START_SCORE, PENALTY, generateCode, scoreGuess } =
    window.PadlockLogic;

  const CONFETTI_MS = 5000;

  let code, attempts, score, history, hintUsed, gameOver;
  let stopConfetti = null;

  const $ = (id) => document.getElementById(id);
  const zones = () => Array.from(document.querySelectorAll(".dropzone"));

  // ---- Game flow ----

  function newGame() {
    code = generateCode();
    attempts = 0;
    score = START_SCORE;
    history = [];
    hintUsed = false;
    gameOver = false;

    if (stopConfetti) stopConfetti();
    zones().forEach((zone) => {
      zone.textContent = "";
      zone.classList.remove("filled", "disabled");
    });
    $("winningMessage").textContent = "";
    $("playAgainButton").hidden = true;
    $("hintButton").disabled = false;
    $("giveUpButton").disabled = false;
    render();
  }

  function submitGuess() {
    if (gameOver) return;
    const guess = zones().map((zone) => zone.textContent);
    if (guess.some((digit) => digit === "")) return;

    const result = scoreGuess(code, guess.map(Number));
    history.unshift({ guess: guess.join(""), ...result });

    if (result.wellPlaced === code.length) {
      endGame("Congratulations! You guessed it right.");
      stopConfetti = startConfetti();
      return;
    }

    attempts++;
    score = Math.max(0, score - PENALTY);
    if (score <= 0 || attempts >= MAX_ATTEMPTS) {
      endGame("Game over. The correct number was " + code.join(""));
      return;
    }

    clearZones();
    render();
  }

  function useHint() {
    if (gameOver || hintUsed || score <= 0) return;
    hintUsed = true;
    score = Math.max(0, score - PENALTY);

    // Reveal the first digit and lock it in place for the rest of the game.
    const first = zones()[0];
    first.textContent = code[0];
    first.classList.add("filled", "disabled");

    $("hintButton").disabled = true;
    render();
  }

  function giveUp() {
    if (gameOver) return;
    score = 0;
    endGame("Game over. The correct number was " + code.join(""));
  }

  function endGame(message) {
    gameOver = true;
    zones().forEach((zone, i) => {
      zone.textContent = code[i];
      zone.classList.add("filled", "disabled");
    });
    $("winningMessage").textContent = message;
    $("hintButton").disabled = true;
    $("giveUpButton").disabled = true;
    $("playAgainButton").hidden = false;
    render();
  }

  // ---- Dropzones ----

  function fillZone(zone, digit) {
    if (gameOver || zone.classList.contains("filled")) return;
    zone.textContent = digit;
    zone.classList.add("filled");
    render();
  }

  // Clicking a filled slot empties it (a hint-locked slot ignores clicks).
  function clearZone(zone) {
    if (gameOver || zone.classList.contains("disabled")) return;
    zone.textContent = "";
    zone.classList.remove("filled");
    render();
  }

  function clearZones() {
    zones().forEach((zone) => {
      if (zone.classList.contains("disabled")) return;
      zone.textContent = "";
      zone.classList.remove("filled");
    });
  }

  // ---- Rendering ----

  function render() {
    $("score").textContent = "Score: " + score;
    $("attemptsNumber").textContent = MAX_ATTEMPTS - attempts;
    $("guessButton").disabled =
      gameOver || zones().some((zone) => zone.textContent === "");

    const list = $("history");
    list.replaceChildren(
      ...history.map((entry) => {
        const row = document.createElement("p");
        const guess = document.createElement("strong");
        guess.textContent = entry.guess;
        row.append(
          guess,
          ` - ${entry.wellPlaced} correct, well placed | ${entry.misplaced} correct, wrongly placed`
        );
        return row;
      })
    );
  }

  // ---- Dragging digits (Hammer.js pan) ----

  function setUpDragging() {
    if (typeof Hammer === "undefined") {
      console.error("Hammer.js is not loaded");
      return;
    }
    document.querySelectorAll(".draggable").forEach((tile) => {
      const hammer = new Hammer.Manager(tile);
      hammer.add(new Hammer.Pan({ direction: Hammer.DIRECTION_ALL, threshold: 10 }));

      hammer.on("pan", (ev) => {
        tile.classList.add("dragging");
        tile.style.transform = `translate(${ev.deltaX}px, ${ev.deltaY}px)`;
      });

      hammer.on("panend pancancel", (ev) => {
        // Move the tile out of the way first so elementFromPoint sees what is under it.
        tile.classList.remove("dragging");
        tile.style.transform = "";
        if (ev.type !== "panend") return;
        const target = document.elementFromPoint(ev.center.x, ev.center.y);
        if (target && target.classList.contains("dropzone")) {
          fillZone(target, tile.dataset.number);
        }
      });
    });
  }

  // ---- Confetti ----

  // Starts a burst that removes itself after CONFETTI_MS. Returns a function
  // that stops it early.
  function startConfetti() {
    const canvas = document.createElement("canvas");
    canvas.className = "confetti";
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    document.body.appendChild(canvas);
    const ctx = canvas.getContext("2d");

    const pieces = Array.from({ length: 100 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      size: (Math.random() * 0.5 + 0.75) * 15,
      gravity: Math.random() * 0.01 + 0.01,
      rotation: Math.PI * 2 * Math.random(),
      rotationSpeed: Math.PI * 2 * Math.random() * 0.001,
      color: `rgb(${[0, 0, 0].map(() => Math.floor(Math.random() * 256)).join(", ")})`,
      velocityX: Math.random() * 2 - 1,
      velocityY: Math.random() * -3 - 1,
    }));

    let frame;
    const stop = () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      canvas.remove();
      if (stopConfetti === stop) stopConfetti = null;
    };
    const timer = setTimeout(stop, CONFETTI_MS);

    (function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      pieces.forEach((p) => {
        p.x += p.velocityX;
        p.y += p.velocityY;
        p.velocityY += p.gravity;
        p.rotation += p.rotationSpeed;
        ctx.save();
        ctx.fillStyle = p.color;
        ctx.translate(p.x + p.size / 2, p.y + p.size / 2);
        ctx.rotate(p.rotation);
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        ctx.restore();
      });
      frame = requestAnimationFrame(draw);
    })();

    return stop;
  }

  // ---- Wiring ----

  document.addEventListener("DOMContentLoaded", () => {
    $("guessButton").addEventListener("click", submitGuess);
    $("hintButton").addEventListener("click", useHint);
    $("giveUpButton").addEventListener("click", giveUp);
    $("playAgainButton").addEventListener("click", newGame);
    zones().forEach((zone) =>
      zone.addEventListener("click", () => clearZone(zone))
    );

    const instructions = new bootstrap.Modal($("instructionsModal"));
    $("instructionButton").addEventListener("click", () => instructions.show());

    setUpDragging();
    newGame();
  });
})();
