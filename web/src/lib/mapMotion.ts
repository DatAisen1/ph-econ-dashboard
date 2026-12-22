// Pure motion math for the hero point-cloud map. No React, no canvas:
// wave offsets, the pointer ripple/dimple spring, viewBox coordinate
// mapping, and the idle state machine all live here so they can be unit
// tested in isolation (scripts/test_metrics.cjs).
//
// Legibility bound: a dot's total displacement stays within ~3 viewBox
// units (wave <= ~1.6 per axis + ripple <= ~1.4), so region shapes remain
// readable at every control setting.

export const MAP_VIEW_WIDTH = 680;
export const MAP_VIEW_HEIGHT = 480;

// ---------------------------------------------------------------------------
// Idle state machine. The rAF loop runs only while the map should animate:
// on screen, tab visible, and either the Play control is on, the pointer
// was recently active, or a tooltip is open.
// ---------------------------------------------------------------------------

export const IDLE_DELAY_MS = 4000;

export type LoopInput = {
  onscreen: boolean;
  visible: boolean;
  playing: boolean;
  // pointer.inside the layer OR pointer/keyboard activity within the
  // last IDLE_DELAY_MS.
  pointerActive: boolean;
  tooltipOpen: boolean;
};

export function shouldAnimate(input: LoopInput): boolean {
  if (!input.onscreen || !input.visible) return false;
  return input.playing || input.pointerActive || input.tooltipOpen;
}

export function isPointerActive(lastActivityMs: number, nowMs: number): boolean {
  return nowMs - lastActivityMs < IDLE_DELAY_MS;
}

// ---------------------------------------------------------------------------
// Pointer → viewBox coordinate mapping. The SVG uses
// preserveAspectRatio="xMidYMid meet", so the 680×480 viewBox is letterboxed
// inside the element's rendered box; this resolves client coordinates into
// viewBox space (and reports whether the point is inside the drawn map).
// ---------------------------------------------------------------------------

export type ClientRect = { left: number; top: number; width: number; height: number };

export function clientToViewBox(
  clientX: number,
  clientY: number,
  rect: ClientRect,
): { x: number; y: number; inside: boolean } {
  if (rect.width <= 0 || rect.height <= 0) {
    return { x: 0, y: 0, inside: false };
  }
  const scale = Math.min(rect.width / MAP_VIEW_WIDTH, rect.height / MAP_VIEW_HEIGHT);
  const drawnW = MAP_VIEW_WIDTH * scale;
  const drawnH = MAP_VIEW_HEIGHT * scale;
  const offsetX = (rect.width - drawnW) / 2;
  const offsetY = (rect.height - drawnH) / 2;
  const x = (clientX - rect.left - offsetX) / scale;
  const y = (clientY - rect.top - offsetY) / scale;
  return {
    x,
    y,
    inside: x >= 0 && x <= MAP_VIEW_WIDTH && y >= 0 && y <= MAP_VIEW_HEIGHT,
  };
}

// ---------------------------------------------------------------------------
// Gentle wave field: three low-amplitude sine octaves plus a slow diagonal
// drift phase. Per-axis displacement is bounded by the sum of amplitudes
// (~1.55 units); `speed` scales the phase rate only, never the amplitude,
// so legibility holds at every Speed setting.
// ---------------------------------------------------------------------------

const WAVE_AMP = [0.55, 0.5, 0.45] as const;

export function waveOffset(
  x: number,
  y: number,
  time: number,
  speed = 1,
): { dx: number; dy: number } {
  const t = time * speed;
  return {
    dx:
      WAVE_AMP[0] * Math.sin(y * 0.011 + t * 0.7) +
      WAVE_AMP[1] * Math.sin((x + y) * 0.017 - t * 0.5) +
      WAVE_AMP[2] * Math.sin(x * 0.023 + t * 0.9),
    dy:
      WAVE_AMP[0] * 0.8 * Math.sin(x * 0.012 - t * 0.6) +
      WAVE_AMP[1] * 0.9 * Math.sin((x - y) * 0.015 + t * 0.8) +
      WAVE_AMP[2] * Math.sin(y * 0.021 - t * 0.55),
  };
}

// Hard bound used by tests and as a defensive clamp in the renderer.
export const WAVE_MAX_OFFSET = WAVE_AMP.reduce((a, b) => a + b, 0);

// ---------------------------------------------------------------------------
// Pointer ripple/dimple. Dots within RADIUS of the pointer are pulled
// gently toward it by a gaussian weight — a soft local well, never an
// outward dispersal. Amplitude springs toward its target with a damped
// harmonic step so the map settles back in ~300 ms after the pointer
// leaves. Displacement is purely positional: dots keep their zone bucket.
// ---------------------------------------------------------------------------

export const RIPPLE_RADIUS = 46;
export const RIPPLE_SIGMA = RIPPLE_RADIUS / 2;
export const RIPPLE_MAX_OFFSET = 1.4;

export type RippleState = {
  // Pointer position in viewBox units (meaningful only when hasPointer).
  x: number;
  y: number;
  hasPointer: boolean;
  // Spring state: current amplitude 0..1 and its velocity.
  amp: number;
  vel: number;
};

export function createRipple(): RippleState {
  return { x: 0, y: 0, hasPointer: false, amp: 0, vel: 0 };
}

// Spring constants: omega ≈ 14 rad/s, zeta ≈ 0.85 → settles in ~300 ms
// with a barely perceptible overshoot (the "spring back" feel).
const RIPPLE_K = 220;
const RIPPLE_C = 26;

export function stepRipple(
  state: RippleState,
  target: { x: number; y: number; active: boolean } | null,
  dt: number,
  enabled: boolean,
): RippleState {
  if (target && enabled) {
    state.x = target.x;
    state.y = target.y;
    state.hasPointer = true;
  } else {
    state.hasPointer = false;
  }
  const goal = target && enabled ? 1 : 0;
  const accel = RIPPLE_K * (goal - state.amp) - RIPPLE_C * state.vel;
  state.vel += accel * dt;
  state.amp += state.vel * dt;
  // Snap fully home once the spring has relaxed so the ripple costs
  // nothing at rest (no per-frame offset math for a dead spring).
  if (goal === 0 && Math.abs(state.amp) < 0.002 && Math.abs(state.vel) < 0.002) {
    state.amp = 0;
    state.vel = 0;
  }
  return state;
}

// Offset for one dot: pull toward the pointer weighted by a gaussian
// falloff. Returns zero displacement outside the ripple influence or
// when the spring has fully relaxed.
export function rippleOffset(
  dotX: number,
  dotY: number,
  ripple: RippleState,
): { dx: number; dy: number } {
  if (!ripple.hasPointer || ripple.amp <= 0.001) return { dx: 0, dy: 0 };
  const ddx = ripple.x - dotX;
  const ddy = ripple.y - dotY;
  const distSq = ddx * ddx + ddy * ddy;
  const sigmaSq = 2 * RIPPLE_SIGMA * RIPPLE_SIGMA;
  const weight = Math.exp(-distSq / sigmaSq);
  if (weight < 0.001) return { dx: 0, dy: 0 };
  const dist = Math.sqrt(distSq);
  if (dist < 1e-6) return { dx: 0, dy: 0 };
  // Pull toward the pointer (inward dimple), capped by the spring amp.
  const mag = RIPPLE_MAX_OFFSET * Math.min(ripple.amp, 1) * weight;
  return { dx: (ddx / dist) * mag, dy: (ddy / dist) * mag };
}
