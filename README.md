# best-racing-game

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/ngadukun/best-racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/ngadukun/best-racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Neon Drift Loop — a top-down 2D neon drift racer. One closed circuit with a fast straight, a sweeping right side, a tight hairpin and a chicane kink: 3 laps, 4 checkpoint gates that must be passed in order (cutting the infield never counts), a drift model with smoke and skid marks, grass that slows you off the road, and an AI rival, VEX, who rubber-bands to keep the field close. Countdown start, live lap / time / best-lap / speed HUD, and a results screen with total time and best lap.

## Run it

```sh
cd game && python3 -m http.server 8080
```

Then open http://localhost:8080 in desktop Chrome. No build step, no network requests — every file the game loads sits under `game/`.

## Controls

- Arrows / WASD — steer, accelerate, brake / reverse
- SPACE — drift (tail steps out, smoke and skid marks)
- P — pause, R — restart, Enter / click — start

## What makes it original

- The track is a single hand-laid loop: bottom straight, hairpin, chicane — a shape you can recognise from one screenshot, drawn entirely in code (canvas shapes, no external art).
- Checkpoint gates make the finish line mean something: a lap only counts after all four green gates, so there is no shortcut.
- The rival is not on rails: VEX steers at a point ahead on the racing line, lifts for tight corners, and pushes harder when it falls behind.
- All sound is synthesized live with WebAudio (engine hum, countdown beeps, checkpoint chimes) — no audio files.

---

<sub>Entered on [make.fun](https://make.fun/?ref=76a09jb0&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
