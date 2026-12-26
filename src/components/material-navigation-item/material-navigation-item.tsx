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

import { Component, Element, Event, EventEmitter, Method, Prop, Watch, h, Host } from '@stencil/core';
import { NavigationItem, layoutChange, markWidth } from '../../utils/navigation-item';
import { passFocus } from '../../utils/focus';

// MD3 Expressive navigation item — shared by navigation-rail (collapsed/expanded)
// and navigation-bar, which set `variant`.
//
// Sizing per spec:
//   rail-collapsed : 64dp tall, 56×32 indicator around the icon, label below
//   rail-expanded  : 56dp tall, indicator hugs icon and label beside each other
//   bar            : same as rail-collapsed (nav-bar, compact)
//   bar-horizontal : 40dp indicator around icon and label (nav-bar, medium)

export type MaterialNavigationItemVariant =
  | 'rail-collapsed'
  | 'rail-expanded'
  | 'bar'
  | 'bar-horizontal';

@Component({
  tag: 'material-navigation-item',
  styleUrl: 'material-navigation-item.css',
  shadow: true,
})
export class MaterialNavigationItem {
  @Element() el!: HTMLElement;

  /** Material Symbols glyph. Optional — sub-items inside
   *  material-navigation-group typically render label-only. */
  @Prop() icon?: string;
  @Prop() activeIcon?: string;
  @Prop() label!: string;
  @Prop() href?: string;
  @Prop() value?: string;
  @Prop({ reflect: true, mutable: true }) active = false;
  @Prop({ reflect: true }) disabled = false;
  @Prop({ reflect: true }) variant: MaterialNavigationItemVariant = 'rail-collapsed';
  @Prop({ attribute: 'aria-label' }) ariaLabel?: string;

  @Event() materialSelect!: EventEmitter<{ value?: string }>;

  private oldWidth?: number;

  @Watch('variant')
  onVariantChange() {
    this.oldWidth = markWidth(this.el);
  }

  /** Focus the inner button/link — used by the rail's arrow-key navigation. */
  @Method()
  async setFocus(): Promise<void> {
    this.el.shadowRoot?.querySelector<HTMLElement>('a, button')?.focus();
  }

  private handleClick = (e: MouseEvent) => {
    if (this.disabled) {
      e.preventDefault();
      return;
    }
    this.materialSelect.emit({ value: this.value });
  };

  componentWillLoad() {
    passFocus(this.el);
  }

  render() {
    const isLink = !!this.href && !this.disabled;
    const Tag: any = isLink ? 'a' : 'button';
    const ownActiveIcon = this.active && this.activeIcon;

    const props: Record<string, unknown> = {
      ...layoutChange(this.oldWidth),
      'aria-label': this.ariaLabel,
      'aria-current': this.active ? 'page' : undefined,
      'data-ripple': true,
      onClick: this.handleClick,
    };
    if (isLink) {
      props.href = this.href;
    } else {
      props.type = 'button';
      props.disabled = this.disabled;
    }

    return (
      <Host>
        <Tag {...props}>
          <NavigationItem
            icon={ownActiveIcon ? this.activeIcon : this.icon}
            iconStyle={this.active && !ownActiveIcon ? { fontVariationSettings: '"FILL" 1' } : {}}
            label={this.label}
            upright={this.variant === 'rail-collapsed' || this.variant === 'bar'}
          >
            <slot name="badge" />
          </NavigationItem>
        </Tag>
      </Host>
    );
  }
}
