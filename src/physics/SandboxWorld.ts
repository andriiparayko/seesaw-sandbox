import type { Collider, RigidBody, World } from '@dimforge/rapier2d-simd-compat';
import { CRATES, type CrateKind, ISLAND, MATERIAL, SEESAW, SIMULATION } from '@/config';
import type { Pose, Vec2 } from '@/shared/math';
import type { Rapier } from './loadRapier';
import type { BodyId, CrateInfo } from './types';

interface CrateEntry extends CrateInfo {
  readonly body: RigidBody;
}

/**
 * The whole simulation: a floating island with a fulcrum, a plank on a revolute joint and any
 * number of free crates. Nothing is scripted: the seesaw tips, crates slide, topple, stack and
 * get launched purely from forces, mass, friction and contacts.
 */
export class SandboxWorld {
  readonly #rapier: Rapier;
  readonly #world: World;
  readonly #plank: RigidBody;
  readonly #crates = new Map<BodyId, CrateEntry>();
  /** Collider handle → crate id, for pointer picking. */
  readonly #crateByCollider = new Map<number, BodyId>();

  constructor(rapier: Rapier) {
    this.#rapier = rapier;
    this.#world = new rapier.World({ x: 0, y: -SIMULATION.gravity });
    this.#world.timestep = SIMULATION.stepSeconds;
    this.#world.integrationParameters.numSolverIterations = SIMULATION.solverIterations;

    this.#createIsland();
    const fulcrum = this.#createFulcrum();
    this.#plank = this.#createPlank();
    this.#hingePlank(fulcrum);
  }

  get plankId(): BodyId {
    return this.#plank.handle;
  }

  get plankAngle(): number {
    return this.#plank.rotation();
  }

  get crateCount(): number {
    return this.#crates.size;
  }

  crates(): IterableIterator<CrateInfo> {
    return this.#crates.values();
  }

  crateBody(id: BodyId): RigidBody | undefined {
    return this.#crates.get(id)?.body;
  }

  spawnCrate(kind: CrateKind, position: Readonly<Vec2>): BodyId {
    const { edge, mass } = CRATES[kind];
    const { RigidBodyDesc, ColliderDesc } = this.#rapier;
    const body = this.#world.createRigidBody(
      RigidBodyDesc.dynamic().setTranslation(position.x, position.y).setCcdEnabled(true),
    );
    const collider = this.#world.createCollider(
      ColliderDesc.cuboid(edge / 2, edge / 2)
        .setMass(mass)
        .setFriction(MATERIAL.friction)
        .setRestitution(MATERIAL.restitution),
      body,
    );
    this.#crates.set(body.handle, { id: body.handle, kind, body });
    this.#crateByCollider.set(collider.handle, body.handle);
    return body.handle;
  }

  removeCrate(id: BodyId): void {
    const entry = this.#crates.get(id);
    if (!entry) {
      return;
    }
    for (let i = 0; i < entry.body.numColliders(); i++) {
      this.#crateByCollider.delete(entry.body.collider(i).handle);
    }
    this.#crates.delete(id);
    this.#world.removeRigidBody(entry.body);
  }

  clearCrates(): void {
    for (const id of [...this.#crates.keys()]) {
      this.removeCrate(id);
    }
    this.#plank.wakeUp();
  }

  /** The crate under a world point, if any. */
  crateAt(point: Readonly<Vec2>): BodyId | null {
    let found: BodyId | null = null;
    this.#world.intersectionsWithPoint(point, (collider: Collider) => {
      found = this.#crateByCollider.get(collider.handle) ?? null;
      const keepSearching = found === null;
      return keepSearching;
    });
    return found;
  }

  /** Writes the pose of a body (plank or crate) into `out`; false for unknown ids. */
  readPose(id: BodyId, out: Pose): boolean {
    const body = id === this.plankId ? this.#plank : this.#crates.get(id)?.body;
    if (!body) {
      return false;
    }
    const { x, y } = body.translation();
    out.x = x;
    out.y = y;
    out.angle = body.rotation();
    return true;
  }

  step(): void {
    this.#world.step();
  }

  /** Removes crates that fell off the island. @returns their ids. */
  removeFallen(): BodyId[] {
    const fallen: BodyId[] = [];
    for (const { id, body } of this.#crates.values()) {
      if (body.translation().y < SIMULATION.killY) {
        fallen.push(id);
      }
    }
    for (const id of fallen) {
      this.removeCrate(id);
    }
    return fallen;
  }

  /** True when every body sleeps: nothing will move until something wakes it. */
  isAtRest(): boolean {
    let anyAwake = false;
    this.#world.forEachActiveRigidBody(() => {
      anyAwake = true;
    });
    return !anyAwake;
  }

  dispose(): void {
    this.#crates.clear();
    this.#crateByCollider.clear();
    this.#world.free();
  }

  /** The ground slab. The plank's ends stop on it, so tilt limits come from real contact. */
  #createIsland(): void {
    const { ColliderDesc, RigidBodyDesc } = this.#rapier;
    const island = this.#world.createRigidBody(RigidBodyDesc.fixed());
    this.#world.createCollider(
      ColliderDesc.cuboid(ISLAND.halfWidth, ISLAND.depth / 2)
        .setTranslation(0, -ISLAND.depth / 2)
        .setFriction(MATERIAL.friction),
      island,
    );
  }

  /**
   * The triangular stand, a fixed body of its own: the hinge disables contacts between the two
   * bodies it joins, and that must not include the island the plank lands on.
   */
  #createFulcrum(): RigidBody {
    const { ColliderDesc, RigidBodyDesc } = this.#rapier;
    const { fulcrumHalfBase, fulcrumHeight } = SEESAW;
    const fulcrum = this.#world.createRigidBody(RigidBodyDesc.fixed());
    this.#world.createCollider(
      ColliderDesc.triangle(
        { x: -fulcrumHalfBase, y: 0 },
        { x: fulcrumHalfBase, y: 0 },
        { x: 0, y: fulcrumHeight },
      ).setFriction(MATERIAL.friction),
      fulcrum,
    );
    return fulcrum;
  }

  #createPlank(): RigidBody {
    const { ColliderDesc, RigidBodyDesc } = this.#rapier;
    const { plankLength, plankThickness, plankMass, fulcrumHeight, pivotDamping } = SEESAW;
    const plank = this.#world.createRigidBody(
      RigidBodyDesc.dynamic()
        .setTranslation(0, fulcrumHeight + plankThickness / 2)
        .setAngularDamping(pivotDamping),
    );
    this.#world.createCollider(
      ColliderDesc.cuboid(plankLength / 2, plankThickness / 2)
        .setMass(plankMass)
        .setFriction(MATERIAL.friction),
      plank,
    );
    return plank;
  }

  /** Pins the middle of the plank's underside to the fulcrum tip; the plank can only rotate. */
  #hingePlank(fulcrum: RigidBody): void {
    const { JointData } = this.#rapier;
    const hinge = JointData.revolute(
      { x: 0, y: SEESAW.fulcrumHeight },
      { x: 0, y: -SEESAW.plankThickness / 2 },
    );
    const joint = this.#world.createImpulseJoint(hinge, fulcrum, this.#plank, true);
    // The plank rests on the tip by the joint alone; contact with the fulcrum would fight it.
    joint.setContactsEnabled(false);
  }
}
