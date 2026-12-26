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

import { FunctionalComponent, h } from '@stencil/core';
import { gettext } from './i18n';

/** What a screen reader says when it appears, though the focus is elsewhere.
 *  The element has to be there before its text. */
export const Live: FunctionalComponent<{ text?: string; assertive?: boolean }> = ({ text, assertive }) => (
  <div class="md-live" role="status" aria-live={assertive ? 'assertive' : 'polite'} aria-atomic="true">
    {text}
  </div>
);

/** How many options a list has: that it has opened, only the eyes see. */
export const resultCount = (count: number) => gettext('Results: %s').replace('%s', String(count));

/** The text of a snackbar, and that something can be done about it. */
export const withAction = (message?: string, action?: string) =>
  [message, action].filter(Boolean).join(' — ');
