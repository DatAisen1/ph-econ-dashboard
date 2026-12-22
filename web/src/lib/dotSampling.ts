// Deterministic point-cloud sampling for the hero map. Pure functions:
// no React, no canvas types, no Math.random — a seeded mulberry32
// generator keeps output stable across mounts, resizes, and tests.
//
// Input is the `projectRegions()` output: one SVG path string per PSA
// region in the shared `0 0 680 480` viewBox space. Output is a flat
// list of dots carrying their `zone_id` so every dot stays in its
// region's rendering bucket.

export type SampledDot = {
  x: number;
  y: number;
  zone_id: string;
  edge: boolean;
};

export type RegionPathInput = {
  zone_id: string;
  path: string;
};

export type DotSamplingOptions = {
  // Total dot target across all regions. The per-region floor is
  // guaranteed first; any remainder is allocated by projected area.
  budget?: number;
  // Minimum dots per region so NCR and small islands stay legible.
  floor?: number;
  // Distance in viewBox units from the path boundary that marks a dot
  // as a coastline/edge dot (rendered brighter and slightly larger).
  edgeDistance?: number;
  seed?: number;
};

export const DOT_VIEW_WIDTH = 680;
export const DOT_VIEW_HEIGHT = 480;
export const DEFAULT_DOT_BUDGET = 5200;
export const DEFAULT_REGION_FLOOR = 90;
export const DEFAULT_EDGE_DISTANCE = 4;

// ---------------------------------------------------------------------------
// Seeded RNG (mulberry32). Deterministic across platforms.
// ---------------------------------------------------------------------------

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// SVG path parsing. geoPath().digits(1) emits only M/L/Z commands, but the
// parser also handles H/V and flattens C/S/Q/T curves so it stays correct
// if the projection output ever changes. Arc (A) commands are not produced
// by d3-geo and throw loudly rather than silently mis-sampling.
// ---------------------------------------------------------------------------

type Point = readonly [number, number];
// One entry per M subpath: a polyline whose last point connects back to
// the first (Z) for distance and containment purposes.
export type PathRing = Point[];

const TOKEN = /([a-zA-Z])|(-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)/g;

function tokenize(d: string): (string | number)[] {
  const tokens: (string | number)[] = [];
  TOKEN.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TOKEN.exec(d)) !== null) {
    if (match[1] !== undefined) tokens.push(match[1]);
    else tokens.push(Number(match[2]));
  }
  return tokens;
}

function flattenCubic(
  p0: Point, c1: Point, c2: Point, p1: Point, out: Point[], steps = 8,
): void {
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const u = 1 - t;
    out.push([
      u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p1[0],
      u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p1[1],
    ]);
  }
}

function flattenQuadratic(
  p0: Point, c: Point, p1: Point, out: Point[], steps = 6,
): void {
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const u = 1 - t;
    out.push([
      u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0],
      u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1],
    ]);
  }
}

// Parses an SVG path `d` into subpath rings. Every ring is treated as
// closed (the Z command and unclosed subpaths both wrap to their start).
export function parsePath(d: string): PathRing[] {
  const tokens = tokenize(d);
  const rings: PathRing[] = [];
  let ring: Point[] = [];
  let cx = 0;
  let cy = 0;
  let startX = 0;
  let startY = 0;
  // Control points for S/T reflection.
  let prevCubic: Point | null = null;
  let prevQuad: Point | null = null;
  let i = 0;

  const closeRing = () => {
    if (ring.length > 0) rings.push(ring);
    ring = [];
    prevCubic = null;
    prevQuad = null;
  };

  while (i < tokens.length) {
    const token = tokens[i];
    if (typeof token === "string") {
      const cmd = token;
      const relative = cmd >= "a" && cmd <= "z";
      const upper = cmd.toUpperCase();
      i += 1;

      const num = (): number => {
        const value = tokens[i];
        if (typeof value !== "number") {
          throw new Error(`Malformed path: expected number after '${cmd}'`);
        }
        i += 1;
        return value;
      };
      const px = (x: number) => (relative ? cx + x : x);
      const py = (y: number) => (relative ? cy + y : y);
      const point = (): Point => {
        const x = px(num());
        const y = py(num());
        return [x, y];
      };

      if (upper === "M") {
        closeRing();
        const p = point();
        cx = p[0];
        cy = p[1];
        startX = cx;
        startY = cy;
        ring.push([cx, cy]);
        // Subsequent coordinate pairs after M are implicit linetos.
        while (i < tokens.length && typeof tokens[i] === "number") {
          const q: Point = [px(num()), py(num())];
          ring.push(q);
          cx = q[0];
          cy = q[1];
        }
        prevCubic = null;
        prevQuad = null;
        continue;
      }
      if (upper === "Z") {
        cx = startX;
        cy = startY;
        closeRing();
        continue;
      }
      if (ring.length === 0) {
        throw new Error(`Malformed path: '${cmd}' before first moveto`);
      }

      switch (upper) {
        case "L": {
          const p = point();
          ring.push(p);
          cx = p[0];
          cy = p[1];
          break;
        }
        case "H": {
          const x = px(num());
          const p: Point = [x, cy];
          ring.push(p);
          cx = x;
          break;
        }
        case "V": {
          const y = py(num());
          const p: Point = [cx, y];
          ring.push(p);
          cy = y;
          break;
        }
        case "C": {
          const c1 = point();
          const c2 = point();
          const p1 = point();
          flattenCubic([cx, cy], c1, c2, p1, ring);
          prevCubic = c2;
          cx = p1[0];
          cy = p1[1];
          break;
        }
        case "S": {
          const c1: Point = prevCubic
            ? [2 * cx - prevCubic[0], 2 * cy - prevCubic[1]]
            : [cx, cy];
          const c2 = point();
          const p1 = point();
          flattenCubic([cx, cy], c1, c2, p1, ring);
          prevCubic = c2;
          cx = p1[0];
          cy = p1[1];
          break;
        }
        case "Q": {
          const c = point();
          const p1 = point();
          flattenQuadratic([cx, cy], c, p1, ring);
          prevQuad = c;
          cx = p1[0];
          cy = p1[1];
          break;
        }
        case "T": {
          const c: Point = prevQuad
            ? [2 * cx - prevQuad[0], 2 * cy - prevQuad[1]]
            : [cx, cy];
          const p1 = point();
          flattenQuadratic([cx, cy], c, p1, ring);
          prevQuad = c;
          cx = p1[0];
          cy = p1[1];
          break;
        }
        case "A":
          throw new Error("Arc path commands are not supported by the sampler");
        default:
          throw new Error(`Unsupported path command '${cmd}'`);
      }
      if (upper !== "C" && upper !== "S") prevCubic = null;
      if (upper !== "Q" && upper !== "T") prevQuad = null;
      continue;
    }
    // Bare numbers without a command are invalid in SVG path data.
    throw new Error(`Malformed path: unexpected number ${token}`);
  }
  closeRing();
  return rings;
}

