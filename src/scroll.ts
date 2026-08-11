/**
 * Low-level scrolling helpers shared by the wheel columns.
 *
 * Everything here operates on a plain scroll container: the wheel's visual 3D
 * drum is driven from that container's `scrollTop`, so native momentum,
 * rubber-banding and scroll-snap all come for free.
 */

/** rAF frames of no movement before a scroll counts as settled. */
const DEFAULT_SETTLE_FRAMES = 8;

export interface ScrollWatcherOptions {
  frames?: number;
  onStart?: () => void;
  onFrame?: () => void;
  onStop?: () => void;
}

export interface ScrollWatcher {
  destroy(): void;
  isRunning(): boolean;
}

/**
 * Detects scroll start / per-frame movement / settle on a scroll container.
 *
 * A one-shot `scroll` listener kicks off a rAF loop; the loop reports every
 * frame and declares the scroll finished once the position has been identical
 * for `frames` frames, then re-arms the one-shot listener. `scrollend` is not
 * used as the primary signal because it is still missing in Safari, and we need
 * the per-frame callback anyway to drive the fallback renderer.
 */
export function createScrollWatcher(
  target: HTMLElement,
  { frames = DEFAULT_SETTLE_FRAMES, onStart, onFrame, onStop }: ScrollWatcherOptions = {}
): ScrollWatcher {
  let last: number | null = null;
  let repeats = 0;
  let raf: number | null = null;
  let destroyed = false;

  const arm = (): void => {
    if (!destroyed) {
      target.addEventListener('scroll', kick, { once: true, passive: true });
    }
  };

  const frame = (): void => {
    onFrame?.();

    const position = target.scrollTop;
    repeats = position !== last ? 1 : repeats + 1;
    last = position;

    if (repeats >= frames) {
      raf = null;
      last = null;
      repeats = 0;
      arm();
      onStop?.();
      return;
    }

    raf = requestAnimationFrame(frame);
  };

  const kick = (): void => {
    if (destroyed) {
      return;
    }

    onStart?.();

    if (raf !== null) {
      return;
    }

    last = target.scrollTop;
    repeats = 1;
    raf = requestAnimationFrame(frame);
  };

  arm();

  return {
    destroy(): void {
      destroyed = true;

      if (raf !== null) {
        cancelAnimationFrame(raf);
        raf = null;
      }

      target.removeEventListener('scroll', kick);
    },
    isRunning(): boolean {
      return raf !== null;
    },
  };
}

/**
 * Teleports the scroll position across the seam of a looping list.
 *
 * The list repeats `pad` rows at each end, so the stretch of scroll either side
 * of the real range shows exactly the same values as the stretch it maps onto.
 * Jumping between the two is invisible, and because the pad is several rows
 * deep a fling can overshoot into it and be caught mid-flight.
 */
export function maintainInfiniteLoop(
  el: HTMLElement,
  step: number,
  pad: number,
  count: number
): void {
  if (pad <= 0 || step <= 0 || count <= 0) {
    return;
  }

  const span = count * step;
  const low = (pad - 0.5) * step;
  const high = (pad + count - 0.5) * step;

  if (el.scrollTop < low) {
    el.scrollTop += span;
  } else if (el.scrollTop > high) {
    el.scrollTop -= span;
  }
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export interface DragShimOptions {
  /** Called on every move so the caller can keep a looping list stitched. */
  onMove?: () => void;
  /** Where the release should land, given the projected (inertial) scrollTop. */
  resolve: (projectedTop: number) => number;
  onStart?: () => void;
  onRelease?: () => void;
}

interface Sample {
  y: number;
  t: number;
}

/** How far a flick coasts, in milliseconds of projected travel. */
const INERTIA_MS = 220;
const MAX_SAMPLES = 5;

/**
 * Mouse dragging for the wheel.
 *
 * Touch and pen deliberately fall through to native scrolling — the platform's
 * momentum and rubber-banding beat anything we would hand-roll, and Home
 * Assistant is used on phones far more than on desktops.
 */
export function createDragShim(
  el: HTMLElement,
  { onMove, resolve, onStart, onRelease }: DragShimOptions
): () => void {
  let pointerId: number | null = null;
  let startY = 0;
  let startTop = 0;
  let samples: Sample[] = [];

  const onPointerDown = (event: PointerEvent): void => {
    if (event.pointerType !== 'mouse' || event.button !== 0 || pointerId !== null) {
      return;
    }

    pointerId = event.pointerId;
    startY = event.clientY;
    startTop = el.scrollTop;
    samples = [{ y: event.clientY, t: performance.now() }];

    el.setPointerCapture(event.pointerId);
    el.style.scrollSnapType = 'none';
    onStart?.();
  };

  const onPointerMove = (event: PointerEvent): void => {
    if (event.pointerId !== pointerId) {
      return;
    }

    event.preventDefault();
    el.scrollTop = startTop - (event.clientY - startY);
    onMove?.();

    samples.push({ y: event.clientY, t: performance.now() });

    if (samples.length > MAX_SAMPLES) {
      samples.shift();
    }
  };

  const finish = (event: PointerEvent): void => {
    if (event.pointerId !== pointerId) {
      return;
    }

    pointerId = null;
    el.style.scrollSnapType = '';

    if (el.hasPointerCapture(event.pointerId)) {
      el.releasePointerCapture(event.pointerId);
    }

    const first = samples[0];
    const last = samples[samples.length - 1];
    const elapsed = last && first ? last.t - first.t : 0;
    // Positive velocity means the finger moved down, which scrolls up.
    const velocity = elapsed > 0 ? (last.y - first.y) / elapsed : 0;

    const top = resolve(el.scrollTop - velocity * INERTIA_MS);

    el.scrollTo({ top, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    samples = [];
    onRelease?.();
  };

  el.addEventListener('pointerdown', onPointerDown);
  el.addEventListener('pointermove', onPointerMove);
  el.addEventListener('pointerup', finish);
  el.addEventListener('pointercancel', finish);

  return (): void => {
    el.removeEventListener('pointerdown', onPointerDown);
    el.removeEventListener('pointermove', onPointerMove);
    el.removeEventListener('pointerup', finish);
    el.removeEventListener('pointercancel', finish);
  };
}
