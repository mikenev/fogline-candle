# Fogline — Game Design Doc (Prompt Duel entry)

> **Rename note (2026-12-10):** The game was renamed to **Fogline Candle** before launch. The name "Fogline" is kept below as historical.

**Date:** 2026-12-10 · **Source:** Trending ideas daily digest, idea #2 (idea #1, the push-your-luck roulette game, already has a design doc: 2026-12-09-cauldron-gambit.md) · **Status:** Design only. Not approved for implementation or publishing.
**Audience:** Lead Developer Bot + Game Dev, Art Dev, Audio Dev, or an outside coding agent (e.g., Antigravity). Written so it can be built without follow-up questions; open questions at the end all have defaults.

---

## 1. Pitch

**One line:** A short, bright vertical climber: hop up a crumbling floating tower of platforms before the rising fog swallows you, grabbing lanterns that push the fog back.

**The experiment:** Roblox launched its "Build" text-to-game AI tool on Dec 8, 2026. Mike gives the *same one-paragraph prompt* (below) to Roblox Build and to his AI bot team, then compares the two results on video. This doc is the bot team's entry. An obstacle-course climber was picked on purpose: it's the kind of game Roblox Build should handle well, so the comparison is fair and not rigged.

**Why it's timely:** Roblox Build is new and widely discussed, and the "nobody cares if it's AI-made as long as the gameplay loop is good" take is circulating. Great channel hook: "Roblox's AI vs my AI game studio: same prompt, who makes the better game?"
- Source post: https://x.com/meta_alchemist/status/2131014944934297751
- X News: https://x.com/i/trending/2130774609561895279

**The shared prompt (give this exact text to both sides, unchanged):**
> Make a short obstacle-course game where a small character climbs a tall floating tower of platforms. A fog rises from below and slowly speeds up; if it reaches the character, the run ends. Collect lanterns to push the fog back. Some platforms crumble, move, or bounce. Show the height reached and a best score. A run should last 2–5 minutes.

**Originality rule:** No names, characters, art, music or likenesses from existing games or films. The hero ("Wick," a small candle-headed sprite) and everything else here are original to this doc. No Roblox branding, assets or UI inside our game.

---

## 2. Core loop

1. Spawn on the ground platform; fog starts 4 m below.
2. Jump upward across procedurally placed platforms (hand-authored chunks stitched randomly).
3. Grab lanterns (push fog down) and embers (score).
4. Fog rises faster over time; height bands change platform mix.
5. Fog touches Wick → run ends → results screen (height, embers, best) → Retry in one tap.

A good run: ~3 minutes, ~120 m.

---

## 3. Controls (web browser)

| Action | Keyboard | Mouse | Touch |
|---|---|---|---|
| Move left/right | A/D or ←/→ | — | Left/right halves of a bottom-left virtual pad (two big buttons) |
| Jump (hold = higher) | Space / W / ↑ | Left click | Big jump button bottom-right |
| Pause | Esc / P | Pause icon | Pause icon top-right |
| Retry (results screen) | Enter / Space | Click button | Tap button |

- Touch buttons: min 64×64 CSS px, 30% opacity, shown only when a touch event is detected.
- Coyote time 100 ms; jump buffer 120 ms (makes touch feel fair).
- Variable jump: releasing early cuts upward velocity by 50%.

---

## 4. Mechanics & systems (starting numbers)

Units: 1 m = 32 px. Logical resolution 360×640 (portrait), scaled to fit.

**Player (Wick)**
- Run speed 5 m/s; ground accel 40 m/s²; air control 70% of ground.
- Jump velocity 11 m/s; gravity 30 m/s² (rising), 45 m/s² (falling); max fall 18 m/s. Peak jump ≈ 2.0 m.
- Screen wraps horizontally (leave left edge → appear right). Hitbox 0.6×0.9 m.

**Fog**
- Starts 4 m below spawn. Base rise 0.6 m/s, +0.05 m/s every 10 s, capped at 2.0 m/s.
- Catch-up: if fog is more than 12 m below the player, it rises at 3× until within 12 m (keeps pressure on).
- Touch = death (fog top edge vs. player feet). Screen tints and audio muffles when fog is within 3 m.

