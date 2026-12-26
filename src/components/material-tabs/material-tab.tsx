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

import { Component, Element, Event, EventEmitter, Host, Prop, h } from '@stencil/core';
import { passFocus } from '../../utils/focus';
import { Ripple } from '../../utils/ripple';

// MD3 tab — child of <material-tabs>. The parent owns selection coordination,
// keyboard nav, and roving tabindex; this component renders the visual tab cell
// and emits `materialTabActivate` when clicked or activated via Space/Enter.
//
// Anatomy per spec (docs/wiki/specs/google-material/tabs/specs.md):
//   - Heights with the divider: 48dp, 64dp with an icon above the label
//   - Icon size 24dp; label 14pt / 20pt line / weight 500 / tracking 0.1pt
//   - Badge: over the icon of a primary tab (6dp overlap), otherwise at the
//     end (4dp gap)

export type MaterialTabVariant = 'primary' | 'secondary';

@Component({
  tag: 'material-tab',
  styleUrl: 'material-tab.css',
  shadow: true,
})
export class MaterialTab {
  @Element() el!: HTMLElement;

  @Prop() label!: string;
  @Prop() icon?: string;
  @Prop() value?: string;
  @Prop() href?: string;
  /** id of the element that this tab shows. A screen reader is told that it is a
   *  tab panel, and called like the tab. */
  @Prop() panel?: string;
  @Prop({ reflect: true, mutable: true }) selected = false;
  @Prop({ reflect: true }) disabled = false;
  @Prop({ reflect: true, mutable: true }) variant: MaterialTabVariant = 'primary';
  @Prop({ attribute: 'aria-label' }) ariaLabel?: string;
  /** Internal — set by parent for roving tabindex. */
  @Prop({ mutable: true }) tabbable = false;

  /** Internal: parent listens to coordinate selection. */
  @Event({ bubbles: true, composed: true })
  materialTabActivate!: EventEmitter<{ value?: string }>;

  private control?: HTMLElement;

  componentWillLoad() {
    passFocus(this.el);
  }

  /** With elements, for an id means nothing outside of its own tree. */
  componentDidRender() {
    const panel = this.panel && document.getElementById(this.panel);
    const name = this.ariaLabel ?? this.label;
    if (!panel) return;
    panel.setAttribute('role', 'tabpanel');
    if (name && !panel.hasAttribute('aria-labelledby')) panel.setAttribute('aria-label', name);
    Object.assign(this.control!, { ariaControlsElements: [panel] });
  }

  private activate = () => {
    if (this.disabled) return;
    this.materialTabActivate.emit({ value: this.value });
  };

  private handleClick = (e: MouseEvent) => {
    if (this.disabled) {
      e.preventDefault();
      return;
    }
    this.activate();
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === ' ' || e.key === 'Enter') {
      // Anchor: let the browser fire its native click for Enter (handles href);
      // for Space we need to invoke click ourselves since <a> doesn't bind it.
      if (this.href) {
        if (e.key === ' ') {
          e.preventDefault();
          (this.el.shadowRoot?.querySelector('a') as HTMLAnchorElement | null)?.click();
        }
        return;
      }
      e.preventDefault();
      this.activate();
    }
  };

  render() {
    // The indicator belongs to <material-tabs>, which slides it between the
    // tabs; for the primary variant it measures part="content".
    const body = [
      <span class="state-layer" aria-hidden="true"></span>,
      <Ripple />,
      <span class="content" part="content">
        {this.icon && (
          <span class="icon" aria-hidden="true">
            {this.icon}
          </span>
        )}
        {this.label && <span class="label">{this.label}</span>}
        <slot name="badge" />
      </span>,
    ];

    const isLink = !!this.href && !this.disabled;
    const Tag: any = isLink ? 'a' : 'button';

    const props: Record<string, unknown> = {
      ref: (el: HTMLElement) => (this.control = el),
      class: 'root',
      role: 'tab',
      'aria-selected': this.selected ? 'true' : 'false',
      'aria-disabled': this.disabled ? 'true' : null,
      'aria-label': this.ariaLabel,
      tabindex: this.tabbable && !this.disabled ? 0 : -1,
      'data-ripple': true,
      onClick: this.handleClick,
      onKeyDown: this.handleKeyDown,
    };
    if (isLink) {
      props.href = this.href;
    } else {
      props.type = 'button';
      props.disabled = this.disabled;
    }

    // Host is presentational so the inner role="tab" element is the effective
    // direct child of the parent's role="tablist" in the flattened a11y tree.
    return <Host role="presentation">{h(Tag, props, body)}</Host>;
  }
}
