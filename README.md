# Fogline Candle

Formerly called "Fogline"; renamed to "Fogline Candle" on 2026-12-10.

A bright, vertical browser climber built with HTML5 Canvas 2D, TypeScript, Vite, and the Web Audio API. Guide **Wick**, a small candle-headed sprite, up a crumbling floating tower while rising lavender fog chases from below—grabbing lanterns to push the fog back and embers for score.

## Features

- **Responsive 60 Hz fixed-timestep physics** with render interpolation, variable jump height, 100 ms coyote time, 120 ms jump buffer, and seamless horizontal screen wrap.
- **48 hand-authored chunks** (12 per band) stitched with a deterministic seeded RNG so every jump is reachable (`≤ 1.9 m` vertical, `≤ 3.5 m` horizontal with wrap).
- **5 platform types:** Stone, Crumble (`0.6 s` drop), Mover (`2 m/s` over `3 m`), Bouncer (`17 m/s` spring-flower launch), and Cloud (`1.5 s` vanish).
- **4 height bands:** Garden (`0–30 m`), Belfry (`30–70 m`), Stormdeck (`70–120 m`, light rain + percussion layer), and Starspire (`120 m+`, stars & aurora).
- **2 game modes:** Endless climb and **Summit Mode** (ring the golden 200 m Summit Bell for a timed victory).
- **Cosmetic flame unlocks** at `30 / 70 / 120 / 200 m` best height, persisted in `localStorage`.
- **100% procedural original art & Web Audio synth:** ~90 s original 110 BPM plucky music loop with >70 m percussion layer, 9 procedural SFX, fog-near muffling & low drone, mute toggle, and persistent volume sliders. Zero external runtime assets or network calls.

## Running Locally

```bash
npm install
npm run dev      # Start local Vite dev server
npm test         # Run Vitest unit & 1,000-seed reachability tests
npm run build    # Type-check and build static bundle into dist/
npm run preview  # Preview the production dist/ build
```

## Controls

| Action | Keyboard | Mouse | Touch |
|---|---|---|---|
| Move left / right | `A` / `D` or `←` / `→` | — | Bottom-left virtual buttons |
| Jump (hold = higher) | `Space` / `W` / `↑` | Left click | Bottom-right Jump button |
| Pause / Resume | `Esc` / `P` | Pause icon | Top-right Pause icon |
| Mute / Unmute | `M` | Music icon | Top-right Music icon |
| Start / Retry | `Enter` / `Space` | Click button | Tap button |

Touch controls appear automatically on touch devices (multi-touch supported for simultaneous move + jump) and stay hidden on desktop non-touch browsers. Pausing happens automatically on tab blur.

## URL Parameters

- `?seed=CODE` — Start with a specific deterministic tower seed (also shareable via the **Copy Link** button on Pause/Results).
- `?mode=summit` — Pre-select **Summit (200 m)** mode on load.
- `?record=1` — Clean capture mode: hides touch controls and displays a compact run timer.
- `?qa` — Enables `window.__fogline` inspection/debug helpers for automated smoke testing (completely absent without `?qa`).

## Deploying `dist/` to GitHub Pages

`vite.config.ts` sets `base: './'`, so the static output in `dist/` works from any subpath (for example, `https://mikenev.github.io/fogline-candle/`):

1. Run `npm run build` to produce `dist/`.
2. Publish the contents of `dist/` to your `gh-pages` branch (or configure GitHub Pages to serve the `dist/` directory).
