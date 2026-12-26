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

import { Component, Element, Host, Listen, Prop, h } from '@stencil/core';
import { gettext } from '../../utils/i18n';
import { reducedMotion } from '../../utils/motion';

export type MaterialCarouselLayout = 'uncontained' | 'uncontained-multi-aspect';
export type MaterialCarouselSnap = 'none' | 'proximity' | 'mandatory';

@Component({
  tag: 'material-carousel',
  styleUrl: 'material-carousel.css',
  shadow: true,
})
export class MaterialCarousel {
  @Element() host!: HTMLElement;

  @Prop({ reflect: true }) layout: MaterialCarouselLayout = 'uncontained';
  @Prop({ reflect: true }) snap: MaterialCarouselSnap = 'proximity';
  @Prop({ attribute: 'large-width' }) largeWidth = 300;
  @Prop() parallax = true;
  @Prop({ attribute: 'aria-label' }) ariaLabel?: string;

  private scrollEl!: HTMLElement;
  private rafId?: number;
  private resizeObs?: ResizeObserver;

  connectedCallback() {
    this.resizeObs = new ResizeObserver(this.scheduleUpdate);
    this.resizeObs.observe(this.host);
  }

  componentDidLoad() {
    this.host.style.setProperty('--carousel-large-width', `${this.largeWidth}px`);

    requestAnimationFrame(() => {
      this.numberItems();
      this.update();
    });
  }

  disconnectedCallback() {
    if (this.rafId !== undefined) cancelAnimationFrame(this.rafId);
    this.rafId = undefined;
    this.resizeObs?.disconnect();
  }

  private getItems(): HTMLMaterialCarouselItemElement[] {
    const slot = this.host.shadowRoot?.querySelector('slot') as HTMLSlotElement | null;
    if (!slot) return [];
    return slot
      .assignedElements({ flatten: true })
      .filter((el) => el.tagName.toLowerCase() === 'material-carousel-item') as HTMLMaterialCarouselItemElement[];
  }

  private numberItems() {
    const items = this.getItems();
    const position = gettext('Item %(index)s of %(count)s').replace('%(count)s', String(items.length));
    items.forEach((item, i) => (item.position = position.replace('%(index)s', String(i + 1))));
  }

  private onSlotChange = () => {
    this.numberItems();
    this.scheduleUpdate();
  };

  private scheduleUpdate = () => {
    if (this.rafId !== undefined) return;
    this.rafId = requestAnimationFrame(() => {
      this.rafId = undefined;
      this.update();
    });
  };

  private update() {
    if (!this.parallax || reducedMotion()) {
      this.getItems().forEach((item) => item.style.removeProperty('--parallax'));
      return;
    }

    // Viewport-relative rects: physical on both axes, so the math is
    // direction-agnostic (offsetLeft/scrollLeft semantics differ in RTL).
    const vpRect = this.scrollEl.getBoundingClientRect();
    const viewportCenter = vpRect.left + vpRect.width / 2;

    this.getItems().forEach((item) => {
      const rect = item.getBoundingClientRect();
      const itemCenter = rect.left + rect.width / 2;
      const offset = itemCenter - viewportCenter;
      const limit = item.offsetWidth * 0.075;
      const parallax = Math.max(-limit, Math.min(limit, -offset * 0.08));
      item.style.setProperty('--parallax', `${parallax}px`);
    });
  }

  @Listen('keydown')
  onKeyDown(e: KeyboardEvent) {
    const items = this.getItems();
    if (!items.length) return;

    const idx = items.findIndex((item) => item.contains(e.target as Node));

    // Arrow keys follow the reading direction.
    const rtl = getComputedStyle(this.host).direction === 'rtl';
    const forwardKey = rtl ? 'ArrowLeft' : 'ArrowRight';
    const backKey = rtl ? 'ArrowRight' : 'ArrowLeft';

    let target = -1;
    if (e.key === forwardKey) target = Math.min(items.length - 1, idx + 1);
    else if (e.key === backKey) target = Math.max(0, idx - 1);
    else if (e.key === 'Home') target = 0;
    else if (e.key === 'End') target = items.length - 1;

    if (target >= 0 && items[target]) {
      e.preventDefault();
      items[target].focus();
      items[target].scrollIntoView({
        behavior: reducedMotion() ? 'auto' : 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }

  render() {
    return (
      <Host>
        <div
          part="scroller"
          role="group"
          aria-roledescription={gettext('carousel')}
          aria-label={this.ariaLabel}
          ref={(el) => (this.scrollEl = el!)}
          onScroll={this.scheduleUpdate}
        >
          <slot onSlotchange={this.onSlotChange} />
        </div>
      </Host>
    );
  }
}
