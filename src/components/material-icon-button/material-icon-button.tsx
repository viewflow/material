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
  Prop,
  Watch,
  AttachInternals,
  h,
} from '@stencil/core';
import { Ripple } from '../../utils/ripple';
import { dispatchNativeEvents } from '../../utils/form-events';
import { handleFormSubmitterClick, resolveSubmitterForm } from '../../utils/form-submitter';

export type MaterialIconButtonVariant = 'filled' | 'tonal' | 'outlined' | 'standard';
export type MaterialIconButtonSize = 'xs' | 's' | 'm' | 'l' | 'xl';
export type MaterialIconButtonShape = 'round' | 'square';
export type MaterialIconButtonWidth = 'default' | 'narrow' | 'wide';
export type MaterialIconButtonType = 'submit' | 'reset' | 'button';

@Component({
  tag: 'material-icon-button',
  styleUrl: 'material-icon-button.css',
  shadow: true,
  formAssociated: true,
})
export class MaterialIconButton {
  @Element() el!: HTMLElement;
  @AttachInternals() internals!: ElementInternals;

  @Prop({ reflect: true }) variant: MaterialIconButtonVariant = 'filled';
  @Prop({ reflect: true }) size: MaterialIconButtonSize = 's';
  @Prop({ reflect: true }) shape: MaterialIconButtonShape = 'round';
  @Prop({ reflect: true }) width: MaterialIconButtonWidth = 'default';
  @Prop() icon!: string;
  @Prop() selectedIcon?: string;
  @Prop({ reflect: true }) toggle = false;
  @Prop({ mutable: true, reflect: true }) selected = false;
  @Prop({ mutable: true, reflect: true }) disabled = false;
  /** Disabled but still focusable/reachable by keyboard and AT, per
   *  https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/#kbd_disabled_controls.
   *  Visually identical to `disabled`; the click handler blocks activation
   *  instead of the element leaving the tab order. */
  @Prop({ reflect: true, attribute: 'soft-disabled' }) softDisabled = false;
  @Prop() type: MaterialIconButtonType = 'button';
  /** Native `<button form="id">` parity: submit or reset the form with that
   *  id instead of the enclosing one — the dialog layout, where the button
   *  sits in the actions slot beside the form rather than inside it. The
   *  `form` content attribute is not honoured for custom elements, so this
   *  prop stands in for it. */
  @Prop() form?: string;
  @Prop({ reflect: true }) name?: string;
  @Prop() value = 'on';
  @Prop() href?: string;
  @Prop() target?: '_self' | '_blank' | '_parent' | '_top';
  @Prop() rel?: string;
  @Prop() download?: string;
  @Prop({ attribute: 'aria-label' }) ariaLabel?: string;
  @Prop({ attribute: 'popovertarget' }) popoverTarget?: string;
  @Prop({ attribute: 'popovertargetaction' }) popoverTargetAction?: 'toggle' | 'show' | 'hide';

  @Event() selectedChange!: EventEmitter<{ selected: boolean }>;

  private defaultSelected = false;

  componentWillLoad() {
    this.defaultSelected = this.selected;
  }

  connectedCallback() {
    this.syncFormValue();
  }

  formDisabledCallback(disabled: boolean) {
    this.disabled = disabled;
  }

  @Watch('selected')
  @Watch('toggle')
  @Watch('value')
  @Watch('disabled')
  syncFormValue() {
    if (this.toggle && !this.disabled) {
      this.internals.setFormValue(this.selected ? this.value : null);
    } else {
      this.internals.setFormValue(null);
    }
  }

  formResetCallback() {
    this.selected = this.defaultSelected;
  }

  formStateRestoreCallback(state: string | null) {
    this.selected = state === this.value;
  }

