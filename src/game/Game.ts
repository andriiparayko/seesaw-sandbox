import { CRATES, type CrateKind, SEESAW, SIMULATION, SPAWN } from '@/config';
import { FixedStepLoop } from '@/engine/FixedStepLoop';
import { Grabber } from '@/physics/Grabber';
import { loadRapier } from '@/physics/loadRapier';
import { SandboxWorld } from '@/physics/SandboxWorld';
import type { BodyId } from '@/physics/types';
import { Renderer } from '@/render/Renderer';
import { listen } from '@/shared/dom';
import type { Vec2 } from '@/shared/math';
import { Hud } from '@/ui/Hud';
import { FrameBuilder } from './FrameBuilder';
import { PointerController, type PointerHost, screenPointOf } from './PointerController';

/** Where a clicked dock crate appears: somewhere above the plank, never past its ends. */
function skyDropPoint(kind: CrateKind, random: () => number): Vec2 {
  const reach = SEESAW.plankLength / 2 - CRATES[kind].edge;
  return { x: (random() * 2 - 1) * reach, y: SPAWN.skyY };
}

/** Composition root: wires physics, rendering, the HUD and pointer input to a sleeping loop. */
export class Game {
  readonly #world: SandboxWorld;
  readonly #canvas: HTMLCanvasElement;
  readonly #grabber = new Grabber();
  readonly #frames = new FrameBuilder();
  readonly #renderer: Renderer;
  readonly #hud: Hud;
  readonly #pointer: PointerController;
  readonly #loop: FixedStepLoop;
  readonly #disposers: (() => void)[] = [];

  static async create(root: HTMLElement): Promise<Game> {
    const rapier = await loadRapier();
    return new Game(root, new SandboxWorld(rapier));
  }

  private constructor(root: HTMLElement, world: SandboxWorld) {
    this.#world = world;
    const canvas = document.createElement('canvas');
    canvas.className = 'scene';
    root.append(canvas);
    this.#canvas = canvas;

    this.#renderer = new Renderer(canvas);
    this.#hud = new Hud(root, {
      dropCrate: (kind) => {
        this.#dropFromSky(kind);
      },
      dragCrate: (kind, event) => {
        this.#pullFromDock(kind, event);
      },
      clear: () => {
        this.#clear();
      },
    });
    this.#pointer = new PointerController(canvas, this.#pointerHost());
    this.#loop = new FixedStepLoop({
      stepMs: SIMULATION.stepSeconds * 1000,
      maxStepsPerFrame: SIMULATION.maxStepsPerFrame,
      step: () => {
        this.#step();
      },
      render: (alpha) => {
        this.#render(alpha);
      },
      isIdle: () => this.#isIdle(),
    });

    const resizeObserver = new ResizeObserver(() => {
      this.#renderer.resize();
      this.#render(1);
    });
    resizeObserver.observe(canvas);
    this.#disposers.push(() => {
      resizeObserver.disconnect();
    });
    this.#disposers.push(
      listen(document, 'visibilitychange', () => {
        this.#loop.wake();
      }),
    );
    this.#renderer.resize();
    this.#loop.wake();
  }

  dispose(): void {
    for (const dispose of this.#disposers) {
      dispose();
    }
    this.#loop.dispose();
    this.#pointer.dispose();
    this.#hud.dispose();
    this.#world.dispose();
  }

  #step(): void {
    this.#grabber.apply();
    this.#frames.capture(this.#world);
    this.#world.step();
    for (const id of this.#world.removeFallen()) {
      this.#forgetCrate(id);
    }
  }

  #render(alpha: number): void {
    this.#renderer.draw(this.#frames.build(this.#world, alpha, this.#grabber.heldId));
    this.#hud.setTilt(this.#world.plankAngle);
  }

  /** The loop sleeps once every body sleeps and nothing is held. */
  #isIdle(): boolean {
    const isHolding = this.#grabber.heldId !== null;
    return !isHolding && this.#world.isAtRest();
  }

  #dropFromSky(kind: CrateKind): void {
    this.#world.spawnCrate(kind, skyDropPoint(kind, Math.random));
    this.#loop.wake();
  }

  /** Spawns the crate under the pointer (kept clear of the island) and puts it in hand. */
  #pullFromDock(kind: CrateKind, event: PointerEvent): void {
    const pointer = this.#toWorld(screenPointOf(event, this.#canvas));
    const spawnAt = { x: pointer.x, y: Math.max(pointer.y, SPAWN.minDragY) };
    const id = this.#world.spawnCrate(kind, spawnAt);
    const body = this.#world.crateBody(id);
    if (!body) {
      return;
    }
    this.#grabber.grab(body, spawnAt);
    this.#grabber.moveTo(pointer);
    this.#pointer.follow(event);
    this.#loop.wake();
  }

  #clear(): void {
    this.#grabber.drop();
    for (const crate of [...this.#world.crates()]) {
      this.#forgetCrate(crate.id);
    }
    this.#world.clearCrates();
    this.#loop.wake();
  }

  #forgetCrate(id: BodyId): void {
    if (this.#grabber.heldId === id) {
      this.#grabber.drop();
    }
    this.#frames.forget(id);
  }

  #toWorld(screen: Vec2): Vec2 {
    return this.#renderer.viewport.toWorld(screen);
  }

  #pointerHost(): PointerHost {
    return {
      grabAt: (screen) => {
        const point = this.#toWorld(screen);
        const id = this.#world.crateAt(point);
        const body = id === null ? undefined : this.#world.crateBody(id);
        if (!body) {
          return false;
        }
        this.#grabber.grab(body, point);
        this.#loop.wake();
        return true;
      },
      moveHeld: (screen) => {
        this.#grabber.moveTo(this.#toWorld(screen));
      },
      releaseHeld: () => {
        this.#grabber.release();
        this.#loop.wake();
      },
      removeAt: (screen) => {
        const id = this.#world.crateAt(this.#toWorld(screen));
        if (id === null) {
          return;
        }
        this.#forgetCrate(id);
        this.#world.removeCrate(id);
        this.#loop.wake();
      },
      isCrateAt: (screen) => this.#world.crateAt(this.#toWorld(screen)) !== null,
    };
  }
}
