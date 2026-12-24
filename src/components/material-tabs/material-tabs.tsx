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
  Listen,
  Prop,
  Watch,
  h,
} from '@stencil/core';
import { reducedMotion } from '../../utils/motion';

// MD3 tabs container — holds <material-tab> children, drives selection,
// keyboard navigation, and roving tabindex. Two variants share anatomy and
// differ only in active-indicator dimensions and active color tokens.
//
// Spec: docs/wiki/specs/google-material/tabs/{overview,specs,guidelines,accessibility}.md
//
// Per ARIA tabs (manual activation, matches MD3 § Initial focus): Arrow keys
// move focus only; Space/Enter activate the focused tab.

export type MaterialTabsVariant = 'primary' | 'secondary';

interface TabEl extends HTMLElement {
  variant: MaterialTabsVariant;
  selected: boolean;
  disabled: boolean;
  tabbable: boolean;
  value?: string;
}

@Component({
  tag: 'material-tabs',
  styleUrl: 'material-tabs.css',
  shadow: true,
})
export class MaterialTabs {
  @Element() el!: HTMLElement;

  @Prop({ reflect: true }) variant: MaterialTabsVariant = 'primary';
  @Prop({ reflect: true }) scrollable = false;

  // Cancelable: a listener can call preventDefault() to veto the selection
  // (e.g. unsaved-changes guard); the previous selection is then restored.
  @Event({ bubbles: true, composed: true, cancelable: true })
  materialTabSelect!: EventEmitter<{ value?: string }>;

  private indicatorEl?: HTMLElement;
  private innerEl?: HTMLElement;
  private tablistEl?: HTMLElement;
  private ro?: ResizeObserver;
  private measured?: Element;
  private place = '';

  connectedCallback() {
    this.syncChildren();
    // The bar or the selected tab's content got another size: a wider window,
    // a font that has loaded, a badge. That is no move, so nothing slides.
    this.ro = new ResizeObserver(() => this.positionIndicator(true));
    this.ro.observe(this.el);
  }

  disconnectedCallback() {
    this.ro?.disconnect();
    this.ro = this.measured = undefined;
  }

  componentDidLoad() {
    this.positionIndicator(true);
  }

  @Watch('variant')
  @Watch('scrollable')
  syncChildren() {
    const tabs = this.tabs();
    if (!tabs.length) return;

    // Variant: propagate down so each tab knows how to render its indicator.
    for (const t of tabs) t.variant = this.variant;

    // Scrollable host marker — flips :host flex behavior in material-tab.css
    // from `flex: 1` to `flex: 0 0 auto` so tabs use intrinsic widths.
    for (const t of tabs) {
      if (this.scrollable) t.setAttribute('scrollable-host', '');
      else t.removeAttribute('scrollable-host');
    }

    // Auto-select the first enabled tab when none is active, so the
    // indicator isn't hidden (e.g. no `selected` attribute set declaratively,
    // or the previously-selected tab was removed).
    if (!tabs.some((t) => t.selected && !t.disabled)) {
      const first = tabs.find((t) => !t.disabled);
      if (first) first.selected = true;
    }

    // Roving tabindex: exactly one tabbable element. Prefer selected; else
    // first enabled.
    const selected = tabs.find((t) => t.selected && !t.disabled);
    const focusable = selected ?? tabs.find((t) => !t.disabled);
    for (const t of tabs) t.tabbable = t === focusable;

    this.positionIndicator();
  }

  /** Moves the one indicator to the selected tab; it slides there by CSS. */
  private positionIndicator(instant = false) {
    const bar = this.indicatorEl;
    const inner = this.innerEl;
    if (!bar || !inner) return;
    const selected = this.tabs().find((t) => t.selected && !t.disabled);
    bar.style.opacity = selected ? '1' : '0';
    if (!selected) return;

    // Primary indicator hugs the tab's content column; secondary spans the
    // whole cell. Measure whichever applies, relative to the (scrolling) inner
    // container so it stays aligned when the tab strip is scrolled.
    const isPrimary = this.variant === 'primary';
    const measured =
      (isPrimary && selected.shadowRoot?.querySelector('[part="content"]')) || selected;
    if (this.ro && measured !== this.measured) {
      if (this.measured) this.ro.unobserve(this.measured);
      this.ro.observe(measured);
      this.measured = measured;
    }
    const rect = measured.getBoundingClientRect();
    // Per spec: 2px in from either end of the content, which counts as 24px at
    // the least.
    const width = isPrimary ? Math.max(24, rect.width) - 4 : rect.width;
    const left = rect.left - inner.getBoundingClientRect().left + (rect.width - width) / 2;

    // Told of the size of a tab it has just begun to observe, it must not cut
    // the slide short.
    const place = `${left} ${width}`;
    if (place === this.place) return;
    this.place = place;
    bar.style.transition = instant ? 'none' : '';
    bar.style.width = `${width}px`;
    bar.style.transform = `translateX(${left}px)`;
  }

