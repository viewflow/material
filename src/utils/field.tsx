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

import { h, FunctionalComponent } from '@stencil/core';

// The markup all text fields share; field.css has the styles.

export type FieldTone = 'idle' | 'error' | 'disabled';

interface FieldProps {
  variant: 'filled' | 'outlined';
  tone: FieldTone;
  /** There is a value or a placeholder, so the label stays above it. Focus is
   *  up to the stylesheet. */
  floated: boolean;
  label?: string;
  required?: boolean;
  leading?: unknown;
  trailing?: unknown;
  ref?: (el?: HTMLElement) => void;
  onClick?: (e: MouseEvent) => void;
}

/** The box with its label and icons around the control, which carries
 *  `id="input"` and `onFocus={markTabbed}`. */
export const Field: FunctionalComponent<FieldProps> = (props, children) => (
  <div
    class={`field ${props.variant} ${props.tone}`}
    ref={props.ref}
    onMouseDown={focusControl}
    onClick={props.onClick}
  >
    {props.leading && <span class="leading">{props.leading}</span>}
    <div class={props.floated ? 'body floated' : 'body'}>
      {props.label && (
        <label id="label" class="label" htmlFor="input">
          {props.label}{props.required ? ' *' : ''}
        </label>
      )}
      {children}
    </div>
    {props.trailing && <span class="trailing">{props.trailing}</span>}
  </div>
);

interface SupportingProps {
  tone: FieldTone;
  text?: string;
  counter?: string;
  alert: boolean;
}

/** The line under the box: help or error text, and the character counter. */
export const Supporting: FunctionalComponent<SupportingProps> = ({ tone, text, counter, alert }) =>
  text || counter ? (
    <div class={`supporting ${tone}`}>
      <span id="description" role={alert ? 'alert' : undefined}>{text}</span>
      {counter && <span class="counter">{counter}</span>}
    </div>
  ) : [];

/** "12/20", when there is a limit. */
export const countOf = (value: string | undefined, max: number | undefined) =>
  typeof max === 'number' ? `${value?.length ?? 0}/${max}` : undefined;

const NATIVE = [
  'aria-label', 'autocapitalize', 'autocomplete', 'enterkeyhint', 'inputmode', 'maxlength', 'minlength', 'spellcheck',
];

/** What the page says about the text in attributes: `autocomplete`, `inputmode`
 *  and their like. Browsers, password managers and on-screen keyboards look at
 *  the native control alone. */
export function nativeHints(el: Element): Record<string, unknown> {
  const hints: Record<string, unknown> = {};
  for (const name of NATIVE) {
    const value = el.getAttribute(name);
    if (value !== null) hints[name] = name === 'spellcheck' ? value !== 'false' : value;
  }
  return hints;
}

/** `onMouseDown` of a button that must not take the focus from the control. */
export const keepFocus = (e: MouseEvent) => e.preventDefault();

function focusControl(e: MouseEvent) {
  const field = e.currentTarget as HTMLElement;
  if (e.target !== field) return;
  e.preventDefault();
  field.querySelector<HTMLElement>('#input')?.focus();
}

// Whether the focus moves by Tab or by the pointer. `:focus-visible` cannot
// tell: a text input always matches it, and Google rings a field only for the
// keyboard.
let tabbed = false;
if (typeof document !== 'undefined') {
  document.addEventListener('keydown', (e) => { if (e.key === 'Tab') tabbed = true; }, true);
  document.addEventListener('pointerdown', () => { tabbed = false; }, true);
}

/** `onFocus` of the control in a Field. */
export const markTabbed = (e: FocusEvent) => {
  (e.currentTarget as Element).classList.toggle('tabbed', tabbed);
};
