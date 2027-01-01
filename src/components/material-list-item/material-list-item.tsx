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
import { ownChildren } from '../../utils/light-dom';
import { Ripple } from '../../utils/ripple';

// Slots: leading | (default = label) | trailing. Slotted content overrides the
// matching icon/text props for richer cases (avatar, image, checkbox, switch).
// What is in the `action` slot stands beside the row: a button next to an item
// with `href` must not be inside its link.

// Things that handle their own activation, so a click on one is theirs and not
// the row's. Deliberately a list rather than a focusability test: slotted
// metadata (trailing text, an avatar, a badge) should still activate the row,
// and only controls should not. `[tabindex]` is excluded for the same reason —
// the row itself carries one.
const ROW_CONTROL_SELECTOR = [
  'button',
  'a[href]',
  'input',
  'select',
  'textarea',
  'material-button',
  'material-icon-button',
  'material-fab',
  'material-split-button',
  'material-checkbox',
  'material-radio',
  'material-switch',
  'material-select',
  'material-textfield',
  'material-chip',
].join(',');

function isRowControl(node: EventTarget): boolean {
  // globalThis.Element, because the `Element` in scope here is Stencil's
  // decorator import — the same shadowing material-chip notes for `Event`.
  return node instanceof globalThis.Element && node.matches(ROW_CONTROL_SELECTOR);
}

/**
 * @slot - The label, instead of the `label` property.
 * @slot leading - An icon, an avatar or a checkbox before the text.
 * @slot trailing - Text, an icon or a control after the text. With `href` it is a part of the link.
 * @slot action - A button beside the row, outside its link. Not for a list with `selection`.
 */
@Component({
  tag: 'material-list-item',
  styleUrl: 'material-list-item.css',
  shadow: true,
})
export class MaterialListItem {
  @Element() el!: HTMLElement;

  @Prop() label?: string;
  @Prop() overline?: string;
  @Prop() supportingText?: string;
  @Prop() leadingIcon?: string;
  @Prop() trailingIcon?: string;
  @Prop() trailingText?: string;
  @Prop() value?: string;
  @Prop() href?: string;

  @Prop({ reflect: true }) disabled = false;
  @Prop({ reflect: true, mutable: true }) selected = false;
  /** Master-detail "currently open / focused" highlight, distinct from `selected`.
   *  In `selection-trigger="control"` mode the parent list manages this
   *  automatically: the most recently activated item is `active`, others
   *  are not. Visually subtler than `selected` so checked rows still stand
   *  out from the open one. */
  @Prop({ reflect: true, mutable: true }) active = false;
  @Prop({ reflect: true }) divider: 'top' | 'bottom' | 'none' = 'none';
  /** Internal — set by the parent list for roving tabindex. */
  @Prop({ mutable: true }) tabbable = false;

  /** Internal: tells the parent list this item was activated. */
  @Event({ bubbles: true, composed: true })
  materialListItemActivate!: EventEmitter<{ value?: string; checked?: boolean }>;

  private link?: HTMLAnchorElement;

  componentWillLoad() {
    // The link is what has the focus, so that it is announced as a link.
    this.el.focus = (options) =>
      this.link ? this.link.focus(options) : HTMLElement.prototype.focus.call(this.el, options);
  }

  /** True when the light DOM has real headline content for the default
   *  slot — an unslotted element or non-whitespace text. */
  private hasDefaultContent(): boolean {
    return Array.from(this.el.childNodes).some((n) =>
      (n.nodeType === Node.ELEMENT_NODE && !(n as Element).hasAttribute('slot')) ||
      (n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== ''));
  }

  private leadingCheckbox() {
    return ownChildren<HTMLElement & { toggle?: () => Promise<void> }>(
      this.el,
      'material-checkbox[slot="leading"]',
    )[0];
  }

  // In a selectable list the row (role=option, aria-selected) is the single
  // interactive stop; a slotted leading checkbox is its visual — it must not
  // be a second tab stop / nested widget inside the option. It stays a real
  // form control (posts with the form) and is driven by row click / Space.
  componentDidRender() {
    const list = this.el.closest('material-list');
    const sel = list?.getAttribute('selection');
    if (sel !== 'single' && sel !== 'multi') return;
    const cb = this.leadingCheckbox();
    if (cb) {
      cb.setAttribute('nested', '');
      cb.setAttribute('aria-hidden', 'true');
    }
  }

  private activate = async (e?: Event) => {
    if (this.disabled) return;
    const list = this.el.closest('material-list');
    const trigger = list?.getAttribute('selection-trigger') ?? 'row';
    const [leading] = ownChildren(this.el, '[slot="leading"]');
    // Read the path before any await — a dispatched event's composedPath() is
    // empty once dispatch has finished.
    const path = e ? e.composedPath() : [];
    const fromLeading = !!leading && path.includes(leading);

    // A click that landed on a control the row merely contains belongs to that
    // control, not to the row. Without this, a row with a trailing action —
    // the ordinary "delete" button on a list row — toggles its leading checkbox
    // as well, so one click on delete both toggles and deletes. The leading
    // control is excluded because the branches below already account for it.
    if (!fromLeading && path.some((n) => n !== this.el && isRowControl(n))) return;

    // selection-trigger="control" — the leading control is independent. If
    // the click landed inside it, let the control handle itself (its own
    // change event drives selection). Otherwise emit a plain activate so
    // the consumer can treat row click as "open" without toggling anything.
    if (trigger === 'control') {
      if (fromLeading) return;
      this.materialListItemActivate.emit({ value: this.value });
      return;
    }

    // selection-trigger="row" (default) — row click toggles a leading checkbox.
    // Through the checkbox's own toggle(), not by assigning `checked`: the
    // checkbox owns its state and is the only thing that can announce a change
    // (`checkedChange` plus native input/change). Assigning the property would
    // move it silently, so a consumer wired to the checkbox — the first thing
    // anyone reaches for — would never hear about a row click, and Space in
    // control mode (which already goes through toggle()) would behave
    // differently from a click. Awaiting it keeps `checked` truthful: a lazily
    // loaded component's @Method resolves a microtask later, so reading the
    // property straight after the call would report the old value.
    const cb = leading?.tagName.toLowerCase() === 'material-checkbox'
      ? (leading as HTMLElement & { checked: boolean; toggle?: () => Promise<void> })
      : null;
    let checked: boolean | undefined;
    if (cb) {
      if (!fromLeading && cb.toggle) await cb.toggle();
      checked = cb.checked;
    }
    this.materialListItemActivate.emit({ value: this.value, checked });
  };

