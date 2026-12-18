import type { CrateKind } from '@/config';

export interface CrateColors {
  readonly fill: string;
  readonly edge: string;
  readonly label: string;
}

/** Warm toy-box palette. Crate colours are also exposed to CSS so the dock matches the scene. */
export const theme = {
  sky: { top: '#fff4e6', bottom: '#ffd7b5' },
  sun: 'rgba(255, 170, 120, 0.35)',
  island: { grass: '#7fb069', grassEdge: '#6a9a56', soil: '#9c6644', soilDark: '#7f5136' },
  fulcrum: { fill: '#3d405b', highlight: '#51557a' },
  plank: { fill: '#e2b07a', edge: '#b07c4f', grain: 'rgba(176, 124, 79, 0.35)' },
  pivot: '#f4f1de',
  shadow: 'rgba(61, 64, 91, 0.16)',
  heldOutline: '#ffffff',
  crates: {
    small: { fill: '#e07a5f', edge: '#b85c44', label: '#fff8f0' },
    medium: { fill: '#81b29a', edge: '#5f8f78', label: '#fff8f0' },
    large: { fill: '#3d405b', edge: '#2a2c40', label: '#f4f1de' },
  } satisfies Record<CrateKind, CrateColors>,
  fontFamily: '"Nunito", "Segoe UI", system-ui, sans-serif',
} as const;
