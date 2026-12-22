"use client";

import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import regions from "../../public/data/ph_regions.json";
import { projectRegions } from "@/lib/regionProjection";
import { formatDateLabel } from "@/lib/format";
import { usePrefersReducedMotion } from "@/lib/useMediaQuery";
import { sampleRegionDots, DEFAULT_REGION_FLOOR } from "@/lib/dotSampling";
import {
  clientToViewBox,
  createRipple,
  IDLE_DELAY_MS,
  isPointerActive,
  shouldAnimate,
  stepRipple,
  type RippleState,
} from "@/lib/mapMotion";
import {
  applyViewTransform,
  computeViewTransform,
  drawPointCloud,
  MAX_DPR,
  sizeCanvas,
  type ViewTransform,
} from "@/lib/pointCloudCanvas";
import type { RegionGeoJson } from "@/lib/types";
import type { RegionYoySnapshot } from "@/lib/cpiMetrics";

const features = projectRegions(regions as RegionGeoJson, 680, 480, 12);
const shades = ["#68add7", "#83c9ef", "#4a85ae", "#a3dcf6", "#5798c2"];
// Decorative per-region dot shades, same hero blue family the pattern
// fills used. Canvas mode looks up the same assignment by zone_id.
const zoneShade = new Map(features.map((feature, index) => [
  feature.zone_id,
  shades[index % shades.length],
]));
const shadeFor = (zoneId: string) => zoneShade.get(zoneId) ?? shades[0];

// Second tap on a touch device must land within this window of the first.
const TOUCH_WINDOW_MS = 4000;
// Dot budget follows the spec formula: viewport area / 900, capped, and
// never below the per-region floors the sampler guarantees anyway.
function heroDotBudget(): number {
  const area = window.innerWidth * window.innerHeight;
  return Math.min(5200, Math.max(features.length * DEFAULT_REGION_FLOOR, Math.round(area / 900)));
}

function formatYoy(yoy: number | null): string {
  if (yoy === null) return "unavailable";
  return `${yoy >= 0 ? "+" : ""}${yoy.toFixed(1)}%`;
}

function isCoarsePointer(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
}

