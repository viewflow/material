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
  Method,
  Prop,
  State,
  Watch,
  AttachInternals,
  h,
} from '@stencil/core';
import { Field, FieldTone, Supporting, isHelpLinkEvent, keepFocus, markTabbed } from '../../utils/field';
import { FieldChips, hiddenChips, limitText } from '../../utils/field-chips';
import { passFocus } from '../../utils/focus';
import { gettext } from '../../utils/i18n';
import { Live } from '../../utils/live';
import { activateOnLabelClick, controlName, dispatchNativeEvents } from '../../utils/form-events';
import { createTypeahead, TypeaheadHandle } from '../../utils/typeahead';
import { handleInvalidEvent, defineValiditySurface } from '../../utils/native-validation';

export type MaterialSelectVariant = 'filled' | 'outlined';

// Internal delimiter for the multi-select `value` string mirror and the
// form-state string. ASCII Unit Separator (0x1F) — a control char that can't
// appear in real option values, so joining/splitting the `values` array
// round-trips losslessly even when a value itself contains a comma. Multi
// consumers should read `el.values` / `el.dataset.values` (JSON) rather than
// parsing `value`.
const VALUE_SEP = '\x1f';

interface MaterialOptionLike extends HTMLElement {
  value: string;
  label?: string;
  disabled: boolean;
  selected: boolean;
  multi?: boolean;
  full?: boolean;
}

interface MaterialMenuLike extends HTMLElement {
  show(anchorEl?: Element): Promise<void> | void;
  hide(): Promise<void> | void;
  open: boolean;
}

// MD3 select: a box like that of a text field, which opens a popover-anchored
// `material-menu`. It shows the label of the selected option, or with
// `multiple` a chip for each selection, on as many lines as they need; the
// menu items then have a checkbox glyph and the menu stays open on toggle.
// Form-associated via `attachInternals()`: posts the canonical option `value`,
// with `multiple` a FormData with one entry per selection (compatible with
// Django's `request.POST.getlist()`).

@Component({
  tag: 'material-select',
  styleUrl: 'material-select.css',
  shadow: true,
  formAssociated: true,
})
export class MaterialSelect {
  @Element() el!: HTMLElement;
  @AttachInternals() internals!: ElementInternals;

  @Prop() variant: MaterialSelectVariant = 'outlined';
  @Prop({ reflect: true }) name?: string;
  @Prop() label?: string;
  @Prop({ attribute: 'aria-label' }) ariaLabel?: string;
  @Prop({ mutable: true, reflect: true }) value = '';
  @Prop() placeholder?: string;
  @Prop({ mutable: true, reflect: true }) disabled = false;
  @Prop({ reflect: true }) required = false;
  @Prop({ reflect: true, attribute: 'readonly' }) readOnly = false;
  @Prop() helpText?: string;
  @Prop() errorText?: string;
  @Prop({ reflect: true }) error = false;
  @Prop() leadingIcon?: string;
  @Prop() clearable = false;
  @Prop() clearLabel = '';
  // Multi-select. Shows chips, keeps the menu open on option toggle, posts
  // FormData multi-entries (Django getlist parity).
  @Prop({ reflect: true }) multiple = false;
  // Source of truth in multi mode. Mirrored to `value` (CSV) and
  // `data-values` (JSON) on every change. NOT reflected as an attribute —
  // arrays don't reflect cleanly; consumers read `el.values` or `el.dataset.values`.
  @Prop({ mutable: true }) values: string[] = [];

  /** With `multiple`: how many can be selected. What is already selected stays. */
  @Prop({ attribute: 'max-items' }) maxItems?: number;
  /** With `multiple`: how many chips to show. "+N" opens the rest. */
  @Prop({ attribute: 'max-chips' }) maxChips?: number;

  @State() displayLabel = '';
  @State() open = false;
  @State() private expanded = false;
  /** The value that has changed without the menu. */
  @State() private announced = '';
  // Inline-validation state — see material-textfield for the rationale.
  @State() private nativeError = false;
  @State() private nativeErrorText = '';
  @State() private customValidityMessage = '';
  @State() private refreshErrorAlert = false;

  @Event() valueChange!: EventEmitter<{ value: string; values: string[] }>;
  @Event() openChange!: EventEmitter<{ open: boolean }>;

