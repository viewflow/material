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

type Popover = HTMLElement & {
  show?: (anchor: Element) => void;
  hide?: () => void;
};

interface Invoker {
  el: HTMLElement;
  popoverTarget?: string;
  popoverTargetAction?: 'toggle' | 'show' | 'hide';
}

/** The popover that a button names in `popovertarget`. The id says nothing to
 *  the `<button>` inside, so that one gets the element: the browser then tells
 *  screen readers whether it is open, and doesn't take a click on the button
 *  for one beside the popover. Goes into `componentDidRender`. */
export function linkPopover({ el, popoverTarget }: Invoker): Popover | null {
  const button = el.shadowRoot?.querySelector('button');
  if (!popoverTarget || !button) return null;
  const popover = (el.getRootNode() as Document).getElementById?.(popoverTarget) as Popover | null;
  if (!popover?.togglePopover) return null;
  button.popoverTargetElement = popover;
  if (popover.localName === 'material-menu') button.setAttribute('aria-haspopup', 'menu');
  return popover;
}

/** What a click on the button does to its popover. False without one. */
export function togglePopover(invoker: Invoker, click: Event): boolean {
  const popover = linkPopover(invoker);
  if (!popover) return false;
  click.preventDefault(); // the browser would do it once more
  const { popoverTargetAction: action = 'toggle' } = invoker;
  const open = action === 'toggle' ? !popover.matches(':popover-open') : action === 'show';
  // A menu stands at the button that has opened it.
  if (popover.localName !== 'material-menu') popover.togglePopover(open);
  else if (open) popover.show!(invoker.el);
  else popover.hide!();
  return true;
}
