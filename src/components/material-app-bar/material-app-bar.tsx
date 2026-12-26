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

import { Component, Element, Prop, State, Watch, h, Host } from '@stencil/core';
import { bannerRole, hasSlotted } from '../../utils/light-dom';
import { reducedMotion } from '../../utils/motion';

// MD3 Expressive top app bar — small / medium-flexible / large-flexible.
// Search variant lives in <material-search-app-bar>.
//
// Spec: docs/wiki/specs/google-material/app-bars/specs.md
//
// Heights (dp = px):
//   small  64
//   medium 112, 136 with a subtitle → 64 collapsed (Headline Medium → Title Large)
//   large  120, 152 with a subtitle → 64 collapsed (Display Small  → Title Large)
//
// On scroll the container fills with `surface container` instead of `surface`.
// Medium/large additionally shrink to the small layout. On a page of another
// color give this color to `::part(bar)`.

export type MaterialAppBarVariant = 'small' | 'medium' | 'large';
export type MaterialAppBarAlign = 'leading' | 'centered';

@Component({
  tag: 'material-app-bar',
  styleUrl: 'material-app-bar.css',
  shadow: true,
})
export class MaterialAppBar {
  @Element() el!: HTMLElement;

  @Prop({ reflect: true }) variant: MaterialAppBarVariant = 'small';
  @Prop({ reflect: true }) align: MaterialAppBarAlign = 'leading';
  @Prop() collapseOnScroll = true;
  /** CSS selector for the scrolling element. Empty string → window. */
  @Prop() scrollTarget?: string;
  @Prop({ mutable: true, reflect: true }) scrolled = false;
  @Prop({ attribute: 'aria-label' }) ariaLabel?: string;

  @State() hasSubtitle = false;

  private scrollEl: Window | HTMLElement = window;
  private rafId = 0;
  private listening = false;
  private barEl?: HTMLElement;
  private flexible?: boolean;
  private foldFrom?: number;

  // Track whether the subtitle slot has content so the wrapper can collapse
  // without an invalid `:has(::slotted(*))` CSS selector.
  private onSubtitleSlotChange = (e: Event) => {
    const slot = e.target as HTMLSlotElement;
    const nodes = slot.assignedNodes({ flatten: true });
    this.hasSubtitle = nodes.some(
      (n) => n.nodeType === Node.ELEMENT_NODE || !!n.textContent?.trim(),
    );
  };

  componentWillLoad() {
    this.hasSubtitle = hasSlotted(this.el, 'subtitle');
  }

  connectedCallback() {
    this.attachScroll();
  }

  disconnectedCallback() {
    this.detachScroll();
  }

  @Watch('scrollTarget')
  reattachScroll() {
    this.detachScroll();
    this.attachScroll();
  }

  private attachScroll() {
    const target = this.resolveScrollTarget();
    if (!target) return;
    this.scrollEl = target;
    target.addEventListener('scroll', this.onScroll, { passive: true });
    this.listening = true;
    this.updateScrolled();
  }

  private detachScroll() {
    if (!this.listening) return;
    this.scrollEl.removeEventListener('scroll', this.onScroll);
    this.listening = false;
    cancelAnimationFrame(this.rafId);
  }

  private resolveScrollTarget(): Window | HTMLElement | null {
    if (!this.scrollTarget) return window;
    return document.querySelector<HTMLElement>(this.scrollTarget) ?? window;
  }

  private onScroll = () => {
    if (this.rafId) return;
    this.rafId = requestAnimationFrame(() => {
      this.rafId = 0;
      this.updateScrolled();
    });
  };

  private updateScrolled() {
    const top =
      this.scrollEl === window
        ? window.scrollY
        : (this.scrollEl as HTMLElement).scrollTop;
    this.scrolled = top > 0;
  }

  componentWillRender() {
    const flexible = this.variant !== 'small' && !(this.scrolled && this.collapseOnScroll);
    if (flexible !== this.flexible) this.foldFrom = this.barEl?.offsetHeight;
    this.flexible = flexible;
  }

  /** Between the small and the flexible layout the headline changes places: the
   *  bar folds to its new height while the headline fades in there. */
  componentDidRender() {
    const from = this.foldFrom;
    this.foldFrom = undefined;
    if (!from || reducedMotion()) return;
    const bar = this.barEl!;
    const height = [`${from}px`, `${bar.offsetHeight}px`];
    bar.animate({ height, overflow: ['clip', 'clip'] }, { duration: 200, easing: 'ease' });
    bar.querySelector('.headline-block')!.animate({ opacity: [0, 1] }, 200);
  }

  render() {
    return (
      <Host>
        <div
          class={{ bar: true, flexible: !!this.flexible }}
          part="bar"
          role={bannerRole(this.el) ?? (this.ariaLabel ? 'group' : undefined)}
          aria-label={this.ariaLabel}
          data-variant={this.variant}
          data-align={this.align}
          ref={(el) => (this.barEl = el)}
        >
          <div class="leading">
            <slot name="leading" />
          </div>
          <div class="headline-block">
            <span class="headline">
              <slot name="headline" />
            </span>
            <span class={{ subtitle: true, 'has-content': this.hasSubtitle }}>
              <slot name="subtitle" onSlotchange={this.onSubtitleSlotChange} />
            </span>
          </div>
          <div class="trailing">
            <slot name="trailing" />
          </div>
        </div>
      </Host>
    );
  }
}