  private defaultValue = '';
  private defaultValues: string[] = [];
  private seeded = false;
  private menuEl?: MaterialMenuLike;
  private control?: HTMLElement;
  // Which option to focus once the menu finishes opening. Set by Home/End/
  // ArrowDown/ArrowUp on the closed trigger; cleared back to "focus the
  // selection" otherwise. 'selected-or-last' (ArrowUp) falls back to the last
  // option when nothing is selected yet.
  private pendingOpenFocus: 'first' | 'last' | 'selected-or-last' | null = null;

  // Closed-select typeahead: commits inline (single) or opens + focuses the
  // match (multi), rebased around the currently-selected option.
  private readonly closedTypeahead: TypeaheadHandle = createTypeahead<MaterialOptionLike>({
    getItems: () => this.getOptions(),
    getText: o => this.optionLabel(o),
    isActive: o => !this.multiple && o.value === this.value,
    onMatch: o => {
      if (this.multiple) {
        this.openMenu();
        requestAnimationFrame(() => {
          o.focus();
          o.scrollIntoView({ block: 'nearest' });
        });
      } else {
        this.commit(o.value, false);
        this.announced = this.optionLabel(o);
      }
    },
  });

  // Open-menu typeahead: focuses the match without committing/closing.
  private readonly openTypeahead: TypeaheadHandle = createTypeahead<MaterialOptionLike>({
    getItems: () => this.getOptions(),
    getText: o => this.optionLabel(o),
    isActive: o => o.matches(':focus-within'),
    onMatch: o => {
      o.focus();
      o.scrollIntoView({ block: 'nearest' });
    },
  });

  componentWillLoad() {
    passFocus(this.el);
    // Seed initial state from declarative selected options when no explicit
    // value/values were supplied. This matches native <select> SSR behavior.
    const marked = this.selectedOptionValues();
    this.seeded = true;
    if (this.multiple) {
      if (!this.values?.length && this.value) {
        this.values = this.value.split(VALUE_SEP).filter(Boolean);
      } else if (!this.values?.length && marked.length) {
        this.values = marked;
      }
      this.value = this.values.join(VALUE_SEP);
      this.defaultValues = [...(this.values ?? [])];
    } else if (!this.value && marked.length) {
      this.value = marked[0];
    }
    this.defaultValue = this.value;
    this.applySelection();
  }

  connectedCallback() {
    defineValiditySurface(this.el, this.internals);
    this.refreshDisplay();
    this.applySelection();
    this.syncFormValue();
    this.mirrorValuesAttr();
  }

  componentDidLoad() {
    this.refreshDisplay();
    this.applySelection();
    // External <label for="…"> / internals.labels click activation: focus
    // the control without opening the menu.
    activateOnLabelClick(this.el, () => {
      this.control?.focus();
    });
  }

  disconnectedCallback() {
    // Typeahead reset timers would otherwise fire on a detached component.
    this.closedTypeahead.destroy();
    this.openTypeahead.destroy();
  }

  @Watch('value')
  onValueChange() {
    if (this.multiple) {
      const parsed = this.value ? this.value.split(VALUE_SEP).filter(Boolean) : [];
      if (parsed.join(VALUE_SEP) !== this.values.join(VALUE_SEP)) {
        this.values = parsed;
        return; // values watcher will run the rest
      }
    }
    this.refreshDisplay();
    this.applySelection();
    this.syncFormValue();
  }

  @Watch('values')
  onValuesChange() {
    if (!this.multiple) return;
    const joined = this.values.join(VALUE_SEP);
    if (this.value !== joined) this.value = joined;
    this.refreshDisplay();
    this.applySelection();
    this.syncFormValue();
    this.mirrorValuesAttr();
  }

  @Watch('maxItems')
  @Watch('multiple')
  onMultipleChange() {
    this.applySelection();
    this.syncFormValue();
  }

  @Watch('disabled')
  @Watch('error')
  @Watch('required')
  @Watch('customValidityMessage')
  onAttrChange() {
    this.syncFormValue();
  }

  formDisabledCallback(d: boolean) {
    this.disabled = d;
  }

  formResetCallback() {
    if (this.multiple) {
      this.values = [...this.defaultValues];
    } else {
      this.value = this.defaultValue;
    }
    // A native reported-invalid state doesn't survive a form reset either
    // (see material-textfield's formResetCallback).
    this.nativeError = false;
    this.nativeErrorText = '';
  }

  formStateRestoreCallback(state: string | null) {
    if (state == null) return;
    if (this.multiple) {
      this.values = state ? state.split(VALUE_SEP).filter(Boolean) : [];
    } else {
      this.value = state;
    }
  }

