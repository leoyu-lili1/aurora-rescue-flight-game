# Aurora Rescue · 极光救援

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/leoyu-lili1/aurora-rescue-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/leoyu-lili1/aurora-rescue-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

**Aurora Rescue · 极光救援** is an original single-player flight game: fly a
rescue seaplane over a frozen arctic fjord under the aurora borealis. Drop
supply crates to stranded climbers, thread glowing aurora rings between ice
spires, and land gently on a frozen lake to pick up the survivors.
Everything — terrain, sky, aircraft, instruments and sounds — is drawn and
synthesised in code. No images, no audio files, no network requests.

## How it plays

- **Three missions, one sortie:** ① 空投补给 — drop a crate within 45 m of
  each of 5 climber camps marked by signal flares (6 crates carried);
  ② 极光之环 — thread 6 glowing aurora rings slaloming between ice spires;
  ③ 冰湖迫降救援 — land gently on the frozen-lake strip to pick up the
  survivors. Each mission pays a time bonus against its par time.
- **Fly it like a plane:** throttle sets speed, pitch trades speed for
  altitude, banking turns the nose. Drop below stall speed and the wing gives
  up; burn fuel with the throttle and mind the gauge. Wind gusts push the
  plane sideways and the fjord's updrafts lift it — watch the wind readout.
- **Landings are scored:** a gentle, slow, centre-line touchdown pays up to
  300 points. A hard landing bends the airframe; a crash into an ice spire,
  the snow or an empty tank ends the run.
- **Instruments that are flown, not drawn:** airspeed, altitude, heading
  compass, artificial horizon, throttle, fuel and hull gauges, a live minimap
  and a target arrow that points at the next camp, ring or runway.

## Controls

| Key | Action |
| --- | --- |
| ↑ / ↓ (W / S) | Pitch up / down |
| ← / → (A / D) | Bank left / right |
| Shift / Ctrl (or + / −) | Throttle up / down |
| Space | Drop a supply crate (mission 1) |
| B | Airbrake |
| Mouse | Nudge the stick toward the pointer |
| P | Pause · M mute · R restart · Enter confirm |

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