  private handleClick = (e: MouseEvent) => {
    if (this.softDisabled) {
      // Native <button disabled> never fires click; a soft-disabled button
      // stays enabled so it can, so stop it here — and stop propagation too,
      // matching material-web's Button.handleClick, so a listener on the host
      // element doesn't see activation either.
      e.stopImmediatePropagation();
      e.preventDefault();
      return;
    }
    if (this.disabled) {
      e.preventDefault();
      return;
    }
    // Toggle before the href short-circuit so toggle works on the anchor branch
    // too — previously `if (this.href) return` skipped the toggle logic entirely.
    if (this.toggle) {
      e.preventDefault();
      this.selected = !this.selected;
      this.selectedChange.emit({ selected: this.selected });
      dispatchNativeEvents(this.el, { input: true, change: true });
      return;
    }
    if (this.href) return;
    if (this.popoverTarget) {
      const root = this.el.getRootNode() as Document | ShadowRoot;
      const target = (root as Document).getElementById?.(this.popoverTarget);
      if (target && 'togglePopover' in target) {
        const action = this.popoverTargetAction ?? 'toggle';
        const t = target as HTMLElement & {
          togglePopover: (force?: boolean) => void;
          showPopover: () => void;
          hidePopover: () => void;
          show?: (anchorEl?: Element) => void;
          hide?: () => void;
        };
        // Opening via togglePopover() (not a native popovertarget on a real
        // <button>) means the browser never sets ToggleEvent.source, so an
        // anchored popover like material-menu can't find its trigger and opens
        // top-left. Use its show(anchorEl) method to pass this element as the
        // anchor. (Its private `invoker` field can't be poked from here — under
        // Stencil's lazy build the host and component instance are separate.)
        if (t.localName === 'material-menu' && typeof t.show === 'function') {
          const isOpen = t.matches(':popover-open');
          if (action === 'hide' || (action === 'toggle' && isOpen)) t.hide!();
          else t.show(this.el);
        } else if (action === 'show') t.showPopover();
        else if (action === 'hide') t.hidePopover();
        else t.togglePopover();
        return;
      }
    }
    const form = resolveSubmitterForm(this.el, this.internals, this.form);
    if (!form) return;
    if (this.type === 'submit' || this.type === 'reset') {
      handleFormSubmitterClick(e, form, this.type, {
        hostElement: this.el,
        name: this.name,
        value: this.value,
        formId: this.form,
      });
    }
  };

  render() {
    const isToggle = this.toggle;
    const on = isToggle && this.selected;
    const icon = on && this.selectedIcon ? this.selectedIcon : this.icon;

    const inner = (
      <span part="visual" class="shape">
        <span part="state-layer" aria-hidden="true"></span>
        <Ripple />
        <span class="icon-wrap">
          <span class="icon" aria-hidden="true">{icon}</span>
          <span class="badge"><slot name="badge" /></span>
        </span>
      </span>
    );

    if (this.href) {
      const rel =
        this.rel ?? (this.target === '_blank' ? 'noopener noreferrer' : undefined);
      return (
        <a
          href={this.disabled ? undefined : this.href}
          // a disabled link drops its href — without a role the aria-label
          // would sit on a generic element (WAI prohibits that)
          role={this.disabled ? 'link' : undefined}
          target={this.target}
          rel={rel}
          download={this.download}
          aria-label={this.ariaLabel}
          aria-pressed={isToggle ? String(this.selected) : undefined}
          aria-disabled={this.disabled || this.softDisabled ? 'true' : undefined}
          tabindex={this.disabled ? -1 : undefined}
          part="button"
          data-ripple
          onClick={this.handleClick}
        >
          {inner}
        </a>
      );
    }

    return (
      <button
        type={isToggle ? 'button' : this.type}
        aria-pressed={isToggle ? String(this.selected) : undefined}
        aria-disabled={this.softDisabled ? 'true' : undefined}
        aria-label={this.ariaLabel}
        disabled={this.disabled}
        part="button"
        data-ripple
        onClick={this.handleClick}
      >
        {inner}
      </button>
    );
  }
}
