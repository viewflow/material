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

import {
  Component,
  Element,
  Event,
  EventEmitter,
  Host,
  Prop,
  h,
} from '@stencil/core';
import { Ripple } from '../../utils/ripple';

@Component({
  tag: 'material-fab-menu-item',
  styleUrl: 'material-fab-menu-item.css',
  // delegatesFocus lets the group's roving `host.focus()` land on the inner
  // <a>/<button> — without it, focusing the host did nothing.
  shadow: { delegatesFocus: true },
})
export class MaterialFabMenuItem {
  @Element() el!: HTMLElement;

  @Prop() icon!: string;
  @Prop() label!: string;
  @Prop() value?: string;
  @Prop({ reflect: true }) disabled = false;
  @Prop() href?: string;
  @Prop() target?: '_self' | '_blank' | '_parent' | '_top';
  @Prop() rel?: string;
  @Prop() download?: string;
  @Prop({ attribute: 'aria-label' }) ariaLabel?: string;

  @Event({ bubbles: true, composed: true })
  materialFabMenuItemActivate!: EventEmitter<{ value?: string }>;

  private activate = () => {
    if (this.disabled) return;
    this.materialFabMenuItemActivate.emit({ value: this.value });
  };

  private handleClick = (e: MouseEvent) => {
    if (this.disabled) {
      e.preventDefault();
      return;
    }
    this.activate();
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (this.disabled) return;
    // For link items, let the browser handle activation natively: keyboard
    // activation of an <a> dispatches a click, which runs handleClick →
    // activate() and then follows the href. Calling preventDefault here (as
    // before) killed the navigation entirely.
    if (this.href) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this.activate();
    }
  };

  render() {
    const inner = [
      <span class="state-layer" aria-hidden="true"></span>,
      <Ripple />,
      <span class="icon" aria-hidden="true">{this.icon}</span>,
      <span class="label">{this.label}</span>,
    ];

    if (this.href && !this.disabled) {
      const rel =
        this.rel ?? (this.target === '_blank' ? 'noopener noreferrer' : undefined);
      return (
        <Host role="none">
          <a
            role="menuitem"
            href={this.href}
            target={this.target}
            rel={rel}
            download={this.download}
            aria-label={this.ariaLabel}
            part="item"
            class="item"
            data-ripple
            onClick={this.handleClick}
            onKeyDown={this.handleKeyDown}
          >
            {inner}
          </a>
        </Host>
      );
    }

    return (
      <Host role="none">
        <button
          type="button"
          role="menuitem"
          disabled={this.disabled}
          aria-label={this.ariaLabel}
          part="item"
          class="item"
          data-ripple
          onClick={this.handleClick}
          onKeyDown={this.handleKeyDown}
        >
          {inner}
        </button>
      </Host>
    );
  }
}
