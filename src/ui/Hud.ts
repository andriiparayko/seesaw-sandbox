import { CRATE_KINDS, CRATES, type CrateKind, GRAB, LEVEL_TOLERANCE, SEESAW } from '@/config';
import { theme } from '@/render/theme';
import { element, listen } from '@/shared/dom';
import { clamp, degrees } from '@/shared/math';

export interface HudActions {
  /** Click (or keyboard) on a dock crate: it drops from the sky. */
  readonly dropCrate: (kind: CrateKind) => void;
  /** A dock crate was dragged out: the game spawns it under the pointer and holds it. */
  readonly dragCrate: (kind: CrateKind, event: PointerEvent) => void;
  readonly clear: () => void;
}

/** Steepest angle the plank can reach before an end touches the island. */
const MAX_TILT = Math.asin(SEESAW.fulcrumHeight / (SEESAW.plankLength / 2));

const CRATE_LABELS: Readonly<Record<CrateKind, string>> = {
  small: 'Small crate',
  medium: 'Medium crate',
  large: 'Large crate',
};

/** Exposes the canvas palette to CSS, so the dock crates match the scene. */
function applyCssColors(root: HTMLElement): void {
  for (const kind of CRATE_KINDS) {
    root.style.setProperty(`--crate-${kind}`, theme.crates[kind].fill);
    root.style.setProperty(`--crate-${kind}-edge`, theme.crates[kind].edge);
  }
}

/** The only UI: a spirit level on top and a dock with three crates and a clear button. */
export class Hud {
  readonly #actions: HudActions;
  readonly #bubble = element('span', 'level__bubble');
  readonly #angle = element('span', 'level__angle', '0.0°');
  readonly #level = element(
    'div',
    'level',
    element('span', 'level__tube', this.#bubble),
    this.#angle,
  );
  readonly #disposers: (() => void)[] = [];
  #shownAngle = '';

  constructor(root: HTMLElement, actions: HudActions) {
    this.#actions = actions;
    applyCssColors(root);
    this.#level.setAttribute('aria-hidden', 'true');

    const crates = CRATE_KINDS.map((kind) => this.#crateButton(kind));
    const clear = element('button', 'dock__clear', 'Clear');
    clear.type = 'button';
    this.#disposers.push(
      listen(clear, 'click', () => {
        actions.clear();
      }),
    );

    const hint = element(
      'p',
      'dock__hint',
      'Drag crates onto the seesaw · flick to throw · double-click to remove',
    );
    const dock = element('div', 'dock', element('div', 'dock__crates', ...crates, clear), hint);
    dock.setAttribute('role', 'toolbar');
    dock.setAttribute('aria-label', 'Crates');
    root.append(this.#level, dock);
  }

  /** Moves the level bubble; cheap to call every frame (the DOM is touched only on change). */
  setTilt(angle: number): void {
    const text = `${Math.abs(degrees(angle)).toFixed(1)}°`;
    if (text === this.#shownAngle) {
      return;
    }
    this.#shownAngle = text;
    // The bubble rises to the high end: a plank tipped left (positive angle) is high on the right.
    const offset = clamp(angle / MAX_TILT, -1, 1);
    this.#bubble.style.setProperty('--offset', String(offset));
    this.#angle.textContent = text;
    this.#level.classList.toggle('level--even', Math.abs(angle) < LEVEL_TOLERANCE);
  }

  dispose(): void {
    for (const dispose of this.#disposers) {
      dispose();
    }
  }

  /** Click drops the crate from the sky; dragging past a few pixels pulls it out by hand. */
  #crateButton(kind: CrateKind): HTMLButtonElement {
    const icon = element('span', `crate-icon crate-icon--${kind}`, String(CRATES[kind].mass));
    const button = element('button', 'dock__crate', icon);
    button.type = 'button';
    button.setAttribute('aria-label', `${CRATE_LABELS[kind]}, ${CRATES[kind].mass} kg`);

    let dragged = false;
    this.#disposers.push(
      listen(button, 'pointerdown', (event: PointerEvent) => {
        dragged = false;
        this.#watchForDrag(kind, event, () => {
          dragged = true;
        });
      }),
      listen(button, 'click', () => {
        if (!dragged) {
          this.#actions.dropCrate(kind);
        }
      }),
    );
    return button;
  }

  #watchForDrag(kind: CrateKind, down: PointerEvent, onDrag: () => void): void {
    const button = down.currentTarget;
    if (button instanceof HTMLElement && button.hasPointerCapture(down.pointerId)) {
      button.releasePointerCapture(down.pointerId);
    }
    const stopMove = listen(window, 'pointermove', (move: PointerEvent) => {
      const travel = Math.hypot(move.clientX - down.clientX, move.clientY - down.clientY);
      if (move.pointerId !== down.pointerId || travel < GRAB.dragThresholdPx) {
        return;
      }
      stop();
      onDrag();
      this.#actions.dragCrate(kind, move);
    });
    const stopUp = listen(window, 'pointerup', () => {
      stop();
    });
    const stop = () => {
      stopMove();
      stopUp();
    };
  }
}
