import type { RigidBody } from '@dimforge/rapier2d-simd-compat';
import { GRAB, SIMULATION } from '@/config';
import { limitLength, type Vec2 } from '@/shared/math';
import type { BodyId } from './types';

interface Hold {
  readonly body: RigidBody;
  /** Grabbed point in the body's own frame, so the crate hangs from where it was picked. */
  readonly localAnchor: Vec2;
  readonly target: Vec2;
  readonly restingAngularDamping: number;
}

const toLocal = (body: RigidBody, world: Readonly<Vec2>): Vec2 => {
  const origin = body.translation();
  const angle = -body.rotation();
  const dx = world.x - origin.x;
  const dy = world.y - origin.y;
  return {
    x: dx * Math.cos(angle) - dy * Math.sin(angle),
    y: dx * Math.sin(angle) + dy * Math.cos(angle),
  };
};

const toWorld = (body: RigidBody, local: Readonly<Vec2>): Vec2 => {
  const origin = body.translation();
  const angle = body.rotation();
  return {
    x: origin.x + local.x * Math.cos(angle) - local.y * Math.sin(angle),
    y: origin.y + local.x * Math.sin(angle) + local.y * Math.cos(angle),
  };
};

/**
 * Pointer "hand": pulls the grabbed point of a crate towards the pointer with bounded impulses
 * (a soft mouse joint). Because the crate stays a normal dynamic body, it swings from the grab
 * point, pushes other bodies with limited strength and keeps its velocity when let go: a throw.
 */
export class Grabber {
  #hold: Hold | null = null;

  get heldId(): BodyId | null {
    return this.#hold?.body.handle ?? null;
  }

  grab(body: RigidBody, worldPoint: Readonly<Vec2>): void {
    this.release();
    this.#hold = {
      body,
      localAnchor: toLocal(body, worldPoint),
      target: { x: worldPoint.x, y: worldPoint.y },
      restingAngularDamping: body.angularDamping(),
    };
    body.setAngularDamping(GRAB.angularDamping);
    body.wakeUp();
  }

  moveTo(worldPoint: Readonly<Vec2>): void {
    if (!this.#hold) {
      return;
    }
    this.#hold.target.x = worldPoint.x;
    this.#hold.target.y = worldPoint.y;
    this.#hold.body.wakeUp();
  }

  /** Lets go; the crate keeps its (capped) velocity. */
  release(): void {
    const hold = this.#hold;
    if (!hold) {
      return;
    }
    this.#hold = null;
    hold.body.setAngularDamping(hold.restingAngularDamping);
    hold.body.setLinvel(limitLength(hold.body.linvel(), GRAB.maxThrowSpeed), true);
  }

  /** Forgets the hold without touching the body (it was removed from the world). */
  drop(): void {
    this.#hold = null;
  }

  /** Call once per fixed step, before the world steps. */
  apply(): void {
    const hold = this.#hold;
    if (!hold) {
      return;
    }
    const { body, localAnchor, target } = hold;
    const anchor = toWorld(body, localAnchor);
    const velocity = body.velocityAtPoint(anchor);
    const mass = body.mass();

    const desiredVelocity = {
      x: (target.x - anchor.x) * GRAB.stiffness,
      y: (target.y - anchor.y) * GRAB.stiffness,
    };
    const impulse = {
      x: (desiredVelocity.x - velocity.x) * mass * GRAB.response,
      y: (desiredVelocity.y - velocity.y) * mass * GRAB.response,
    };
    const maxImpulse = GRAB.maxForceInWeights * mass * SIMULATION.gravity * SIMULATION.stepSeconds;
    body.applyImpulseAtPoint(limitLength(impulse, maxImpulse), anchor, true);
  }
}
