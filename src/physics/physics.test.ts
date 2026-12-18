import { beforeAll, describe, expect, it } from 'vitest';
import { CRATES, type CrateKind, GRAB, ISLAND, SEESAW } from '@/config';
import { Grabber } from './Grabber';
import { loadRapier, type Rapier } from './loadRapier';
import { SandboxWorld } from './SandboxWorld';

const PLANK_TOP = SEESAW.fulcrumHeight + SEESAW.plankThickness;
const SECOND = 60;

let rapier: Rapier;
beforeAll(async () => {
  rapier = await loadRapier();
});

const run = (world: SandboxWorld, steps: number, beforeStep?: () => void) => {
  for (let i = 0; i < steps; i++) {
    beforeStep?.();
    world.step();
    world.removeFallen();
  }
};

/** Puts a crate just above the plank at `x` (the plank is level at the start). */
const onPlank = (world: SandboxWorld, kind: CrateKind, x: number) =>
  world.spawnCrate(kind, { x, y: PLANK_TOP + CRATES[kind].edge / 2 + 0.01 });

const heightOf = (world: SandboxWorld, id: number) => {
  const pose = { x: 0, y: 0, angle: 0 };
  world.readPose(id, pose);
  return pose.y;
};

describe('seesaw', () => {
  it('tips towards the heavier side (positive angle = left end down)', () => {
    const world = new SandboxWorld(rapier);
    onPlank(world, 'large', 3);
    run(world, 2 * SECOND);
    expect(world.plankAngle).toBeLessThan(-0.15);
    world.dispose();
  });

  it('stays level when equal crates sit at equal distances', () => {
    const world = new SandboxWorld(rapier);
    onPlank(world, 'medium', -2.5);
    onPlank(world, 'medium', 2.5);
    run(world, 2 * SECOND);
    expect(Math.abs(world.plankAngle)).toBeLessThan(0.02);
    world.dispose();
  });

  it('follows the lever rule: a light crate far out beats a heavy one near the pivot', () => {
    const world = new SandboxWorld(rapier);
    onPlank(world, 'small', -4); // torque 1 kg × 4 m
    onPlank(world, 'medium', 1.1); // torque 3 kg × 1.1 m
    run(world, 2 * SECOND);
    expect(world.plankAngle).toBeGreaterThan(0.15);
    world.dispose();
  });

  it('works as a catapult: a heavy drop launches a light crate', () => {
    const world = new SandboxWorld(rapier);
    const light = onPlank(world, 'small', -3.9);
    run(world, 2 * SECOND); // left end down, right end up
    const restingHeight = heightOf(world, light);

    world.spawnCrate('large', { x: 3.6, y: 7 });
    let peak = restingHeight;
    run(world, 3 * SECOND, () => {
      peak = Math.max(peak, heightOf(world, light));
    });
    expect(peak - restingHeight).toBeGreaterThan(1);
    world.dispose();
  });
});

describe('crates', () => {
  it('fall off the island edge and are removed', () => {
    const world = new SandboxWorld(rapier);
    world.spawnCrate('small', { x: ISLAND.halfWidth + 1, y: 2 });
    run(world, 4 * SECOND);
    expect(world.crateCount).toBe(0);
    world.dispose();
  });

  it('can be picked by point and the world eventually falls asleep', () => {
    const world = new SandboxWorld(rapier);
    const id = world.spawnCrate('medium', { x: -5, y: 0.5 });
    world.step(); // scene queries see a new body after the next step
    expect(world.crateAt({ x: -5, y: 0.5 })).toBe(id);
    expect(world.crateAt({ x: 5, y: 0.5 })).toBeNull();
    run(world, 6 * SECOND);
    expect(world.isAtRest()).toBe(true);
    world.dispose();
  });

  it('are carried by the grabber and keep a capped velocity when thrown', () => {
    const world = new SandboxWorld(rapier);
    const grabber = new Grabber();
    const id = world.spawnCrate('small', { x: -5, y: 0.31 });
    const body = world.crateBody(id);
    if (!body) {
      throw new Error('crate missing');
    }

    grabber.grab(body, { x: -5, y: 0.31 });
    grabber.moveTo({ x: -4, y: 4 });
    run(world, SECOND, () => {
      grabber.apply();
    });
    expect(heightOf(world, id)).toBeGreaterThan(3);

    grabber.moveTo({ x: 40, y: 4 }); // a violent flick
    run(world, 5, () => {
      grabber.apply();
    });
    grabber.release();
    const { x, y } = body.linvel();
    expect(Math.hypot(x, y)).toBeLessThanOrEqual(GRAB.maxThrowSpeed + 1e-6);
    expect(x).toBeGreaterThan(5);
    world.dispose();
  });
});
