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

import { afterDispatch } from './form-submitter';

// What the light-DOM fields share: people type into a material-textfield, and
// a hidden input beside it posts the value that the text means.

export interface TextEntry {
  el: HTMLElement;
  /** What the textfield shows. */
  display: string;
  error: boolean;
  /** Our own error. `error` can also come from the server, and that one must
   *  not keep the form from being sent again. */
  liveError: string;
  /** `value` as the textfield shows it. */
  formatted(): string;
  /** The value that a text means, or what is wrong with it. */
  read(text: string): { value: string } | { error: string };
  /** Take a new value, show it and tell about it. */
  accept(value: string): void;
}

type Textfield = HTMLElement & {
  value: string;
  setCustomValidity?(message: string): Promise<void>;
};

const textfieldOf = (host: HTMLElement) => host.querySelector<Textfield>('material-textfield');

/** Show a text even if the last render had the same: the user may have changed it. */
export function show(field: TextEntry, text: string) {
  field.display = text;
  const textfield = textfieldOf(field.el);
  if (textfield) textfield.value = text;
}

export function clearError(field: TextEntry) {
  field.error = false;
  field.liveError = '';
}

/** Keep the form from being sent while the text has no value. */
export const setValidity = (host: HTMLElement, message: string) =>
  textfieldOf(host)?.setCustomValidity?.(message);

export function commitText(field: TextEntry, typed: string) {
  const text = typed.trim();
  if (text === field.formatted() && !field.liveError) return;
  const result = text ? field.read(text) : { value: '' };
  if ('error' in result) {
    show(field, typed);
    field.error = true;
    field.liveError = result.error;
  } else {
    field.accept(result.value);
  }
}

/** The error goes as soon as the text is right; the value waits for the blur. */
export function checkTyping(field: TextEntry, typed: string) {
  const text = typed.trim();
  if (field.liveError && !(text && 'error' in field.read(text))) clearError(field);
}

/** The input that a key goes to, if it is the one of the textfield of `host`. */
export function inTextfield(host: HTMLElement, e: KeyboardEvent): HTMLInputElement | undefined {
  const input = e.composedPath()[0] as HTMLInputElement;
  return input.localName === 'input' && !e.defaultPrevented && !e.isComposing
    && (input.getRootNode() as ShadowRoot).host === textfieldOf(host) ? input : undefined;
}

/** The form reads the value right after the key, before any blur. */
export function commitOnEnter(field: TextEntry, e: KeyboardEvent) {
  const input = e.key === 'Enter' && inTextfield(field.el, e);
  if (!input) return;
  commitText(field, input.value);
  if (field.liveError) e.preventDefault();
}

/** Calls `restore` when the form around `host` is reset. Returns the way to stop. */
export function onFormReset(host: HTMLElement, restore: () => void): () => void {
  const form = host.closest('form');
  const listener = (e: Event) => afterDispatch(e, restore);
  form?.addEventListener('reset', listener);
  return () => form?.removeEventListener('reset', listener);
}
