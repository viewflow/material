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

const CONTROL = 'material-textfield, a[href], button:enabled, input:enabled, [tabindex="0"]';

/** `focus()` of a component goes to the control in it. Not by `delegatesFocus`:
 *  a click beside the control would move the focus as well. */
export function passFocus(host: HTMLElement) {
  host.focus = (options) => {
    const control = host.shadowRoot?.querySelector<HTMLElement>('#input:not([aria-disabled="true"])')
      ?? host.shadowRoot?.querySelector<HTMLElement>(CONTROL)
      ?? host.querySelector<HTMLElement>(CONTROL);
    control?.focus(options);
  };
}
