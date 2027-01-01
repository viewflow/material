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
  Watch,
  h,
} from '@stencil/core';
import { forgetAttributes } from '../../utils/light-dom';
import { Ripple } from '../../utils/ripple';

// MD3-styled option for `material-select`. Visually mirrors a
// `material-menu-item` but emits its own `materialOptionSelect` event so a
// parent select can intercept without colliding with the menu's
// `materialMenuSelect` channel.

@Component({
  tag: 'material-option',
  styleUrl: 'material-option.css',
  shadow: true,
})
export class MaterialOption {
  @Element() el!: HTMLElement;

  @Prop() value = '';
  @Prop() label?: string;
  @Prop() leadingIcon?: string;
  @Prop() trailingIcon?: string;
  @Prop() supportingText?: string;
  @Prop({ reflect: true }) disabled = false;
  @Prop({ mutable: true, reflect: true }) selected = false;
  // Set by parent material-select (not declared as attribute). When true,
  // renders a checkbox glyph and emits `materialOptionToggle` instead of
  // `materialOptionSelect`, and Enter/Space don't close the menu.
  @Prop({ mutable: true }) multi = false;
  /** Set by the select when no more can be selected. The focus still gets here.
   *  @internal */
  @Prop({ mutable: true }) full = false;

  @Event({ bubbles: true, composed: true })
  materialOptionSelect!: EventEmitter<{ value: string }>;

  @Event({ bubbles: true, composed: true })
  materialOptionToggle!: EventEmitter<{ value: string; selected: boolean }>;

  // Request-selection channel (reference selectOptionController.ts:105-127):
  // lets a parent material-select notice `option.selected = true/false` set
  // *programmatically* from outside (SSR hydration aside, the only other
  // writers are the select's own `applySelection()` and click/keyboard,
  // which already go through materialOptionSelect/materialOptionToggle).
  // Guarded two ways against feeding back into a loop with
  // `applySelection()`: `loaded` skips the initial attribute-driven set, and
  // the select's own handlers no-op when its value/values already agree
  // with the event (which they do the instant `applySelection()` is the one
  // doing the writing, since it always runs *after* the select's own state
  // is updated).
  @Event({ bubbles: true, composed: true })
  materialOptionRequestSelection!: EventEmitter<{ value: string }>;

  @Event({ bubbles: true, composed: true })
  materialOptionRequestDeselection!: EventEmitter<{ value: string }>;

  private loaded = false;

  private activate = (e?: Event) => {
    if (this.disabled) return;
    e?.stopPropagation();
    if (this.multi) {
      this.materialOptionToggle.emit({ value: this.value, selected: !this.selected });
    } else {
      this.materialOptionSelect.emit({ value: this.value });
    }
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this.activate(e);
    }
  };

  // Don't steal focus from whatever opened the menu — the host (e.g.
  // material-select) manages focus restoration. Letting the click move
  // focus first makes the textfield's floating label flicker down then up.
  private handleMouseDown = (e: MouseEvent) => {
    e.preventDefault();
  };

  @Watch('selected')
  onSelectedChange(next: boolean) {
    // Not yet mounted: this is the initial `selected` attribute being
    // hydrated into the prop, not an external write — nothing to notify.
    if (!this.loaded) return;
    if (next) {
      this.materialOptionRequestSelection.emit({ value: this.value });
    } else {
      this.materialOptionRequestDeselection.emit({ value: this.value });
    }
  }

  componentWillLoad() {
    forgetAttributes(this.el, 'aria-selected', 'aria-checked');
  }

  componentDidLoad() {
    this.loaded = true;
  }

  render() {
    const icon = (name?: string) => name && <span class="row-icon" aria-hidden="true">{name}</span>;
    // At the other end when there is an icon in its place.
    const box = this.selected ? 'check_box' : 'check_box_outline_blank';
    const check = icon(this.multi ? box : this.selected ? 'check' : undefined);
    const disabled = this.disabled || (this.full && !this.selected);
    return (
      <Host
        role="option"
        tabindex={this.disabled ? -1 : 0}
        aria-disabled={disabled ? 'true' : null}
        aria-selected={this.selected ? 'true' : 'false'}
        aria-checked={this.multi ? (this.selected ? 'true' : 'false') : null}
        onClick={this.activate}
        onMouseDown={this.handleMouseDown}
        onKeyDown={this.handleKeyDown}
      >
        <div
          class={{ row: true, selected: this.selected, disabled }}
          data-ripple
          aria-disabled={disabled ? 'true' : null}
        >
          <Ripple />
          <slot name="leading">{icon(this.leadingIcon) || check}</slot>
          <span class="row-text">
            <span class="row-label"><slot>{this.label}</slot></span>
            {this.supportingText && (
              <span class="row-supporting"><slot name="supporting-text">{this.supportingText}</slot></span>
            )}
          </span>
          <slot name="trailing">{icon(this.trailingIcon)}</slot>
          {this.leadingIcon && check}
        </div>
      </Host>
    );
  }
}
