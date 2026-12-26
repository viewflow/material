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
import { Ripple } from './ripple';

/** For the root of an item that has changed its layout: how wide its mark was
 *  before. Nothing until then, so that items don't animate on page load. */
export const layoutChange = (from?: number) => ({
  class: { root: true, moved: from !== undefined },
  style: from === undefined ? {} : { '--_from': `${from}px` },
});

/** The width of the mark, to be taken before the new layout renders. None in a
 *  modal rail, where the items don't change but come and go with the panel. */
export const markWidth = (el: HTMLElement) =>
  el.closest('[data-modal]')
    ? undefined
    : el.shadowRoot?.querySelector<HTMLElement>('.item')?.offsetWidth;

/** Mark, icon and label of a navigation item or a group's header; what comes
 *  as a child goes after the icon, or after the label where that is beside it.
 *  Read aloud, the label is always first: "Inbox, 3". Styled by
 *  utils/navigation-item.css. */
export const NavigationItem: FunctionalComponent<{
  icon?: string;
  iconStyle?: { [name: string]: string };
  label: string;
  upright: boolean;
}> = ({ icon, iconStyle, label, upright }, children) => {
  // The key makes it a new label, which fades in at its new place.
  const text = <span class="label" key={upright ? 'under' : 'beside'}>{label}</span>;
  return [
    upright && text,
    <span class="item">
      <span class="mark" aria-hidden="true"><Ripple /></span>
      {icon && <span class="icon" style={iconStyle} aria-hidden="true">{icon}</span>}
      {!upright && text}
      {children}
    </span>,
  ];
};