  @Listen('materialTabActivate')
  handleActivate(e: CustomEvent<{ value?: string }>) {
    const target = e.target as TabEl | null;
    if (!target || target.disabled) return;

    const tabs = this.tabs();
    const previous = tabs.find((t) => t.selected) ?? null;

    for (const t of tabs) {
      t.selected = t === target;
      t.tabbable = t === target;
    }
    this.positionIndicator();

    const evt = this.materialTabSelect.emit({ value: e.detail.value });
    if (evt.defaultPrevented) {
      // Listener vetoed the selection — restore the previous selected tab.
      for (const t of tabs) t.selected = t === previous;
      this.positionIndicator();
      return;
    }

    // Scroll a clipped tab into view (with margin) now the selection stuck.
    this.scrollToTab(target);
  }

  @Listen('keydown')
  handleKeyDown(e: KeyboardEvent) {
    if (
      e.key !== 'ArrowLeft' &&
      e.key !== 'ArrowRight' &&
      e.key !== 'Home' &&
      e.key !== 'End'
    ) {
      return;
    }
    const tabs = this.tabs().filter((t) => !t.disabled);
    if (!tabs.length) return;
    const active = (e.target as Element | null)?.closest('material-tab') as TabEl | null;
    const idx = active ? tabs.indexOf(active) : -1;

    // Flip the horizontal arrows in RTL so Arrow keys track visual direction.
    const rtl = getComputedStyle(this.el).direction === 'rtl';
    const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
    const backward = rtl ? 'ArrowRight' : 'ArrowLeft';

    let next = idx;
    if (e.key === backward) next = idx <= 0 ? tabs.length - 1 : idx - 1;
    else if (e.key === forward) next = idx === tabs.length - 1 ? 0 : idx + 1;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = tabs.length - 1;

    e.preventDefault();
    this.focusTab(tabs, next);
  }

  private focusTab(tabs: TabEl[], idx: number) {
    for (const t of tabs) t.tabbable = false;
    const target = tabs[idx];
    if (!target) return;
    target.tabbable = true;
    // Focus the inner button/anchor inside the tab's shadow root.
    const inner = target.shadowRoot?.querySelector<HTMLElement>('button, a');
    inner?.focus();
    this.scrollToTab(target);
  }

  @Listen('focusout')
  handleFocusOut() {
    // Once focus leaves the tablist entirely, snap the roving tab stop back
    // to the selected tab — so Tab-out then Tab-in re-enters on the active
    // tab rather than wherever Arrow keys last parked it.
    if (this.el.matches(':focus-within')) return;
    const tabs = this.tabs();
    const selected = tabs.find((t) => t.selected && !t.disabled);
    if (!selected) return;
    for (const t of tabs) t.tabbable = t === selected;
  }

  // Scroll a tab into view within the (scrollable) tablist, leaving a margin
  // of context at the scroll edge instead of ending flush against it.
  private scrollToTab(target: HTMLElement) {
    const scroller = this.tablistEl;
    if (!scroller) return;
    const margin = 48;
    const targetRect = target.getBoundingClientRect();
    const scrollerRect = scroller.getBoundingClientRect();
    const scroll = scroller.scrollLeft;
    const offset = targetRect.left - scrollerRect.left + scroll;
    const extent = targetRect.width;
    const hostExtent = scroller.clientWidth;
    const min = offset - margin;
    const max = offset + extent - hostExtent + margin;
    const to = Math.min(min, Math.max(max, scroll));
    if (to !== scroll) {
      scroller.scrollTo({ left: to, top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
    }
  }

  private tabs(): TabEl[] {
    return Array.from(this.el.querySelectorAll<TabEl>('material-tab'));
  }

  private handleSlotChange = () => this.syncChildren();

  render() {
    // Outer = role=tablist and (when scrollable) the horizontal scroller.
    // Inner = the flex content wrapper that grows with the tabs; the single
    // sliding indicator is absolutely positioned within it so it scrolls in
    // lockstep with the tab strip. The 1dp divider is the border of the outer
    // one, so it always spans the full width.
    return (
      <Host>
        <div
          role="tablist"
          aria-orientation="horizontal"
          class="tablist"
          ref={(el) => (this.tablistEl = el)}
        >
          <div class="inner" ref={(el) => (this.innerEl = el)}>
            <slot onSlotchange={this.handleSlotChange} />
            <span
              class="tab-indicator"
              part="indicator"
              aria-hidden="true"
              ref={(el) => (this.indicatorEl = el)}
            ></span>
          </div>
        </div>
      </Host>
    );
  }
}
