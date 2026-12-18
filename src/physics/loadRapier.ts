import type RAPIER from '@dimforge/rapier2d-simd-compat';

export type Rapier = typeof RAPIER;

let loading: Promise<Rapier> | null = null;

/**
 * Loads the Rapier WASM module once. Dynamic import keeps the engine out of the main chunk, so
 * the page shell paints before the physics engine has downloaded.
 */
export function loadRapier(): Promise<Rapier> {
  loading ??= import('@dimforge/rapier2d-simd-compat')
    .then(async (module) => {
      const rapier = module.default;
      await rapier.init();
      return rapier;
    })
    .catch((error: unknown) => {
      loading = null;
      throw error;
    });
  return loading;
}