  private mirrorValuesAttr() {
    if (this.multiple) {
      this.el.setAttribute('data-values', JSON.stringify(this.values));
    } else if (this.el.hasAttribute('data-values')) {
      this.el.removeAttribute('data-values');
    }
  }

  // customValidityMessage (setCustomValidity()) wins over everything else,
  // same as a native input; `nativeError` clears here once the control is
  // valid again (item 3 — this is select's existing validity mirror step).
  private syncFormValue() {
    if (this.disabled) {
      this.internals.setFormValue(null);
      this.internals.setValidity({});
      this.nativeError = false;
      return;
    }
    if (this.multiple) {
      const fd = new FormData();
      if (this.name) for (const v of this.values) fd.append(this.name, v);
      this.internals.setFormValue(fd, this.values.join(VALUE_SEP));
      if (this.customValidityMessage) {
        this.internals.setValidity(
          { customError: true },
          this.customValidityMessage,
          this.control ?? this.el,
        );
        return;
      }
      const missing = this.required && this.values.length === 0;
      if (missing) {
        this.internals.setValidity(
          { valueMissing: true },
          gettext('Please select at least one option'),
          this.control ?? this.el,
        );
      } else {
        this.internals.setValidity({});
        this.nativeError = false;
      }
      return;
    }
    this.internals.setFormValue(this.value);
    if (this.customValidityMessage) {
      this.internals.setValidity(
        { customError: true },
        this.customValidityMessage,
        this.control ?? this.el,
      );
      return;
    }
    if (this.required && !this.value) {
      this.internals.setValidity(
        { valueMissing: true },
        gettext('Please select an option'),
        this.control ?? this.el,
      );
    } else {
      this.internals.setValidity({});
      this.nativeError = false;
    }
  }

  // Guards checkValidity()'s internals.checkValidity() probe from painting
  // the inline error UI (item 2).
  private suppressInvalid = false;

  /** Constraint validation, like a native select. */
  @Method()
  async checkValidity(): Promise<boolean> {
    this.suppressInvalid = true;
    const valid = this.internals.checkValidity();
    this.suppressInvalid = false;
    return valid;
  }

  /** Constraint validation. An invalid result renders the MD3 inline error
   *  instead of the native bubble — see the `invalid` listener below. */
  @Method()
  async reportValidity(): Promise<boolean> {
    return this.internals.reportValidity();
  }

  /** Sets a custom validity message, like a native select's
   *  `setCustomValidity()`. See material-textfield for the contract. */
  @Method()
  async setCustomValidity(message: string): Promise<void> {
    this.customValidityMessage = message ?? '';
    // Fold into internals synchronously — the @Watch-driven sync would
    // otherwise only catch up a render cycle later, after this method's own
    // Promise has resolved, so a caller's immediately-following
    // reportValidity() would still see the previous validity.
    this.syncFormValue();
  }

  @Listen('invalid')
  handleInvalid(e: Event) {
    const report = handleInvalidEvent(e, this.el, this.internals, this.suppressInvalid);
    if (!report) return;
    const prevText = this.errorText || this.nativeErrorText;
    this.nativeError = true;
    this.nativeErrorText = report.message;
    if (prevText && prevText === (this.errorText || this.nativeErrorText)) {
      this.refreshErrorAlert = true;
      requestAnimationFrame(() => { this.refreshErrorAlert = false; });
    }
    if (report.shouldFocus) this.control?.focus();
  }

  private getOptions(includeDisabled = false): MaterialOptionLike[] {
    const sel = includeDisabled ? 'material-option' : 'material-option:not([disabled])';
    return Array.from(this.el.querySelectorAll<HTMLElement>(sel)) as MaterialOptionLike[];
  }

  private selectedOptionValues(): string[] {
    return this.getOptions(true)
      .filter(o => o.selected || o.hasAttribute('selected'))
      .map(o => o.value ?? o.getAttribute('value') ?? '');
  }

  private optionLabel(o: MaterialOptionLike): string {
    return (o.label ?? o.textContent ?? '').trim();
  }

  private findOption(v: string): MaterialOptionLike | undefined {
    return this.getOptions(true).find(o => o.value === v);
  }

  private refreshDisplay() {
    const opts = this.getOptions(true);
    if (this.multiple) return;
    const match = opts.find(o => o.value === this.value);
    this.displayLabel = match ? this.optionLabel(match) : '';
  }

