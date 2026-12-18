import { beforeAll, describe, expect, it } from 'vitest';
import { loadRapier, type Rapier } from '@/physics/loadRapier';
import { SandboxWorld } from '@/physics/SandboxWorld';
import { FrameBuilder } from './FrameBuilder';

let rapier: Rapier;
beforeAll(async () => {
  rapier = await loadRapier();
});

describe('FrameBuilder', () => {
  it('interpolates between the last two steps and reuses frame objects', () => {
    const world = new SandboxWorld(rapier);
    const id = world.spawnCrate('small', { x: -5, y: 5 });
    const frames = new FrameBuilder();
    world.step();

    frames.capture(world);
    world.step();
    const start = frames.build(world, 0, null).crates[0]?.pose.y ?? NaN;
    const middle = frames.build(world, 0.5, null).crates[0]?.pose.y ?? NaN;
    const end = frames.build(world, 1, null).crates[0];

    expect(start).toBeGreaterThan(middle);
    expect(middle).toBeGreaterThan(end?.pose.y ?? NaN);
    expect(frames.build(world, 1, id).crates[0]).toBe(end);
    world.dispose();
  });
});
