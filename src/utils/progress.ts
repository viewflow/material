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

import { gettext, ownName } from './i18n';

// What the linear and the circular indicator share. Each line in them is a path
// with a single dash from --a to --b; progress.css moves the ends with the
// numbers registered here, for only registered properties can be animated.

for (const name of ['head', 'tail', 'head-2', 'tail-2', 'wave']) {
  try {
    CSS.registerProperty({ name: `--md-${name}`, syntax: '<number>', inherits: true, initialValue: '0' });
  } catch {
    // Another copy of the library was first, or this is no browser.
  }
}

/** 0…100, or undefined while nobody knows how long it takes. */
export const percent = (value?: number) =>
  value == null || Number.isNaN(value) ? undefined : Math.min(100, Math.max(0, value));

export const loadingLabel = (el: Element, label?: string) =>
  label ?? el.getAttribute('aria-label') ?? ownName(gettext('Loading'));

export const progressAria = (el: Element, label?: string, value?: number) => ({
  'role': 'progressbar',
  'aria-label': loadingLabel(el, label),
  'aria-valuemin': value === undefined ? null : '0',
  'aria-valuemax': value === undefined ? null : '100',
  'aria-valuenow': value === undefined ? null : String(value),
});

export const progressHead = (value?: number) =>
  value === undefined ? {} : { '--md-head': String(value / 100) };

/** Google's wave is flat at the beginning and at the end of the way. */
export const waveHeight = (dp: number, value?: number) => (value! <= 10 || value! >= 95 ? 0 : dp);
