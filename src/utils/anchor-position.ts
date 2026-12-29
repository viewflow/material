/*
 * advanced-material-web — Material 3 web components
 * Copyright (c) 2017-2026 Mikhail Podgurskiy
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * AGPLv3 with the Viewflow Library Exception — see LICENSE_EXCEPTION.
 *
 * The copyright holder regards code produced from this file with an LLM's
 * help as a derived work: placing it in a model's context is copying it.
 * A commercial licence without copyleft: https://viewflow.io/pro.html
 */

/**
 * Anchored positioning for popover-based overlays (menus, tooltips, etc.).
 *
 * Given a floating element and an anchor element, places the floater at the
 * requested side/alignment relative to the anchor, flipping to the opposite
 * side if it would overflow the viewport, shifting horizontally to stay
 * on-screen, and clamping its block-size so it can scroll internally rather
 * than spilling outside the viewport.
 *
 * The floater is expected to use `position: fixed` (which the HTML popover
 * API does by default once `popover="auto"` is set and the element is open),
 * with `inset: unset` so we can drive `top`/`left` directly.
 */
import { reducedMotion, SPATIAL } from './motion';

/**
 * Anything that can report a viewport rect. Positioning only ever reads
 * `getBoundingClientRect()`, so a caller can anchor to a pointer position or
 * any other computed box instead of a real element — the "virtual anchor"
 * pattern, which is what a right-click context menu needs.
 */
export type AnchorLike = Element | { getBoundingClientRect(): DOMRect };

export type AnchorPlacement =
  | 'bottom-start' | 'bottom-end' | 'bottom-center'
  | 'top-start' | 'top-end' | 'top-center';

export interface AnchorPositionOptions {
  placement?: AnchorPlacement;
  /** Gap between anchor edge and floater edge, in px. */
  offset?: number;
  /** Hard cap on floater height, in px. Viewport room is the other ceiling. */
  maxHeight?: number;
  /** Viewport edge padding kept clear, in px. */
  viewportPadding?: number;
  /** For a floater that opens in a way of its own. */
  unfold?: boolean;
}

const DEFAULTS: Required<AnchorPositionOptions> = {
  placement: 'bottom-start',
  offset: 4,
  maxHeight: Number.POSITIVE_INFINITY,
  viewportPadding: 8,
  unfold: true,
};

/** Returns whether the floater went below its anchor. */
export function positionAnchored(
  floater: HTMLElement,
  anchor: AnchorLike,
  opts: AnchorPositionOptions = {},
): boolean {
  const placement = opts.placement ?? DEFAULTS.placement;
  const offset = opts.offset ?? DEFAULTS.offset;
  const maxHeight = opts.maxHeight ?? DEFAULTS.maxHeight;
  const viewportPadding = opts.viewportPadding ?? DEFAULTS.viewportPadding;

  const a = anchor.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  // Reset overrides so the floater reports its natural layout size.
  // Use offsetWidth/Height — getBoundingClientRect would report the
  // transformed visual size (we animate scale during enter), which would
  // shrink our measurement and place the menu in the wrong spot.
  floater.style.maxBlockSize = '';
  floater.style.top = '0px';
  floater.style.left = '0px';
  const f = { width: floater.offsetWidth, height: floater.offsetHeight };

  const wantsBottom = placement.startsWith('bottom');
  const wantsCenter = placement.endsWith('center');
  let wantsEnd = placement.endsWith('end');
  // Alignment is logical: in RTL, `start` hugs the anchor's right edge.
  if (!wantsCenter && getComputedStyle(floater).direction === 'rtl') {
    wantsEnd = !wantsEnd;
  }

  // Vertical: try requested side, flip if it doesn't fit and the other side has more room.
  const roomBelow = vh - a.bottom - viewportPadding;
  const roomAbove = a.top - viewportPadding;
  let placeBottom = wantsBottom;
  if (placeBottom && f.height + offset > roomBelow && roomAbove > roomBelow) placeBottom = false;
  else if (!placeBottom && f.height + offset > roomAbove && roomBelow > roomAbove) placeBottom = true;

  const availableHeight = (placeBottom ? roomBelow : roomAbove) - offset;
  const cappedHeight = Math.max(48, Math.min(maxHeight, availableHeight));
  floater.style.maxBlockSize = `${cappedHeight}px`;

  const top = placeBottom
    ? a.bottom + offset
    : a.top - offset - Math.min(f.height, cappedHeight);

  // Horizontal: align to start, end, or center of anchor, then clamp to viewport.
  let left = wantsCenter
    ? a.left + (a.width - f.width) / 2
    : wantsEnd
      ? a.right - f.width
      : a.left;
  const minLeft = viewportPadding;
  const maxLeft = vw - f.width - viewportPadding;
  if (left < minLeft) left = minLeft;
  if (left > maxLeft) left = Math.max(minLeft, maxLeft);

  floater.style.top = `${Math.round(top)}px`;
  floater.style.left = `${Math.round(left)}px`;
  return placeBottom;
}

/**
 * Unfold the floater and keep it positioned while it stays open. Returns a
 * cleanup fn that removes the listeners. Re-positions on resize and on any
 * scroll in the page (capture phase, so scrolling ancestors are covered).
 */
export function trackAnchored(
  floater: HTMLElement,
  anchor: AnchorLike,
  opts?: AnchorPositionOptions,
): () => void {
  let frame = 0;
  const schedule = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      positionAnchored(floater, anchor, opts);
    });
  };
  // Skip scroll events originating inside the floater itself — re-running
  // positionAnchored mutates max-block-size, which can clobber the user's
  // in-progress scroll on the menu's internal overflow.
  const onScroll = (e: Event) => {
    if (e.target === floater || (e.target instanceof Node && floater.contains(e.target as Node))) {
      return;
    }
    schedule();
  };
  const below = positionAnchored(floater, anchor, opts);
  if (opts?.unfold !== false && !reducedMotion()) {
    // From the edge at the anchor, as Google's menus and tooltips open, with its
    // fast spatial spring. The end leaves room for the shadow.
    const folded = `inset(${below ? '0 0 100%' : '100% 0 0'} round 1rem)`;
    floater.animate?.(
      { clipPath: [folded, 'inset(-1rem round 1rem)'] },
      SPATIAL,
    );
  }
  // Results can shrink to one row and chips can wrap without a window resize.
  const resize = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : undefined;
  resize?.observe(floater);
  if (anchor instanceof Element) resize?.observe(anchor);
  window.addEventListener('resize', schedule);
  window.addEventListener('scroll', onScroll, true);
  return () => {
    resize?.disconnect();
    if (frame) cancelAnimationFrame(frame);
    window.removeEventListener('resize', schedule);
    window.removeEventListener('scroll', onScroll, true);
  };
}