// ---------------------------------------------------------------------------
// Geometry helpers. Containment uses the even-odd rule across ALL rings of
// a region: a point inside an outer ring and inside a hole ring crosses two
// boundaries and is therefore outside — correct for holes and for the
// disjoint island subpaths of MultiPolygons alike.
// ---------------------------------------------------------------------------

function edges(rings: PathRing[]): [Point, Point][] {
  const segments: [Point, Point][] = [];
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i += 1) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      if (a[0] !== b[0] || a[1] !== b[1]) segments.push([a, b]);
    }
  }
  return segments;
}

export function pointInRings(x: number, y: number, rings: PathRing[]): boolean {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i += 1) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      // Ray cast toward +x; count crossings of the horizontal ray.
      if ((a[1] > y) !== (b[1] > y)) {
        const crossX = a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]);
        if (x < crossX) inside = !inside;
      }
    }
  }
  return inside;
}

function distanceToSegment(
  px: number, py: number, ax: number, ay: number, bx: number, by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  let t = lengthSq === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / lengthSq;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return Math.hypot(px - cx, py - cy);
}

// Signed shoelace area summed over every ring. GeoJSON winding keeps
// outer rings and holes opposite, so the net area subtracts holes; the
// absolute value guards against a fully clockwise feature.
export function ringsArea(rings: PathRing[]): number {
  let area = 0;
  for (const ring of rings) {
    let sum = 0;
    for (let i = 0; i < ring.length; i += 1) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      sum += a[0] * b[1] - b[0] * a[1];
    }
    area += sum / 2;
  }
  return Math.abs(area);
}

// Gross area: sum of absolute ring areas. Used only as a floor for the
// allocation weight so a degenerate winding can never zero out a region.
function ringsGrossArea(rings: PathRing[]): number {
  let area = 0;
  for (const ring of rings) {
    let sum = 0;
    for (let i = 0; i < ring.length; i += 1) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      sum += a[0] * b[1] - b[0] * a[1];
    }
    area += Math.abs(sum) / 2;
  }
  return area;
}

function bounds(rings: PathRing[]): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const ring of rings) {
    for (const [x, y] of ring) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  return { minX, minY, maxX, maxY };
}

// ---------------------------------------------------------------------------
// Jittered-grid sampling. Grid spacing adapts per region until the hit
// count lands near the target; the RNG is consumed in a fixed row-major
// order so results are deterministic for a given seed.
// ---------------------------------------------------------------------------

function sampleGrid(
  box: { minX: number; minY: number; maxX: number; maxY: number },
  spacing: number,
  rng: () => number,
  rings: PathRing[],
): Point[] {
  const points: Point[] = [];
  const jitter = spacing * 0.5;
  for (let y = box.minY + spacing / 2; y < box.maxY; y += spacing) {
    for (let x = box.minX + spacing / 2; x < box.maxX; x += spacing) {
      const px = x + (rng() * 2 - 1) * jitter;
      const py = y + (rng() * 2 - 1) * jitter;
      if (px < box.minX || px >= box.maxX || py < box.minY || py >= box.maxY) continue;
      if (pointInRings(px, py, rings)) points.push([px, py]);
    }
  }
  return points;
}

