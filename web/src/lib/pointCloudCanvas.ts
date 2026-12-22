// Canvas helpers for the hero point-cloud map. This module owns only
// rendering mechanics — DPR-capped backing store sizing, the viewBox →
// device-pixel transform (matching the SVG's `xMidYMid meet`
// letterboxing), and batched dot drawing. All motion math stays in
// mapMotion.ts and sampling in dotSampling.ts.

import {
  MAP_VIEW_HEIGHT,
  MAP_VIEW_WIDTH,
  rippleOffset,
  waveOffset,
  type RippleState,
} from "./mapMotion";
import type { SampledDot } from "./dotSampling";

export const MAX_DPR = 2;

// Edge (coastline) dots read brighter and slightly larger than interior
// dots so the archipelago silhouette stays legible at rest.
const EDGE_RADIUS = 1.6;
const INTERIOR_RADIUS = 1.1;
const EDGE_ALPHA = 0.95;
const INTERIOR_ALPHA = 0.5;
// Matches .hero-map-layer:hover .hero-map-region opacity in globals.css.
const DIM_ALPHA = 0.45;

export type ViewTransform = {
  // viewBox units → CSS pixels scale (uniform, `meet` preserves aspect).
  scale: number;
  // Letterbox offsets in CSS pixels inside the element's rendered box.
  offsetX: number;
  offsetY: number;
};

// Computes the same letterboxed placement the SVG applies for
// preserveAspectRatio="xMidYMid meet" so canvas dots land exactly under
// the transparent SVG hit paths at every size.
export function computeViewTransform(
  cssWidth: number,
  cssHeight: number,
): ViewTransform {
  const scale = Math.min(cssWidth / MAP_VIEW_WIDTH, cssHeight / MAP_VIEW_HEIGHT);
  return {
    scale,
    offsetX: (cssWidth - MAP_VIEW_WIDTH * scale) / 2,
    offsetY: (cssHeight - MAP_VIEW_HEIGHT * scale) / 2,
  };
}

// Sizes the canvas backing store for a CSS-pixel box, capped at MAX_DPR
// so large HiDPI screens don't pay for pixels nobody can see.
export function sizeCanvas(
  canvas: HTMLCanvasElement,
  cssWidth: number,
  cssHeight: number,
  dpr: number,
): void {
  const capped = Math.min(Math.max(dpr, 1), MAX_DPR);
  const width = Math.max(1, Math.round(cssWidth * capped));
  const height = Math.max(1, Math.round(cssHeight * capped));
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
}

// Maps viewBox coordinates into device pixels: css transform first,
// then the DPR backing-store scale baked into the same setTransform.
export function applyViewTransform(
  ctx: CanvasRenderingContext2D,
  transform: ViewTransform,
  dpr: number,
): void {
  const capped = Math.min(Math.max(dpr, 1), MAX_DPR);
  ctx.setTransform(
    capped * transform.scale,
    0,
    0,
    capped * transform.scale,
    capped * transform.offsetX,
    capped * transform.offsetY,
  );
}

export type CloudDrawOptions = {
  // Wave clock in seconds; only advanced by the caller while animating.
  time: number;
  speed: number;
  ripple: RippleState;
  activeZone: string | null;
  // Mirrors .hero-map-layer:hover / :focus-within dimming rules.
  hovering: boolean;
  focused: boolean;
  // False freezes the wave field (paused or reduced-motion static
  // frame). The ripple spring is applied whenever it has amplitude —
  // it is pointer-driven feedback, not part of the Play/Pause clock.
  wave: boolean;
  colorForZone: (zoneId: string) => string;
};

// Draws every dot in one pass, batching arcs by (color, edge, dimmed)
// so a ~5k-dot frame costs at most a few dozen fill calls.
export function drawPointCloud(
  ctx: CanvasRenderingContext2D,
  dots: readonly SampledDot[],
  options: CloudDrawOptions,
): void {
  const batches = new Map<
    string,
    { color: string; alpha: number; radius: number; points: [number, number][] }
  >();

  for (const dot of dots) {
    let px = dot.x;
    let py = dot.y;
    if (options.wave) {
      const wave = waveOffset(dot.x, dot.y, options.time, options.speed);
      px += wave.dx;
      py += wave.dy;
    }
    const ripple = rippleOffset(dot.x, dot.y, options.ripple);
    px += ripple.dx;
    py += ripple.dy;

    const isActive = options.activeZone !== null && dot.zone_id === options.activeZone;
    const dimmed = options.activeZone !== null
      ? !isActive
      : options.hovering || options.focused;

    const alpha = (dot.edge ? EDGE_ALPHA : INTERIOR_ALPHA) * (dimmed ? DIM_ALPHA : 1);
    const radius = dot.edge ? EDGE_RADIUS : INTERIOR_RADIUS;
    const color = options.colorForZone(dot.zone_id);
    const key = `${color}|${dot.edge ? 1 : 0}|${dimmed ? 1 : 0}`;

    let batch = batches.get(key);
    if (!batch) {
      batch = { color, alpha, radius, points: [] };
      batches.set(key, batch);
    }
    batch.points.push([px, py]);
  }

  for (const batch of batches.values()) {
    ctx.globalAlpha = batch.alpha;
    ctx.fillStyle = batch.color;
    ctx.beginPath();
    for (const [x, y] of batch.points) {
      ctx.moveTo(x + batch.radius, y);
      ctx.arc(x, y, batch.radius, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