  private handleClick = (e: MouseEvent) => {
    const path = e.composedPath();
    if (ownChildren(this.el, '[slot="action"]').some((action) => path.includes(action))) return;
    // Anchor handles its own activation; just emit the event.
    if (this.href) {
      this.materialListItemActivate.emit({ value: this.value });
      return;
    }
    this.activate(e);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    // Keys belong to whatever has focus. Slotted controls — a trailing
    // icon-button, the leading checkbox — are light-DOM children of this host,
    // so their keydown bubbles here: handling it would preventDefault() the
    // control's own Space/Enter activation and act on the row instead, so
    // Space on a row's delete button would toggle the row's checkbox and never
    // delete anything. A key event aimed at the row itself has the host as its
    // target (focus sits on the host, and anything inside the shadow root
    // retargets to it).
    if (e.target !== this.el) return;
    if (e.key === 'Enter') {
      if (this.link) return; // the browser clicks it
      e.preventDefault();
      if (this.href) {
        (this.el.shadowRoot?.querySelector('a') as HTMLAnchorElement | null)?.click();
      } else {
        this.activate(e);
      }
      return;
    }
    if (e.key === ' ') {
      e.preventDefault();
      // In control mode Space toggles a leading checkbox (bulk-select gesture)
      // without changing which row is active. Falls through to activate when
      // there is no leading checkbox to toggle, or in row-trigger mode.
      const list = this.el.closest('material-list');
      const trigger = list?.getAttribute('selection-trigger') ?? 'row';
      if (trigger === 'control') {
        const cb = this.leadingCheckbox();
        if (cb?.toggle) {
          cb.toggle();
          return;
        }
      }
      this.activate(e);
    }
  };

  render() {
    // selected (checked) wins visually over active (master-detail open).
    const row = {
      row: true,
      'three-line': !!this.overline && !!this.supportingText,
      selected: this.selected,
      active: this.active && !this.selected,
      disabled: this.disabled,
    };

    const inner = (
      <div class={row} data-ripple aria-disabled={this.disabled ? 'true' : null}>
        <Ripple />

        <slot name="leading">
          {this.leadingIcon && (
            <span class="icon" aria-hidden="true">
              {this.leadingIcon}
            </span>
          )}
        </slot>

        <span class="text">
          {this.overline && (
            <span class="overline">
              {this.overline}
            </span>
          )}
          <span class="label">
            {/* Not slot fallback: whitespace between slotted children (e.g. a
                trailing icon-button on its own line) counts as assigned text
                and would suppress the fallback, silently eating `label`. */}
            <slot />
            {!this.hasDefaultContent() && this.label}
          </span>
          {this.supportingText && (
            <span class="supporting-text">
              {this.supportingText}
            </span>
          )}
        </span>

        <slot name="trailing">
          {this.trailingText && (
            <span class="trailing-text">{this.trailingText}</span>
          )}
          {this.trailingIcon && (
            <span class="icon" aria-hidden="true">
              {this.trailingIcon}
            </span>
          )}
        </slot>
      </div>
    );

    // ARIA role: both single- and multi-select present as listbox options with
    // aria-selected (a role="option" is invalid outside a listbox, and
    // menuitemcheckbox is invalid outside a menu). Plain lists → listitem.
    const list = this.el.closest('material-list');
    const sel = list?.getAttribute('selection');
    const selectable = sel === 'single' || sel === 'multi';
    const role = selectable ? 'option' : 'listitem';
    const linked = !!this.href && !selectable;
    const tabindex = !this.disabled && this.tabbable ? 0 : -1;
    const current = this.active ? 'true' : null;
    const ariaSelected = selectable ? (this.selected ? 'true' : 'false') : null;

    return (
      <Host
        role={role}
        aria-selected={ariaSelected}
        aria-current={linked ? null : current}
        aria-disabled={this.disabled ? 'true' : null}
        tabindex={linked ? null : tabindex}
        onClick={this.handleClick}
        onKeyDown={this.handleKeyDown}
      >
        <div class="item">
          {this.href ? (
            <a
              href={this.href}
              class="link"
              tabIndex={linked ? tabindex : -1}
              aria-current={linked ? current : null}
              aria-disabled={linked && this.disabled ? 'true' : null}
              ref={(el) => (this.link = linked ? el : undefined)}
            >
              {inner}
            </a>
          ) : (
            inner
          )}
          <slot name="action" />
        </div>
      </Host>
    );
  }
}