  private isFull(): boolean {
    return this.multiple && this.maxItems != null && this.values.length >= this.maxItems;
  }

  private applySelection() {
    const full = this.isFull();
    const set = new Set(
      this.multiple
        ? this.values
        : (this.value ? [this.value] : []),
    );
    for (const o of this.getOptions(true)) {
      // The first connectedCallback gets here before componentWillLoad has read
      // the `selected` marks. In the custom-elements build (the CDN bundle) the
      // options render in between and would drop the attribute for good.
      if (this.seeded) o.selected = set.has(o.value);
      o.multi = this.multiple;
      o.full = full;
    }
  }

  private commit(value: string, closeMenu = true) {
    if (this.disabled || this.readOnly) return;
    this.value = value;
    this.valueChange.emit({ value, values: value ? [value] : [] });
    dispatchNativeEvents(this.el, { input: true, change: true });
    if (closeMenu && this.open) this.menuEl?.hide();
  }

  private toggleValue(v: string) {
    if (this.disabled || this.readOnly) return;
    const set = new Set(this.values);
    if (!set.has(v) && this.isFull()) {
      this.applySelection(); // a mark that a script has set goes again
      return;
    }
    set.has(v) ? set.delete(v) : set.add(v);
    this.values = [...set];
    this.valueChange.emit({ value: this.value, values: this.values });
    dispatchNativeEvents(this.el, { input: true, change: true });
    // menu intentionally stays open
  }

  private removeValue = (v: string) => (e?: Event) => {
    e?.stopPropagation();
    if (this.disabled || this.readOnly) return;
    if (!this.values.includes(v)) return;
    this.values = this.values.filter(x => x !== v);
    this.valueChange.emit({ value: this.value, values: this.values });
    dispatchNativeEvents(this.el, { input: true, change: true });
  };

  private clear = (e?: Event) => {
    e?.stopPropagation();
    if (this.multiple) {
      if (!this.values.length) return;
      this.values = [];
      this.valueChange.emit({ value: this.value, values: this.values });
      dispatchNativeEvents(this.el, { input: true, change: true });
    } else {
      this.commit('', false);
    }
    this.control?.focus();
  };

  private openMenu = () => {
    if (this.disabled || this.readOnly) return;
    if (!this.menuEl) return;
    // The box alone, without the supporting text below it.
    const anchor = this.control?.closest<HTMLElement>('.field');
    if (!anchor) return;
    // Before it opens: the menu takes its place by the width it has then.
    this.menuEl.style.minWidth = `${Math.round(anchor.getBoundingClientRect().width)}px`;
    this.menuEl.style.maxWidth = 'none';
    this.menuEl.show(anchor);
  };

  private handleFieldClick = (e: MouseEvent) => {
    // The clear button has a handler of its own.
    if ((e.target as Element).closest('material-icon-button')) return;
    e.stopPropagation();
    if (this.open) this.menuEl?.hide();
    else this.openMenu();
  };

  private handleOptionSelect = (e: Event) => {
    if (this.multiple) return; // ignored — multi mode uses materialOptionToggle
    const ce = e as CustomEvent<{ value: string }>;
    e.stopPropagation();
    this.commit(ce.detail?.value ?? '');
  };

  private handleOptionToggle = (e: Event) => {
    if (!this.multiple) return;
    const ce = e as CustomEvent<{ value: string; selected: boolean }>;
    e.stopPropagation();
    if (ce.detail?.value) this.toggleValue(ce.detail.value);
  };

  // Request-selection channel: an option's `selected` prop was set
  // programmatically from outside (reference selectOptionController.ts:
  // 105-127). No-op when value/values already agree — the same guard the
  // reference uses, and what keeps this from looping back against
  // applySelection() (which always updates `value`/`values` before it
  // writes the options, so by the time an option's own resulting
  // request-(de)selection round-trips back here, the check below is
  // already satisfied).
  private handleOptionRequestSelection = (e: Event) => {
    const ce = e as CustomEvent<{ value: string }>;
    e.stopPropagation();
    const v = ce.detail?.value;
    if (!v) return;
    if (this.multiple) {
      if (!this.values.includes(v)) this.toggleValue(v);
    } else if (this.value !== v) {
      this.commit(v);
    }
  };

  private handleOptionRequestDeselection = (e: Event) => {
    const ce = e as CustomEvent<{ value: string }>;
    e.stopPropagation();
    const v = ce.detail?.value;
    if (!v) return;
    if (this.multiple) {
      if (this.values.includes(v)) this.toggleValue(v);
    } else if (this.value === v) {
      this.commit('', false);
    }
  };

