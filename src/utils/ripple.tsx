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
 * The press ripple of every control, after material-web's md-ripple.
 *
 * Mark the control with `data-ripple` and put a `<Ripple />` in it: it clips
 * the wave to the box it sits in (utils/ripple.css). One set of listeners on
 * the document serves them all, so a component has nothing to install.
 *
 *  - touch waits 150ms before showing, so scrolling across a control never
 *    flashes a ripple; a tap released within the delay still ripples;
 *  - the wave grows for 450ms and *holds* at 10% until release;
 *  - a quick tap stays pressed for a 225ms minimum, then fades for 375ms;
 *  - a click from the keyboard ripples from the center;
 *  - pointercancel / contextmenu / dragging off the control end the press.
 */
import { FunctionalComponent, h } from '@stencil/core';
import { reducedMotion } from './motion';

export const Ripple: FunctionalComponent = () => (
  <span class="md-ripple" aria-hidden="true"></span>
);

const MINIMUM_PRESS_MS = 225;
const TOUCH_DELAY_MS = 150;

const enum State {
  Inactive,
  /** Touch is down, waiting out TOUCH_DELAY_MS to tell a tap from a scroll. */
  TouchDelay,
  /** Pressed and showing; waiting for pointerup. */
  Holding,
  /** Released (or a mouse press); waiting for the click to end the press. */
  WaitingForClick,
}

let state = State.Inactive;
let control: HTMLElement | undefined;
let surface: HTMLElement | null = null;
let wave: HTMLElement | undefined;
let pointerId = -1;
let pressedAt = 0;
let touchTimer: ReturnType<typeof setTimeout> | undefined;

/** Takes the innermost control under the event, unless it is disabled. */
const target = (e: Event): boolean => {
  const found = (e.composedPath() as HTMLElement[]).find((n) => n.matches?.('[data-ripple]'));
  // Under high contrast state layers are noise.
  if (
    !found ||
    found.matches(':disabled, [disabled], [aria-disabled="true"]') ||
    matchMedia('(forced-colors: active)').matches
  ) {
    return false;
  }
  control = found;
  // Prefer a direct child; fall back to a descendant so the wave can clip to an
  // inner box smaller than the control (an icon button's circle in its target).
  surface =
    found.querySelector<HTMLElement>(':scope > .md-ripple') ?? found.querySelector('.md-ripple');
  return !!surface;
};

/** Grows a wave from the pointer, or from the center for the keyboard. */
const startPress = (e?: PointerEvent) => {
  const { width, height, left, top } = surface!.getBoundingClientRect();
  const longest = Math.max(width, height);
  const size = Math.max(Math.floor(longest * 0.2), 1);
  const scale = (Math.hypot(width, height) + 10 + Math.max(longest * 0.35, 75)) / size;
  const at = (x: number, y: number) => `${x - size / 2}px ${y - size / 2}px`;
  const center = at(width / 2, height / 2);
  const still = reducedMotion();

  wave = surface!.appendChild(document.createElement('span'));
  wave.style.cssText =
    `position:absolute;top:0;left:0;width:${size}px;height:${size}px;border-radius:50%;opacity:0;` +
    'background:radial-gradient(closest-side,currentColor 65%,transparent)';
  wave.animate({ opacity: 0.1 }, { duration: 100, fill: 'forwards' });
  wave.animate(
    [
      { translate: e ? at(e.clientX - left, e.clientY - top) : center },
      { translate: center, scale },
    ],
    { duration: still ? 0 : 450, easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: 'forwards' },
  );
  pressedAt = Date.now();
};

/** Fades the wave out, but not before it has shown for MINIMUM_PRESS_MS. */
const endPress = () => {
  const old = wave;
  if (old) {
    const delay = Math.max(MINIMUM_PRESS_MS - (Date.now() - pressedAt), 0);
    old.animate({ opacity: 0 }, { duration: 375, delay, fill: 'forwards' }).onfinish = () =>
      old.remove();
  }
  clearTimeout(touchTimer);
  control?.removeEventListener('pointerleave', onLeaveOrCancel);
  control?.removeEventListener('pointercancel', onLeaveOrCancel);
  control = wave = undefined;
  state = State.Inactive;
};

// Mid-press events must belong to the pointer that started the press.
const onLeaveOrCancel = (e: PointerEvent) => {
  if (e.pointerId === pointerId) endPress();
};

const onPointerDown = (e: PointerEvent) => {
  const touch = e.pointerType === 'touch';
  // Mouse presses only ripple for the primary button.
  if (!e.isPrimary || (!touch && e.buttons !== 1)) return;
  // A press whose control went away before its click never got to end.
  if (state !== State.Inactive) endPress();
  if (!target(e)) return;

  pointerId = e.pointerId;
  // Neither event bubbles reliably: listen on the control, for this press only.
  control!.addEventListener('pointerleave', onLeaveOrCancel);
  control!.addEventListener('pointercancel', onLeaveOrCancel);

  if (touch) {
    state = State.TouchDelay;
    touchTimer = setTimeout(() => {
      state = State.Holding;
      startPress(e);
    }, TOUCH_DELAY_MS);
  } else {
    state = State.WaitingForClick;
    startPress(e);
  }
};

const onPointerUp = (e: PointerEvent) => {
  if (e.pointerId !== pointerId) return;
  if (state === State.TouchDelay) {
    // Released within the delay: it was a tap — show the full ripple now.
    clearTimeout(touchTimer);
    startPress(e);
  } else if (state !== State.Holding) return;
  state = State.WaitingForClick;
};

const onClick = (e: MouseEvent) => {
  // Only a click from the keyboard or a script counts none; a touch has already
  // left the control by now, and must not start over from the center.
  if (state === State.Inactive && !e.detail && target(e)) startPress();
  if (state !== State.TouchDelay && state !== State.Holding) endPress();
};

if (typeof document !== 'undefined' && 'animate' in document.documentElement) {
  document.addEventListener('pointerdown', onPointerDown, true);
  document.addEventListener('pointerup', onPointerUp, true);
  document.addEventListener('click', onClick, true);
  document.addEventListener('contextmenu', endPress, true);
}
