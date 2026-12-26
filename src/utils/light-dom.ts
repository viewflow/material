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

// Render and lifecycle hooks also run on the server, and the DOM there knows
// neither `:scope` nor MutationObserver.

/** The element's own children that match: `:scope > selector`. */
export const ownChildren = <T extends Element = HTMLElement>(el: Element, selector: string): T[] =>
  (Array.from(el.children) as T[]).filter((child) => child.matches(selector));

/** The role of a bar at the top: like the native <header>, it is the banner of the
 *  page unless it stands in a part of it. */
export const bannerRole = (el: Element) =>
  el.closest('main, article, aside, nav, section, dialog') ? undefined : 'banner';

/**
 * Whether the element has something for the slot. A server-rendered page has
 * filled its slots before our code arrives, so there `slotchange` tells of
 * later changes only.
 */
export const hasSlotted = (el: Element, name: string) =>
  ownChildren(el, `[slot="${name}"]`).length > 0;

/**
 * Takes back what the server wrote into attributes that a component sets on
 * itself. Stencil would take them for the page's own and leave them as they are.
 */
export const forgetAttributes = (el: Element, ...names: string[]) =>
  names.forEach((name) => el.removeAttribute(name));

/**
 * Whether the element came from the server with its content. Its first render
 * has to repeat that content, and the server knows no window: what depends on
 * the window waits for `componentDidLoad`.
 */
export const isServerRendered = (el: Element) => !!(el.shadowRoot ?? el).firstElementChild;

/** Calls `onChange` when elements under `el` come, go or change one of `attributes`. */
export const watchChildren = (el: Element, onChange: () => void, attributes?: string[]) => {
  if (typeof MutationObserver === 'undefined') return undefined;
  const observer = new MutationObserver(onChange);
  observer.observe(el, { childList: true, subtree: true, attributeFilter: attributes });
  return observer;
};