**Camera** follows player upward only (never scrolls down), player kept at 40% from bottom.

**Platforms** (width 2–4 m, gap vertical 1.2–1.9 m)
| Type | Behavior | Numbers |
|---|---|---|
| Stone | Solid | — |
| Crumble | Shakes on landing, falls after 0.6 s, respawns never | — |
| Mover | Slides horizontally | 2 m/s, range 3 m |
| Bouncer | Auto-launch | 17 m/s launch (~4.8 m) |
| Cloud | One-way, can jump through from below | all platforms are one-way by default; cloud vanishes 1.5 s after standing |

**Pickups**
- Lantern: pushes fog down 5 m (not below spawn level − 4 m), +0.5 s fog pause. Spawn ~1 per 15 m.
- Ember: +10 score. 3–6 per chunk.
- Score = height (m) × 10 + embers. Best score and best height saved in localStorage.

**Height bands (difficulty)**
| Band | Height | Platform mix (stone/crumble/mover/bouncer/cloud) | Gap range |
|---|---|---|---|
| 1 Garden | 0–30 m | 80/10/10/0/0 | 1.2–1.5 m |
| 2 Belfry | 30–70 m | 50/25/15/10/0 | 1.4–1.7 m |
| 3 Stormdeck | 70–120 m | 35/25/20/10/10 | 1.5–1.8 m |
| 4 Starspire | 120 m+ | 25/30/20/10/15 | 1.6–1.9 m |

Generation rule: every chunk must be completable — validate that each next platform is within reach (≤ 1.9 m up, ≤ 3.5 m horizontal with wrap). Use a seeded RNG (seed shown on results screen; ?seed= URL param for testing).

---

## 5. Content list

- 1 character (Wick) with idle, run, jump, fall, land, death (snuffed) animations.
- 5 platform types, 2 pickups, fog layer with 3 parallax fog bands.
- 4 height-band backgrounds (sky color + parallax silhouettes): Garden (dusk green), Belfry (amber), Stormdeck (indigo, light rain), Starspire (night, stars).
- 12 hand-authored chunks per band (48 total), each ~10 m tall.
- Milestone banners at 30 / 70 / 120 / 200 m.

---

## 6. Progression, win & lose

- **Lose:** fog touches Wick. There is no win state in endless mode.
- **Win (Summit mode, optional MVP+):** reach the 200 m Summit bell → "You rang the bell!" screen with time.
- Per-run goals shown on results: best height, best score, embers.
- Unlockable cosmetic flame colors at 30/70/120/200 m best height (saved in localStorage). Cosmetic only.

---

## 7. Art direction

- Clean, readable 2D vector/flat style with soft gradients; bold silhouettes; high contrast between platforms (warm) and fog (cool, desaturated lavender-gray).
- Platform types must be readable at a glance: crumble = cracked + dust specks; mover = small arrow rails; bouncer = coiled spring-flower; cloud = puffy translucent.
- Wick: round body, candle-flame head that flickers brighter when near a lantern.
- Assets as SVG or a single PNG atlas ≤ 1 MB. Original art only.

## 8. Audio direction

- Music: one light, plucky loop (~90 s, 110 BPM) that layers a second percussion track above 70 m. Original composition or generated by Audio Dev; no samples from existing works.
- SFX: jump (soft "pip"), land, crumble crack, bounce "boing," lantern chime, ember tick, fog-near low drone (fades in within 3 m), snuff on death, milestone bell.
- Mute toggle (M key + icon), music/SFX volume sliders; audio starts only after first user input (browser autoplay rules). Remember settings in localStorage.

---

## 9. Tech approach

- Plain HTML5 Canvas 2D + TypeScript (or vanilla JS), bundled with Vite to static files; no server. Phaser 3 is an acceptable alternative if the implementer prefers.
- Fixed-timestep update (60 Hz) with interpolation for rendering; deterministic generation from seed.
- Web Audio API for sound. localStorage for best scores and settings.
- Host on GitHub Pages (static `dist/` deployed via GitHub Actions). Total payload target < 3 MB, first load < 2 s on broadband.
- Works in current Chrome, Firefox, Safari, Edge; desktop and mobile (iOS Safari, Android Chrome). Portrait-first; letterboxed on landscape desktop.
- Comparison capture: add a ?record=1 mode that hides touch UI and shows a small timer, for clean video.

