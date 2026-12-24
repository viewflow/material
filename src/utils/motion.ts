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

/** `--md-motion-spatial` of the theme, for element.animate(). */
export const SPATIAL = { duration: 350, easing: 'cubic-bezier(0.42, 1.67, 0.21, 0.9)' };

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