  private handleMenuOpen = () => {
    this.open = true;
    this.openChange.emit({ open: true });
    this.announced = '';
    requestAnimationFrame(() => {
      const opts = this.getOptions();
      // Single mode: focus selected to skip past it (or first/last, if the
      // menu was opened via Home/End). Multi mode: leave focus on the control
      // so removing chips / continued typing stays natural.
      if (!this.multiple) {
        let target: MaterialOptionLike | undefined;
        if (this.pendingOpenFocus === 'first') target = opts[0];
        else if (this.pendingOpenFocus === 'last') target = opts[opts.length - 1];
        else {
          target = opts.find(o => o.value === this.value);
          if (!target && this.pendingOpenFocus === 'selected-or-last') target = opts[opts.length - 1];
        }
        if (target) {
          target.focus();
          target.scrollIntoView({ block: 'nearest' });
        }
      }
      this.pendingOpenFocus = null;
    });
  };

  private handleMenuClose = () => {
    this.open = false;
    this.openChange.emit({ open: false });
    this.control?.focus();
  };

  private menuKeyHandler = (e: KeyboardEvent) => {
    if (!this.open) return;
    const opts = this.getOptions();
    if (!opts.length) return;
    const active = (e.composedPath().find(
      n => n instanceof HTMLElement && (n as HTMLElement).tagName === 'MATERIAL-OPTION',
    ) as HTMLElement | undefined);
    const idx = active ? opts.indexOf(active as MaterialOptionLike) : -1;
    const focusAt = (i: number) => {
      const n = (i + opts.length) % opts.length;
      opts[n].focus();
      opts[n].scrollIntoView({ block: 'nearest' });
    };

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        e.stopPropagation();
        focusAt(idx + 1);
        return;
      case 'ArrowUp':
        e.preventDefault();
        e.stopPropagation();
        focusAt(idx - 1);
        return;
      case 'Home':
        e.preventDefault();
        e.stopPropagation();
        focusAt(0);
        return;
      case 'End':
        e.preventDefault();
        e.stopPropagation();
        focusAt(opts.length - 1);
        return;
    }
    // Type-ahead within the open menu runs from the capture-phase listener
    // below (needs to run before the focused option's own keydown handler).
  };

  private triggerKeyHandler = (e: KeyboardEvent) => {
    if (this.disabled || this.readOnly) return;
    if (this.open) return;

    const isOpenKey =
      e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' ||
      e.key === ' ' || e.key === 'Home' || e.key === 'End';

    // While a closed-select typeahead buffer is live, none of these keys
    // open the menu — Space in particular may just be a search-string
    // character (e.g. "New York"), not a request to open.
    if (!this.closedTypeahead.isTypingAhead && isOpenKey) {
      e.preventDefault();
      this.pendingOpenFocus =
        e.key === 'Home' ? 'first' :
        e.key === 'End' ? 'last' :
        e.key === 'ArrowDown' ? 'first' :
        e.key === 'ArrowUp' ? 'selected-or-last' :
        null;
      this.openMenu();
      return;
    }

    // Multi: backspace removes last chip when the control is focused.
    if (this.multiple && e.key === 'Backspace' && this.values.length) {
      e.preventDefault();
      // The last one is out of sight: show it first.
      if (!this.expanded && hiddenChips(this.values, this.maxChips)) this.expanded = true;
      else this.removeValue(this.values[this.values.length - 1])();
      return;
    }

    // Closed-select type-ahead: printable keys only (this also catches a
    // mid-buffer Space that isOpenKey above intentionally let fall through).
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      this.closedTypeahead.onKeydown(e);
      e.preventDefault();
    }
  };

  // Capture-phase, open-menu only: runs before the event reaches the
  // focused option's own keydown handler, so a mid-buffer Space (consumed
  // by the typeahead below) can be stopped before it activates/closes the
  // option — bubble phase would be too late for that.
  @Listen('keydown', { capture: true })
  handleOpenTypeaheadCapture(e: KeyboardEvent) {
    if (this.disabled || this.readOnly || !this.open) return;
    this.openTypeahead.onKeydown(e);
    if (e.defaultPrevented) e.stopPropagation();
  }

  private handleHostKeyDown = (e: KeyboardEvent) => {
    if (isHelpLinkEvent(e)) return;
    // The buttons in the field: of a chip, and "+N".
    const button = (e.composedPath()[0] as Element).closest?.('.chip-remove, .chip-more');
    if (button && (e.key === 'Enter' || e.key === ' ')) return;
    if (this.open) this.menuKeyHandler(e);
    else this.triggerKeyHandler(e);
  };

  private handleSlotChange = () => {
    this.refreshDisplay();
    this.applySelection();
  };

  private setMenuRef = (el?: HTMLElement) => {
    this.menuEl = el as MaterialMenuLike | undefined;
  };

  private setControlRef = (el?: HTMLElement) => {
    this.control = el;
  };

  private renderField() {
    // See material-textfield's render() for the error/errorText fold-in and
    // empty-errorText-falls-back-to-helpText rationale.
    const error = this.error || this.nativeError;
    const errorText = this.errorText || this.nativeErrorText;
    const limit = this.isFull() ? limitText(this.maxItems!) : '';
    const subText = (error && errorText) ? errorText : [this.helpText, limit].filter(Boolean).join(' · ');
    const tone: FieldTone = this.disabled ? 'disabled' : error ? 'error' : 'idle';
    const locked = this.disabled || this.readOnly;
    const filled = !!(this.multiple ? this.values.length : this.displayLabel);

    return [
      <Field
        variant={this.variant}
        tone={tone}
        label={this.label}
        required={this.required}
        floated={filled || !!this.placeholder}
        leading={this.leadingIcon && (
          <span class="icon" aria-hidden="true">{this.leadingIcon}</span>
        )}
        trailing={[
          this.clearable && this.value && !locked && (
            <material-icon-button
              size="s"
              variant="standard"
              icon="close"
              aria-label={this.clearLabel || gettext('Clear selection')}
              onClick={this.clear}
              onMouseDown={keepFocus}
            />
          ),
          <span class={this.open ? 'icon chevron open' : 'icon chevron'} aria-hidden="true">arrow_drop_down</span>,
        ]}
        onClick={this.handleFieldClick}
      >
        <div
          ref={this.setControlRef}
          id="input"
          class={this.multiple ? 'chips' : 'input'}
          role="combobox"
          aria-label={controlName(this)}
          aria-labelledby={this.label && !this.ariaLabel ? 'label' : null}
          tabindex={this.disabled ? -1 : 0}
          aria-haspopup="listbox"
          aria-expanded={this.open ? 'true' : 'false'}
          // aria-multiselectable belongs on the listbox popup, not the combobox.
          aria-controls="listbox"
          aria-disabled={this.disabled ? 'true' : null}
          aria-readonly={this.readOnly ? 'true' : null}
          aria-required={this.required ? 'true' : null}
          aria-invalid={error ? 'true' : null}
          aria-describedby={subText ? 'description' : null}
          onFocus={markTabbed}
        >
          {!this.multiple ? this.displayLabel : (
            <FieldChips
              values={this.values}
              labelFor={(v) => {
                const o = this.findOption(v);
                return o ? this.optionLabel(o) : v;
              }}
              disabled={locked}
              max={this.maxChips}
              expanded={this.expanded}
              onExpand={(expanded) => (this.expanded = expanded)}
              onRemove={(v, e) => this.removeValue(v)(e)}
            />
          )}
          {!filled && this.placeholder && <span class="placeholder">{this.placeholder}</span>}
        </div>
      </Field>,
      <Supporting tone={tone} text={subText} alert={error && !this.refreshErrorAlert} />,
    ];
  }

  render() {
    return (
      <Host
        onKeyDown={this.handleHostKeyDown}
        onMaterialOptionSelect={this.handleOptionSelect}
        onMaterialOptionToggle={this.handleOptionToggle}
        onMaterialOptionRequestSelection={this.handleOptionRequestSelection}
        onMaterialOptionRequestDeselection={this.handleOptionRequestDeselection}
      >
        <Live text={this.open && this.isFull() ? limitText(this.maxItems!) : this.announced} />
        {this.renderField()}

        <material-menu
          ref={this.setMenuRef}
          id="listbox"
          menu-role="listbox"
          aria-label={controlName(this) ?? this.label}
          aria-multiselectable={this.multiple ? 'true' : null}
          onMaterialMenuOpen={this.handleMenuOpen}
          onMaterialMenuClose={this.handleMenuClose}
        >
          <slot onSlotchange={this.handleSlotChange} />
        </material-menu>
      </Host>
    );
  }
}