// Interactive dotted map blended into the landing hero. Dot shades are
// decorative; the tooltip carries the regional YoY figure from the
// exported snapshot. A canvas draws ~2-5k sampled dots (wave + ripple)
// while a transparent SVG layer keeps the 18 regions hoverable,
// focusable, and clickable; when 2d canvas is unavailable the component
// falls back to the original pattern-fill SVG rendering.
export default function DottedMapArtwork({
  stats,
}: {
  stats: Record<string, RegionYoySnapshot>;
}) {
  const router = useRouter();
  const mapId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [activeZone, setActiveZone] = useState<string | null>(null);

  const layerRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const artRef = useRef<SVGSVGElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointer = useRef({ x: 0, y: 0, inside: false, clientX: 0, clientY: 0 });
  const lastPointerType = useRef<string>("");
  const lastActivity = useRef(0);
  const reducedMotion = usePrefersReducedMotion();
  const reducedRef = useRef(reducedMotion);

  const [panelOpen, setPanelOpen] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [parallax, setParallax] = useState(60);
  const [ripple, setRipple] = useState(true);
  const [useCanvas, setUseCanvas] = useState(false);
  const [touchHint, setTouchHint] = useState(false);
  const motion = useRef({ playing: true, speed: 1, parallax: 0.6, ripple: true });

  // Canvas-side state kept in refs so the rAF loop never re-renders.
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const dotsRef = useRef<ReturnType<typeof sampleRegionDots>>([]);
  const svgRectRef = useRef<DOMRect | null>(null);
  const viewTransform = useRef<ViewTransform | null>(null);
  const rippleState = useRef<RippleState>(createRipple());
  const timeRef = useRef(0);
  const activeZoneRef = useRef<string | null>(null);
  const onscreenRef = useRef(true);
  const pokeRef = useRef<() => void>(() => {});
  const touchArm = useRef<{ zoneId: string; at: number } | null>(null);
  const touchTimer = useRef<number | undefined>(undefined);

  // Draws one canvas frame. `still` freezes wave + ripple for the
  // reduced-motion static render. Reads only refs, so it is stable.
  const drawFrame = useCallback((still = false) => {
    const ctx = ctxRef.current;
    const canvas = canvasRef.current;
    const dots = dotsRef.current;
    const transform = viewTransform.current;
    if (!ctx || !canvas || dots.length === 0 || !transform) return;
    const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 1), MAX_DPR);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    applyViewTransform(ctx, transform, dpr);
    drawPointCloud(ctx, dots, {
      time: timeRef.current,
      speed: motion.current.speed,
      // The wave field stays applied while paused: the caller freezes
      // timeRef when playing=false, so offsets hold mid-phase instead of
      // snapping the cloud back to base positions.
      wave: !still && !reducedRef.current,
      ripple: rippleState.current,
      activeZone: activeZoneRef.current,
      hovering: pointer.current.inside,
      focused: false,
      colorForZone: shadeFor,
    });
  }, []);

  useEffect(() => {
    reducedRef.current = reducedMotion;
    motion.current = { playing, speed, parallax: parallax / 100, ripple };
    pokeRef.current();
  }, [reducedMotion, playing, speed, parallax, ripple]);

  useEffect(() => {
    activeZoneRef.current = activeZone;
    // A tooltip opening/closing changes both the idle state and which
    // dots are dimmed, so repaint even when the loop is paused.
    pokeRef.current();
    if (ctxRef.current) drawFrame();
  }, [activeZone, drawFrame]);

  // Pointer parallax: normalized position within the hero map layer.
  // Also feeds the ripple (client coords → viewBox space in the loop).
  useEffect(() => {
    function onMove(event: PointerEvent) {
      const layer = layerRef.current;
      if (!layer) return;
      const rect = layer.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const wasInside = pointer.current.inside;
      pointer.current.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.current.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      pointer.current.clientX = event.clientX;
      pointer.current.clientY = event.clientY;
      pointer.current.inside =
        event.clientX >= rect.left && event.clientX <= rect.right &&
        event.clientY >= rect.top && event.clientY <= rect.bottom;
      if (pointer.current.inside !== wasInside) {
        if (reducedRef.current) drawFrame();
        // Re-evaluate the loop on entry AND exit: leaving the layer can
        // end the pointer-active window (via the idle timeout), which
        // must cancel the rAF loop even while paused.
        pokeRef.current();
      }
      if (pointer.current.inside) {
        lastActivity.current = performance.now();
        pokeRef.current();
      }
    }
    function onLeave() {
      const wasInside = pointer.current.inside;
      pointer.current.inside = false;
      if (wasInside) {
        if (reducedRef.current) drawFrame();
        pokeRef.current();
      }
    }
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerleave", onLeave);
    window.addEventListener("blur", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("blur", onLeave);
    };
    // drawFrame is a stable useCallback; eslint dep kept for clarity.
  }, [drawFrame]);

  // Canvas + sampling setup, once per mount. Falls back silently to the
  // SVG pattern-fill rendering when no 2d context is available.
  useEffect(() => {
    const canvas = canvasRef.current;
    const svg = artRef.current;
    if (!canvas || !svg) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    ctxRef.current = context;
    setUseCanvas(true);
    if (dotsRef.current.length === 0) {
      dotsRef.current = sampleRegionDots(features, { budget: heroDotBudget() });
    }
    const syncSize = () => {
      const rect = svg.getBoundingClientRect();
      svgRectRef.current = rect;
      sizeCanvas(canvas, rect.width, rect.height, window.devicePixelRatio || 1);
      viewTransform.current = computeViewTransform(rect.width, rect.height);
      drawFrame();
    };
    syncSize();
    const observer = new ResizeObserver(syncSize);
    observer.observe(svg);
    return () => observer.disconnect();
  }, [drawFrame]);

  // One rAF loop for wave + ripple + parallax tilt. Runs only while the
  // idle state machine says the map should animate; reduced motion gets
  // a single static frame and no tilt at all.
  useEffect(() => {
    if (!useCanvas) return;
    const wrap = wrapRef.current;
    const svg = artRef.current;
    const layer = layerRef.current;
    if (!wrap || !svg || !layer) return;

    if (reducedMotion) {
      // Fully static: no wave, no parallax tilt, no ripple response.
      wrap.style.setProperty("--map-tilt-x", "0deg");
      wrap.style.setProperty("--map-tilt-y", "0deg");
      wrap.style.setProperty("--map-dx", "0px");
      wrap.style.setProperty("--map-dy", "0px");
      rippleState.current = createRipple();
      drawFrame(true);
      return;
    }

    let raf = 0;
    let last = performance.now();
    let idleTimer: number | undefined;
    const tilt = { x: 0, y: 0 };

    const syncLoop = () => {
      const input = {
        onscreen: onscreenRef.current,
        visible: !document.hidden,
        playing: motion.current.playing,
        pointerActive:
          pointer.current.inside ||
          isPointerActive(lastActivity.current, performance.now()),
        tooltipOpen: activeZoneRef.current !== null,
      };
      const run = shouldAnimate(input);
      if (run && raf === 0) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      } else if (!run && raf !== 0) {
        cancelAnimationFrame(raf);
        raf = 0;
        // Leave a clean final frame instead of a frozen mid-wave one.
        drawFrame();
      }
      // The pointer-activity window expires silently — no event fires at
      // the 4 s mark — so arm a one-shot re-check for its expiry. Only
      // needed while paused with no tooltip: playing and open tooltips
      // keep the loop alive through their own poke paths, and a pointer
      // parked inside the layer stays "active" until it leaves.
      window.clearTimeout(idleTimer);
      idleTimer = undefined;
      if (
        run &&
        !input.playing &&
        !input.tooltipOpen &&
        !pointer.current.inside &&
        isPointerActive(lastActivity.current, performance.now())
      ) {
        const remaining =
          IDLE_DELAY_MS - (performance.now() - lastActivity.current);
        idleTimer = window.setTimeout(() => {
          idleTimer = undefined;
          syncLoop();
        }, Math.max(0, remaining) + 50);
      }
    };
    pokeRef.current = syncLoop;

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const s = motion.current;
      if (s.playing) timeRef.current += dt * s.speed;

      // Ripple target in viewBox space; the spring itself lives in
      // mapMotion.stepRipple and always relaxes back to zero.
      const rect = svgRectRef.current;
      const vb = pointer.current.inside && rect
        ? clientToViewBox(pointer.current.clientX, pointer.current.clientY, rect)
        : null;
      stepRipple(
        rippleState.current,
        vb && vb.inside ? { x: vb.x, y: vb.y, active: true } : null,
        dt,
        s.ripple,
      );

      // Pointer parallax + idle drift, unchanged math from the pattern
      // version, now applied to the shared tilt wrapper.
      const px = pointer.current.inside ? pointer.current.x : 0;
      const py = pointer.current.inside ? pointer.current.y : 0;
      // Freeze the idle drift while a touch two-tap is armed: the tilt
      // wrapper moves the SVG hit layer a few px/s, which could retarget
      // a second tap on small regions (e.g. NCR) onto a neighbor.
      const drift = s.playing && touchArm.current === null ? 1 : 0;
      const targetX = px * 7 * s.parallax + Math.sin(timeRef.current * 0.4) * 3.2 * drift;
      const targetY = py * 5 * s.parallax + Math.cos(timeRef.current * 0.31) * 2.4 * drift;
      tilt.x += (targetX - tilt.x) * 0.06;
      tilt.y += (targetY - tilt.y) * 0.06;
      wrap.style.setProperty("--map-tilt-x", `${tilt.x.toFixed(3)}deg`);
      wrap.style.setProperty("--map-tilt-y", `${tilt.y.toFixed(3)}deg`);
      wrap.style.setProperty("--map-dx", `${(tilt.x * 1.6).toFixed(2)}px`);
      wrap.style.setProperty("--map-dy", `${(tilt.y * 1.6).toFixed(2)}px`);

      drawFrame();
      raf = requestAnimationFrame(tick);
    };

    function onVisibility() {
      syncLoop();
    }
    const observer = new IntersectionObserver(
      (entries) => {
        onscreenRef.current = entries[0]?.isIntersecting ?? true;
        syncLoop();
      },
      { threshold: 0 },
    );
    observer.observe(layer);
    document.addEventListener("visibilitychange", onVisibility);
    syncLoop();

    return () => {
      pokeRef.current = () => {};
      window.clearTimeout(idleTimer);
      if (raf !== 0) cancelAnimationFrame(raf);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [useCanvas, reducedMotion, drawFrame]);

  const activeFeature = features.find((feature) => feature.zone_id === activeZone);
  const activeName = activeFeature?.psa_geolocation_name ?? null;
  const activeStat = activeName ? stats[activeName] : undefined;

  function openRegion(name: string) {
    router.push(`/dashboard?region=${encodeURIComponent(name)}`);
  }

  function clearTouchArm() {
    touchArm.current = null;
    window.clearTimeout(touchTimer.current);
    setTouchHint(false);
  }

  // Coarse pointers get the two-tap flow: first tap pins the tooltip
  // with a "tap again" hint, second tap on the same region navigates.
  // Mouse and keyboard keep direct activation.
  function handleRegionActivate(
    feature: (typeof features)[number],
    event: ReactMouseEvent<SVGPathElement>,
  ) {
    event.stopPropagation();
    const name = feature.psa_geolocation_name;
    const coarse =
      lastPointerType.current === "touch" || isCoarsePointer();
    if (!coarse) {
      openRegion(name);
      return;
    }
    // event.timeStamp shares the performance.now() clock, keeping the
    // two-tap window check free of render-impure calls.
    const now = event.timeStamp;
    const arm = touchArm.current;
    if (arm && arm.zoneId === feature.zone_id && now - arm.at < TOUCH_WINDOW_MS) {
      clearTouchArm();
      openRegion(name);
      return;
    }
    touchArm.current = { zoneId: feature.zone_id, at: now };
    setTouchHint(true);
    setActiveZone(feature.zone_id);
    window.clearTimeout(touchTimer.current);
    touchTimer.current = window.setTimeout(() => {
      touchArm.current = null;
      setTouchHint(false);
      setActiveZone((current) => (current === feature.zone_id ? null : current));
    }, TOUCH_WINDOW_MS);
  }

  // Tapping empty map area (or elsewhere on the hero for touch) clears
  // the pinned tooltip and retarget state.
  function handleBackgroundActivate() {
    clearTouchArm();
    setActiveZone(null);
  }

  function notifyActivity() {
    lastActivity.current = performance.now();
    pokeRef.current();
  }

  function resetMotion() {
    setPlaying(true);
    setSpeed(1);
    setParallax(60);
    setRipple(true);
    clearTouchArm();
    setActiveZone(null);
    pointer.current.inside = false;
    pointer.current.clientX = 0;
    pointer.current.clientY = 0;
  }

  useEffect(() => () => window.clearTimeout(touchTimer.current), []);

  return (
    <div
      className="hero-map-layer"
      ref={layerRef}
      onPointerDown={notifyActivity}
      onKeyDown={notifyActivity}
      onClick={() => {
        // Only the touch flow needs tap-elsewhere clearing; mouse users
        // already clear via mouseleave/blur.
        if (isCoarsePointer() || lastPointerType.current === "touch") {
          handleBackgroundActivate();
        }
      }}
    >
      <div className="hero-map-tilt-wrap" ref={wrapRef}>
        <canvas ref={canvasRef} className="hero-map-canvas" aria-hidden="true" />
        <svg
          ref={artRef}
          className="hero-map-art"
          viewBox="0 0 680 480"
          preserveAspectRatio="xMidYMid meet"
          role="group"
          aria-label="Map of Philippine regions. Hover or focus a region for its latest inflation, and press Enter to open it in the CPI dashboard."
          onPointerDown={(event) => {
            lastPointerType.current = event.pointerType;
          }}
          onPointerMove={(event) => {
            // Hover fires pointermove without pointerdown, so track the
            // type here too — keeps mouse hover working on hybrid
            // touch+laptop devices after a tap.
            lastPointerType.current = event.pointerType;
          }}
          onClick={handleBackgroundActivate}
        >
          {!useCanvas && (
            <>
              <defs>
                <pattern id={`${mapId}-grid`} width="34" height="34" patternUnits="userSpaceOnUse">
                  <path d="M34 0H0V34" fill="none" stroke="#91b9ce" strokeOpacity=".12" />
                </pattern>
                {shades.map((shade, index) => (
                  <pattern key={shade} id={`${mapId}-dots-${index}`} width="5.5" height="5.5" patternUnits="userSpaceOnUse">
                    <circle cx="2.75" cy="2.75" r="2.05" fill={shade} />
                  </pattern>
                ))}
              </defs>
              <rect width="680" height="480" fill={`url(#${mapId}-grid)`} />
            </>
          )}
          {useCanvas && <rect width="680" height="480" fill="transparent" />}
          {features.map((feature, index) => {
            const isActive = activeZone === feature.zone_id;
            return (
              <path
                key={feature.zone_id}
                d={feature.path}
                fill={useCanvas ? "transparent" : `url(#${mapId}-dots-${index % shades.length})`}
                className={`hero-map-region${isActive ? " is-active" : ""}`}
                tabIndex={0}
                role="link"
                aria-label={`${feature.psa_geolocation_name}: year-over-year inflation ${formatYoy(stats[feature.psa_geolocation_name]?.yoy ?? null)}. Open in the CPI dashboard.`}
                // Hover handlers are gated to non-touch pointers: taps
                // synthesize mouseenter/mouseleave on some browsers,
                // which would clear the pinned two-tap tooltip. The
                // click handler owns activeZone on coarse pointers.
                onMouseEnter={() => {
                  if (lastPointerType.current !== "touch") setActiveZone(feature.zone_id);
                }}
                onMouseLeave={() => {
                  if (lastPointerType.current !== "touch") setActiveZone(null);
                }}
                onFocus={() => setActiveZone(feature.zone_id)}
                onBlur={() => setActiveZone(null)}
                onClick={(event) => handleRegionActivate(feature, event)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    openRegion(feature.psa_geolocation_name);
                  }
                }}
              />
            );
          })}
        </svg>
      </div>
      <div className="hero-map-scrim" aria-hidden="true" />
      {activeFeature && activeName && (
        <div className="hero-map-tip" role="status">
          <p className="hero-map-tip-name">{activeName}</p>
          <p className="tnum hero-map-tip-value">
            YoY {formatYoy(activeStat?.yoy ?? null)}
          </p>
          {activeStat?.latestDate && (
            <p className="tnum hero-map-tip-dates">
              Latest {formatDateLabel(activeStat.latestDate)}
              {activeStat.comparisonDate && ` · vs ${formatDateLabel(activeStat.comparisonDate)}`}
            </p>
          )}
          <p className="hero-map-tip-hint">
            {touchHint ? "Tap again to open this region" : "Enter to explore this region"}
          </p>
        </div>
      )}
      <p className="hero-map-caption">
        <span className="viewfinder-mark" aria-hidden="true">⌗</span>
        <span>{features.length} regions · illustrative dots<br /><small>Hover to inspect · select to explore</small></span>
      </p>

      <div className="hero-map-controls-wrap">
        <button
          type="button"
          className="hero-map-controls-toggle"
          aria-expanded={panelOpen}
          aria-controls="hero-map-controls"
          onClick={() => setPanelOpen((open) => !open)}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <line x1="4" y1="6" x2="20" y2="6" />
            <line x1="4" y1="12" x2="20" y2="12" />
            <line x1="4" y1="18" x2="20" y2="18" />
            <circle cx="9" cy="6" r="2" fill="#152330" />
            <circle cx="15" cy="12" r="2" fill="#152330" />
            <circle cx="8" cy="18" r="2" fill="#152330" />
          </svg>
          <span>{panelOpen ? "Hide" : "Controls"}</span>
        </button>

        <div
          id="hero-map-controls"
          className={`hero-map-controls${panelOpen ? "" : " is-hidden"}`}
          role="group"
          aria-label="Map motion controls"
        >
          <div className="hero-map-controls-head">
            <span className="hero-map-controls-title">Map motion</span>
            <button
              type="button"
              className="hero-map-play"
              aria-pressed={playing}
              onClick={() => setPlaying((on) => !on)}
            >
              {playing ? (
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <rect x="6" y="4" width="4" height="16" rx="1" />
                  <rect x="14" y="4" width="4" height="16" rx="1" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M6 4l15 8-15 8V4z" />
                </svg>
              )}
              <span>{playing ? "Pause" : "Play"}</span>
            </button>
          </div>

          <div className="hero-map-slider-row">
            <div className="hero-map-slider-head">
              <label htmlFor="hero-map-speed">Speed</label>
              <span className="tnum">{speed.toFixed(1)}×</span>
            </div>
            <input
              id="hero-map-speed"
              type="range"
              min="0.1"
              max="2.5"
              step="0.1"
              value={speed}
              className="hero-map-slider"
              onChange={(event) => setSpeed(parseFloat(event.target.value))}
            />
          </div>

          <div className="hero-map-slider-row">
            <div className="hero-map-slider-head">
              <label htmlFor="hero-map-parallax">Parallax</label>
              <span className="tnum">{parallax}%</span>
            </div>
            <input
              id="hero-map-parallax"
              type="range"
              min="0"
              max="100"
              step="5"
              value={parallax}
              className="hero-map-slider"
              onChange={(event) => setParallax(parseInt(event.target.value, 10))}
            />
          </div>

          <div className="hero-map-slider-row">
            <div className="hero-map-slider-head">
              <span id="hero-map-ripple-label">Ripple</span>
              <button
                type="button"
                role="switch"
                aria-checked={ripple}
                aria-labelledby="hero-map-ripple-label"
                className={`hero-map-switch${ripple ? " is-on" : ""}`}
                onClick={() => setRipple((on) => !on)}
              >
                <span className="hero-map-switch-dot" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="hero-map-controls-foot">
            <button type="button" className="hero-map-reset" onClick={resetMotion}>
              Reset
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
