import type { CrateKind } from '@/config';
import type { SandboxWorld } from '@/physics/SandboxWorld';
import type { BodyId } from '@/physics/types';
import type { Frame } from '@/render/types';
import { lerpPose, type Pose } from '@/shared/math';

interface MutableCrateFrame {
  id: BodyId;
  kind: CrateKind;
  pose: Pose;
}

const newPose = (): Pose => ({ x: 0, y: 0, angle: 0 });

/**
 * Turns the physics state into render frames. Poses are interpolated between the last two
 * fixed steps (smooth at any refresh rate), and every object is pooled per body, so building a
 * frame allocates nothing once all crates have been seen.
 */
export class FrameBuilder {
  readonly #previous = new Map<BodyId, Pose>();
  readonly #crateFrames = new Map<BodyId, MutableCrateFrame>();
  readonly #crateList: MutableCrateFrame[] = [];
  readonly #plank = newPose();
  readonly #current = newPose();

  /** Call before every physics step: remembers where each body was. */
  capture(world: SandboxWorld): void {
    world.readPose(world.plankId, this.#slot(this.#previous, world.plankId));
    for (const crate of world.crates()) {
      world.readPose(crate.id, this.#slot(this.#previous, crate.id));
    }
  }

  build(world: SandboxWorld, alpha: number, heldId: BodyId | null): Frame {
    this.#interpolate(world, world.plankId, alpha, this.#plank);

    this.#crateList.length = 0;
    for (const crate of world.crates()) {
      const frame = this.#crateFrame(crate.id, crate.kind);
      this.#interpolate(world, crate.id, alpha, frame.pose);
      this.#crateList.push(frame);
    }
    return { plank: this.#plank, crates: this.#crateList, heldId };
  }

  /** Drops pooled state of removed crates. */
  forget(id: BodyId): void {
    this.#previous.delete(id);
    this.#crateFrames.delete(id);
  }

  #interpolate(world: SandboxWorld, id: BodyId, alpha: number, out: Pose): void {
    world.readPose(id, this.#current);
    const previous = this.#previous.get(id) ?? this.#current;
    lerpPose(previous, this.#current, alpha, out);
  }

  #crateFrame(id: BodyId, kind: CrateKind): MutableCrateFrame {
    let frame = this.#crateFrames.get(id);
    if (!frame) {
      frame = { id, kind, pose: newPose() };
      this.#crateFrames.set(id, frame);
    }
    return frame;
  }

  #slot(map: Map<BodyId, Pose>, id: BodyId): Pose {
    let pose = map.get(id);
    if (!pose) {
      pose = newPose();
      map.set(id, pose);
    }
    return pose;
  }
}
