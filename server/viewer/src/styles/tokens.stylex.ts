// Design tokens: the only place colors, spacing, type and shape are defined (DESIGN.md). Every ui/
// primitive reads these through StyleX; views never style anything themselves.

import * as stylex from '@stylexjs/stylex'

export const colors = stylex.defineVars({
  /** Warm archival daylight paper ground. */
  ground: '#f5f2eb',
  /** Crisp elevated paper card surface. */
  surface: '#fdfcf9',
  /** Soft archival stone for stage bands, hover lifts and quiet chips. */
  surfaceBand: '#efece3',
  /** Deeper warm stone for interactive hover states. */
  surfaceHover: '#e7e3d7',
  /** Subtle stone tint for inline code and code blocks. */
  codeGround: '#ece8dc',
  /** Hairline structural rules and table dividers. */
  rule: '#ded8c8',
  /** Stronger panel borders and inner section dividers. */
  panelRule: '#cfc7b4',
  /** Primary deep charcoal-forest ink. */
  line: '#171a18',
  /** Secondary muted slate-olive ink. */
  dim: '#525954',
  /** Unreached track and quiet metadata ink. */
  notReached: '#b8b1a1',
  /** Editorial forest accent for active nav and interactive links. */
  accent: '#1e4d3b',
  /** Soft forest wash for active highlights. */
  accentSoft: 'rgb(30 77 59 / 0.09)',
  /** Owner's approvals and what waits on Owner (Meaning-Only Colour Rule). */
  sand: '#b45309',
  /** Soft warm amber wash for Owner attention surfaces. */
  sandSoft: 'rgb(180 83 9 / 0.1)',
  /** A change that helped (statistically significant), and nothing else. */
  helped: '#15803d',
  /** Soft botanical green wash for positive verdicts and live status. */
  helpedSoft: 'rgb(21 128 61 / 0.1)',
  /** The measures the pages show, in the key's order: what the workflow counts as going wrong, and nothing else. */
  orange: '#c2410c',
  rose: '#be185d',
  violet: '#6d28d9',
  sky: '#0369a1',
  /** Translucent paper surface for the floating key and popovers. */
  keyGround: 'rgb(253 252 249 / 0.95)',
  /** High-contrast dark ink tooltip on daylight paper. */
  tipGround: '#171a18',
  tipText: '#fdfcf9',
  /** Crisp inline staged-diff tokens: added (green) and removed (red), never muted and never sand. */
  diffAdded: '#15803d',
  diffAddedInk: '#14532d',
  diffAddedBg: '#dcfce7',
  diffAddedTint: '#f0fdf4',
  diffAddedBorder: '#86efac',
  diffRemoved: '#b91c1c',
  diffRemovedInk: '#7f1d1d',
  diffRemovedBg: '#fee2e2',
  diffRemovedTint: '#fef2f2',
  diffRemovedBorder: '#fca5a5',
  /** Cool slate highlight for changed blocks (never sand). */
  diffChangedTint: '#f1f5f9',
  diffChangedBorder: '#cbd5e1',
  /** Search query match highlight. */
  searchMarkBg: '#fef08a',
})

export const space = stylex.defineVars({
  xs: '4px',
  sm: '8px',
  md: '12px',
  lg: '16px',
  xl: '24px',
  xxl: '32px',
})

export const font = stylex.defineVars({
  sans: "'Barlow', ui-sans-serif, system-ui, sans-serif",
  brand: "'Big Shoulders Stencil Display', 'Barlow', sans-serif",
  mono: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
  sizeXs: '12px',
  sizeSm: '13px',
  sizeMd: '15px',
  sizeLg: '17px',
  sizeBrand: '22px',
  weightMedium: '500',
  weightBold: '600',
  weightHeavy: '700',
})

export const shape = stylex.defineVars({
  radiusSm: '6px',
  radiusLg: '10px',
  borderWidth: '1px',
  lineWidth: '2.5px',
  headerHeight: '52px',
  railWidth: '236px',
  pipelineWidth: '900px',
  shadow: '0 1px 2px rgb(23 26 24 / 0.05), 0 6px 20px rgb(23 26 24 / 0.04)',
})