---

## 10. MVP scope & cut list

**MVP (week 1):** Wick movement + jump feel, stone/crumble/mover platforms, fog with ramp and catch-up, lanterns + embers, bands 1–3, results screen, best score, keyboard + touch, basic SFX, one music loop, GitHub Pages build.

**Cut list (only if time allows, in order):** bouncer + cloud platforms → band 4 → Summit mode → cosmetic flame unlocks → music layering → seed share link → ?record=1 mode.

---

## 11. Milestones & acceptance criteria

| # | Milestone | Acceptance criteria |
|---|---|---|
| M1 | Movement prototype | Wick runs, jumps (variable height), wraps screen; coyote/buffer work; 60 fps on desktop |
| M2 | Tower + fog | Endless seeded generation, all chunks reachable (automated check passes 1,000 seeds); fog rises per spec; death and instant retry |
| M3 | Pickups + score | Lanterns push fog 5 m; embers score; results screen shows height/embers/best; best persists across reloads |
| M4 | Platforms + bands | All 5 platform types behave per table; band mix and backgrounds switch at 30/70/120 m |
| M5 | Touch + audio + polish | Touch controls playable on a phone; all SFX + music + mute; milestone banners |
| M6 | Ship build | GitHub Pages build loads < 2 s, < 3 MB, no console errors; QA checklist below fully passes |

---

## 12. QA (run by the implementer's own QA, e.g., Antigravity)

**Test plan**
- Per milestone, run the matching checklist items below on desktop Chrome + one mobile browser (or device emulation with touch).
- Automated: chunk-reachability test over 1,000 seeds; unit tests for fog speed formula, lantern push clamp, score formula, localStorage read/write with corrupt data.
- Manual: 5 full runs per band; one run deliberately idle to confirm fog death; one run past 120 m using ?seed.

**Checklist**
- [ ] M1: Jump height ≈ 2.0 m full hold, ≈ 1.0 m tap; coyote 100 ms and buffer 120 ms feel correct; wrap works both directions.
- [ ] M2: Fog starts 4 m below, rises 0.6 m/s, ramps +0.05 m/s per 10 s, caps 2.0 m/s; catch-up kicks in beyond 12 m; no unreachable gaps.
- [ ] M3: Lantern push never drops fog below the floor limit; score = height×10 + embers; best score survives reload; clearing storage doesn't crash.
- [ ] M4: Crumble falls 0.6 s after landing; mover 2 m/s over 3 m; bouncer ~4.8 m; cloud vanishes 1.5 s after standing; band switches at 30/70/120 m.
- [ ] Controls: keyboard (A/D, arrows, Space/W/↑, Esc/P, Enter), mouse click jump, touch buttons ≥ 64 px, multi-touch (move + jump at once), no page scroll/zoom while playing, touch UI hidden on non-touch.
- [ ] Audio: nothing plays before first input; every SFX fires on its event; fog drone fades near fog; mute and sliders work and persist; no audio glitches on retry.
- [ ] Performance: steady 60 fps desktop, ≥ 50 fps mid-range phone; no memory growth over a 10-minute run (platforms below the fog are freed); payload < 3 MB.
- [ ] Win/lose flow: fog death → results → Retry restarts cleanly with new seed; Summit mode (if built) triggers at 200 m; pause freezes fog and timers; tab blur auto-pauses.
- [ ] Cross-browser: Chrome, Firefox, Safari, Edge desktop; iOS Safari, Android Chrome; portrait and resized windows.
- [ ] No console errors; GitHub Pages URL loads from a clean cache.

---

## 13. Open questions for Mike (defaults in brackets)

1. Run the comparison as a YouTube episode, a Short, or both? [Both: full episode + one 60 s Short]
2. Do you have Roblox Build access (it's for eligible US players), and will you run that side yourself? [Yes, Mike runs Roblox Build; bots only build our entry]
3. Time budget for our side to match Roblox's speed? [One working day for MVP, then a polish day shown separately]
4. Should the bots see Roblox's result before finishing ours? [No, build blind for a fair test]
5. Keep the name "Fogline" and the candle hero? [Yes]
