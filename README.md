# Seesaw

A small physics toy: a seesaw on a floating island and crates of three weights. Drop crates
on the plank, carry them around, throw them, stack them, or use a heavy crate to catapult a
light one off the other end.

## Quick start

```bash
pnpm install
pnpm dev          # http://localhost:5173
pnpm check        # typecheck + lint + format check + tests
pnpm build        # production build in dist/
```

Requires Node ≥ 22 and pnpm.

## How to play

- **Click** a crate in the dock to drop it from the sky, or **drag** it out of the dock.
- **Drag** a crate in the scene to carry it; **flick** and release to throw it.
- **Double-click** a crate to remove it. **Clear** removes them all.
- Crates pushed or thrown past the island's edge fall away.
- The spirit level on top shows the plank's tilt and turns green when it is level.

## Physics

Nothing is scripted; everything comes from the Rapier simulation:

- **The seesaw is a real lever.** The plank is a dynamic body on a revolute joint at the
  fulcrum tip. It tips from the torques of the crates on it and stops when an end hits the
  island. A light crate far out can outweigh a heavy one near the pivot.
- **Crates are free rigid bodies** with mass, friction and a little restitution. They slide
  on a steep plank, topple off edges, stack, and keep momentum.
- **Catapult.** A heavy crate dropped on the raised end launches whatever sits on the other.
- **Soft grab.** Carrying a crate applies bounded impulses at the grabbed point (a soft
  mouse joint), so a crate swings from where it was picked, pushes others with limited
  strength and leaves the hand with its velocity (capped) when released.
- **Stable stacks.** More solver iterations than the default, and continuous collision
  detection so fast throws never tunnel through the plank.

## Architecture

```
src/
  config.ts   Every tunable: crate sizes and masses, seesaw, materials, simulation, grab.
  shared/     Math (vectors, poses, angle interpolation) and DOM helpers.
  engine/     Fixed-timestep loop with interpolated rendering that sleeps when idle.
  physics/    SandboxWorld (island, fulcrum, hinged plank, crates) and Grabber.
  render/     Canvas 2D renderer, scene painters, viewport, theme.
  game/       Game (composition root), FrameBuilder (interpolated frames), pointer input.
  ui/         HUD: spirit level and crate dock.
```

- Physics runs at a fixed 60 Hz step; rendering interpolates between steps, so motion is
  smooth and identical on 60, 120 and 144 Hz screens.
- The loop stops when every body sleeps and nothing is held: an idle page draws nothing.
- The static backdrop (sky, island, fulcrum) is painted once per resize to an offscreen
  canvas; a frame only blits it and draws the plank and crates.
- Frame data is pooled per body, so rendering allocates nothing in steady state.
- Rapier (WASM, SIMD build) is lazy-loaded in its own chunk; the game code is ~7 kB gzip.
- ESLint enforces readability: braces on every branch, no nested ternaries, at most four
  parameters, nesting depth 3 and complexity 10 per function.

## Testing

`pnpm test` runs headless tests against the real physics engine: tipping towards the heavier
side, balance at equal torques, the lever rule, the catapult, falling off the island,
picking, sleeping, grab-and-throw, frame interpolation and angle math.
