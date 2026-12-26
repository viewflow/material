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

import { Component, Element, Host, Prop, State, h } from '@stencil/core';
import { gettext } from '../../utils/i18n';
import { Ripple } from '../../utils/ripple';

export type MaterialCarouselItemAspect = '16:9' | '9:16' | '1:1' | '3:4';

@Component({
  tag: 'material-carousel-item',
  styleUrl: 'material-carousel-item.css',
  // delegatesFocus so the carousel's roving arrow-key `item.focus()` lands on
  // the surface rather than being a no-op on the non-focusable host.
  shadow: { delegatesFocus: true },
})
export class MaterialCarouselItem {
  @Element() el!: HTMLElement;

  @Prop({ reflect: true }) aspect?: MaterialCarouselItemAspect;
  @Prop() href?: string;
  @Prop() target?: '_self' | '_blank' | '_parent' | '_top';
  @Prop() rel?: string;
  @Prop({ reflect: true }) clickable = false;
  @Prop({ reflect: true }) disabled = false;
  @Prop({ attribute: 'aria-label' }) ariaLabel?: string;
  /** "Item 3 of 10". The carousel writes it. */
  @Prop() position?: string;

  @State() private hasText = false;

  private onTextSlotChange = (e: Event) => {
    const slot = e.target as HTMLSlotElement;
    const hasAssignedText = slot.assignedNodes({ flatten: true }).some(
      (n) =>
        n.nodeType === Node.ELEMENT_NODE ||
        (n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== ''),
    );
    this.hasText = hasAssignedText || this.hasProjectedText();
  };

  private onBlockedClick = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  private hasProjectedText(): boolean {
    return Array.from(this.el.childNodes).some((node) => {
      if (node.nodeType !== Node.ELEMENT_NODE) return false;
      const slot = (node as Element).getAttribute('slot');
      return slot === 'headline' || slot === 'supporting';
    });
  }

  render() {
    const isLink = !!this.href;
    const isButton = !isLink && this.clickable;
    const rel = this.rel ?? (this.target === '_blank' ? 'noopener noreferrer' : undefined);
    const hasText = this.hasText || this.hasProjectedText();
    // A link is called what stands on it, where it stands comes after.
    const named = this.ariaLabel || this.el.textContent?.trim()
      || this.el.querySelector('img[alt]:not([alt=""])');
    const label = this.ariaLabel ?? (named ? undefined : this.position);
    const description = named ? this.position : undefined;

    const inner = [
      <slot name="media" />,
      <slot />,
      <div part="text" hidden={!hasText}>
        <slot name="headline" onSlotchange={this.onTextSlotChange} />
        <slot name="supporting" onSlotchange={this.onTextSlotChange} />
      </div>,
      <span part="state-layer" aria-hidden="true" />,
      (isLink || isButton) && <Ripple />,
    ];

    if (isLink) {
      return (
        <Host>
          <a
            part="surface"
            data-ripple
            href={this.disabled ? undefined : this.href}
            role={this.disabled ? 'link' : undefined}
            target={this.target}
            rel={rel}
            aria-label={label}
            aria-description={description}
            aria-disabled={this.disabled ? 'true' : undefined}
            tabindex={this.disabled ? -1 : 0}
            onClick={this.disabled ? this.onBlockedClick : undefined}
          >
            {inner}
          </a>
        </Host>
      );
    }

    if (isButton) {
      return (
        <Host>
          <button
            part="surface"
            data-ripple
            type="button"
            disabled={this.disabled}
            aria-label={label}
            aria-description={description}
          >
            {inner}
          </button>
        </Host>
      );
    }

    return (
      <Host>
        {/* group + roledescription: the standard carousel-slide semantics,
            and a role that may legitimately carry the aria-label */}
        <div
          part="surface"
          role="group"
          aria-roledescription={gettext('slide')}
          aria-label={this.ariaLabel ?? this.position}
          tabindex={this.disabled ? -1 : 0}
        >
          {inner}
        </div>
      </Host>
    );
  }
}
