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
  Method,
  Prop,
  Watch,
  h,
} from '@stencil/core';
import { NavigationItem, layoutChange, markWidth } from '../../utils/navigation-item';

// Expandable group for the navigation rail — an accordion of nested
// <material-navigation-item>s, patterned after the m3.material.io sidebar
// (docs/wiki/specs/google-material/navigation-rail/idea-expandable-tree-nav.md).
// Not an MD3-spec component; MD3 stops at static section headers.
//
// A11y follows the APG "disclosure navigation" pattern — button[aria-expanded]
// controlling a contained list — rather than a full ARIA tree: tree/treeitem
// roles would have to span three shadow boundaries (rail → group → item) and
// the flat-tree role composition is unreliable across browsers.
//
// In a collapsed rail the group renders like a collapsed item; activating it
// expands the parent rail and opens the group (sub-items have nowhere to go
// in a 96dp rail). With `storage-key` the open state survives reloads.

export type MaterialNavigationGroupVariant = 'rail-collapsed' | 'rail-expanded';

@Component({
  tag: 'material-navigation-group',
  styleUrl: 'material-navigation-group.css',
  shadow: true,
})
export class MaterialNavigationGroup {
  @Element() el!: HTMLElement;

  @Prop() icon?: string;
  @Prop() label!: string;

  /** Open (children visible) vs closed. */
  @Prop({ reflect: true, mutable: true }) open = false;

  /** Persist the open state in localStorage under
   *  `material-nav-group:<storage-key>`. */
  @Prop({ attribute: 'storage-key' }) storageKey?: string;

  /** Set by the parent rail, like material-navigation-item's variant. */
  @Prop({ reflect: true }) variant: MaterialNavigationGroupVariant = 'rail-expanded';

  @Prop({ attribute: 'aria-label' }) ariaLabel?: string;

  @Event() materialGroupToggle!: EventEmitter<{ open: boolean }>;

  private oldWidth?: number;

  componentWillLoad() {
    if (this.storageKey && typeof localStorage !== 'undefined') {
      const stored = localStorage.getItem(`material-nav-group:${this.storageKey}`);
      if (stored !== null) this.open = stored === '1';
    }
  }

  @Watch('open')
  onOpenChange() {
    if (this.storageKey && typeof localStorage !== 'undefined') {
      localStorage.setItem(
        `material-nav-group:${this.storageKey}`,
        this.open ? '1' : '0',
      );
    }
    this.materialGroupToggle.emit({ open: this.open });
  }

  @Watch('variant')
  onVariantChange() {
    this.oldWidth = markWidth(this.el);
  }

  /** Focus the header button — used by the rail's arrow-key navigation. */
  @Method()
  async setFocus(): Promise<void> {
    this.el.shadowRoot?.querySelector<HTMLElement>('button')?.focus();
  }

  private handleClick = () => {
    // A 96dp rail can't show sub-items: opening a group from the collapsed
    // state expands the parent rail alongside.
    if (this.variant === 'rail-collapsed') {
      this.el.closest('material-navigation-rail')?.expand();
      this.open = true;
      return;
    }
    this.open = !this.open;
  };

  render() {
    // Collapsed, it looks like an item. The chevron is omitted: activation
    // always expands the rail, so aria-expanded stays false until then.
    const expanded = this.variant === 'rail-expanded';
    return (
      <Host>
        <button
          type="button"
          {...layoutChange(this.oldWidth)}
          aria-expanded={expanded && this.open ? 'true' : 'false'}
          aria-controls={expanded ? 'group-items' : undefined}
          aria-label={this.ariaLabel ?? this.label}
          data-ripple
          onClick={this.handleClick}
        >
          <NavigationItem icon={this.icon} label={this.label} upright={!expanded}>
            {expanded && <span class="chevron" aria-hidden="true">arrow_drop_down</span>}
          </NavigationItem>
        </button>
        {expanded && (
          // `inert` (not visibility) keeps closed content unfocusable without
          // hiding it mid-animation.
          <div
            id="group-items"
            class="group-items"
            inert={!this.open}
            aria-hidden={this.open ? undefined : 'true'}
          >
            <div class={{ 'group-children': true, 'with-icon': !!this.icon }}>
              <slot />
            </div>
          </div>
        )}
      </Host>
    );
  }
}