// Returns the distance to the nearest boundary segment, but may exit
// early once `limit` is reached — callers only need to know whether the
// dot is within `edgeDistance` of an edge, not the exact distance.
function minBoundaryDistance(
  px: number, py: number, segments: [Point, Point][], limit: number,
): number {
  let best = Infinity;
  for (const [a, b] of segments) {
    const d = distanceToSegment(px, py, a[0], a[1], b[0], b[1]);
    if (d < best) best = d;
    if (best <= limit) return best;
  }
  return best;
}

function sampleOneRegion(
  zoneId: string,
  rings: PathRing[],
  target: number,
  floor: number,
  rng: () => number,
  edgeDistance: number,
): SampledDot[] {
  const box = bounds(rings);
  const boxArea = Math.max((box.maxX - box.minX) * (box.maxY - box.minY), 1);
  // First guess assumes the bbox is fully filled; irregular coastlines
  // yield fewer hits, so tighten/loosen over a few deterministic passes.
  let spacing = Math.sqrt(boxArea / Math.max(target, 1));
  let points: Point[] | null = null;
  let best: Point[] = [];
  let bestScore = Infinity;
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const candidate = sampleGrid(box, spacing, rng, rings);
    const distance = Math.abs(candidate.length - target);
    // Missing the per-region floor is the worst outcome by far; among
    // the rest, prefer the candidate closest to the target count.
    const score = candidate.length < floor
      ? (floor - candidate.length) * 100 + distance
      : distance;
    if (score < bestScore) {
      bestScore = score;
      best = candidate;
    }
    if (candidate.length >= target && candidate.length <= target * 1.75) {
      points = candidate;
      break;
    }
    const ratio = candidate.length / Math.max(target, 1);
    const next = spacing * Math.sqrt(Math.max(ratio, 0.05));
    if (Math.abs(next - spacing) < 0.1) break;
    // The floor must be reachable even for tiny regions like NCR
    // (~6×12 viewBox units), so the spacing floor stays well under 1.
    spacing = Math.min(80, Math.max(0.3, next));
  }
  let result = points ?? best;
  // Floor guarantee: if every adaptive pass still landed under the
  // per-region floor (tiny regions like NCR), keep densifying the grid
  // deterministically until the floor is met or spacing bottoms out.
  if (result.length < floor) {
    let dense = spacing * 0.7;
    for (let attempt = 0; attempt < 6 && result.length < floor; attempt += 1) {
      const candidate = sampleGrid(box, dense, rng, rings);
      if (candidate.length > result.length) result = candidate;
      dense *= 0.7;
    }
  }
  // Deterministic stride thinning if geometry overshoots the target —
  // but never thin below the per-region floor.
  if (result.length > target * 1.8 && result.length > 1) {
    const stride = Math.min(
      Math.ceil(result.length / target),
      Math.max(1, Math.floor(result.length / floor)),
    );
    result = result.filter((_, index) => index % stride === 0);
  }
  const segments = edges(rings);
  return result.map(([x, y]) => ({
    x,
    y,
    zone_id: zoneId,
    edge: minBoundaryDistance(x, y, segments, edgeDistance) <= edgeDistance,
  }));
}

// Samples every region path into dots. The budget is guaranteed to cover
// `floor` dots per region first; leftover budget is distributed in
// proportion to each region's projected area so large regions stay
// denser while NCR and island regions remain individually legible.
export function sampleRegionDots(
  features: readonly RegionPathInput[],
  options: DotSamplingOptions = {},
): SampledDot[] {
  const floor = options.floor ?? DEFAULT_REGION_FLOOR;
  const edgeDistance = options.edgeDistance ?? DEFAULT_EDGE_DISTANCE;
  const seed = options.seed ?? 0x9e3779b9;
  // Floors are a hard requirement: the effective budget can never drop
  // below regions.length * floor even if the caller asks for less.
  const budget = Math.max(
    options.budget ?? DEFAULT_DOT_BUDGET,
    features.length * floor,
  );

  const parsed = features.map((feature) => ({
    zone_id: feature.zone_id,
    rings: parsePath(feature.path),
  }));
  const weights = parsed.map((entry) => {
    const net = ringsArea(entry.rings);
    const gross = ringsGrossArea(entry.rings);
    // Net area subtracts holes; gross guards against degenerate winding.
    // A small gross fraction keeps hole-heavy shapes from vanishing.
    return Math.max(net, gross * 0.25, 1e-6);
  });
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  const extra = Math.max(0, budget - parsed.length * floor);

  const dots: SampledDot[] = [];
  parsed.forEach((entry, index) => {
    const share = totalWeight > 0 ? weights[index] / totalWeight : 1 / parsed.length;
    const target = Math.max(floor, floor + Math.round(extra * share));
    const rng = mulberry32((seed + index * 0x85ebca6b) >>> 0);
    dots.push(...sampleOneRegion(entry.zone_id, entry.rings, target, floor, rng, edgeDistance));
  });
  return dots;
}
