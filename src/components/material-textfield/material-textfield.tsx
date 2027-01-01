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
  Listen,
  Method,
  Prop,
  State,
  Watch,
  AttachInternals,
  h,
} from '@stencil/core';
import { Field, FieldTone, Supporting, countOf, markTabbed, nativeHints } from '../../utils/field';
import { activateOnLabelClick, controlName, dispatchNativeEvents } from '../../utils/form-events';
import { handleImplicitSubmission } from '../../utils/form-submitter';
import { gettext } from '../../utils/i18n';
import { hasSlotted } from '../../utils/light-dom';
import { handleInvalidEvent, defineValiditySurface } from '../../utils/native-validation';

export type MaterialTextfieldVariant = 'filled' | 'outlined';
export type MaterialTextfieldType =
  | 'text' | 'email' | 'password' | 'search' | 'tel' | 'url' | 'number';

@Component({
  tag: 'material-textfield',
  styleUrl: 'material-textfield.css',
  // delegatesFocus so host.focus() (and a wrapping :focus-within — labels,
  // supporting-text tone, etc.) lands on the inner <input> rather than being
  // a no-op on the non-focusable host. Coexists fine with the existing
  // :focus-within-driven label float. A slotted leading/trailing
  // icon-button stays independently focusable/clickable — delegatesFocus
  // only affects where a *programmatic* host.focus() goes, not tab/click
  // targeting.
  shadow: { delegatesFocus: true },
  formAssociated: true,
})
export class MaterialTextfield {
  @Element() el!: HTMLElement;
  @AttachInternals() internals!: ElementInternals;

  @Prop() variant: MaterialTextfieldVariant = 'outlined';
  @Prop() type: MaterialTextfieldType = 'text';
  @Prop() label?: string;
  @Prop({ reflect: true }) name?: string;
  @Prop({ mutable: true }) value = '';
  @Prop() placeholder?: string;
  @Prop({ mutable: true, reflect: true }) disabled = false;
  @Prop({ reflect: true }) required = false;
  @Prop({ reflect: true, attribute: 'readonly' }) readOnly = false;
  @Prop() helpText?: string;
  @Prop() errorText?: string;
  @Prop({ reflect: true }) error = false;
  @Prop() leadingIcon?: string;
  @Prop() trailingIcon?: string;
  // Built-in show/hide toggle for type=password. When set, an interactive
  // trailing icon-button is rendered and the input type flips between
  // 'password' and 'text' based on local state.
  @Prop() passwordToggle = false;
  /** A button that empties the field, while there is something in it. */
  @Prop() clearable = false;
  // Visually grays + strikes-through the input value (e.g. for a deferred
  // "clear" state in composed components like material-file-field). The
  // input stays focusable and accessible.
  @Prop() dimmed = false;

  @State() private passwordVisible = false;
  // Inline-validation state — see the `invalid`-listener rationale on
  // `handleInvalid` below. `customValidityMessage` mirrors the native
  // `setCustomValidity()` contract: non-empty always wins over constraint
  // checks and makes the control invalid until cleared with `''`.
  @State() private nativeError = false;
  @State() private nativeErrorText = '';
  @State() private customValidityMessage = '';
  // Re-render the supporting text's `role="alert"` off, then on again next
  // frame, so an unchanged error message still gets re-announced (reference
  // field.ts:170-176).
  @State() private refreshErrorAlert = false;
  /** There is text that `value` doesn't have: a number that does not parse. */
  @State() private unread = false;
  @Prop() leadingText?: string;
  @Prop() trailingText?: string;
  @Prop() maxLength?: number;
  /** Checked as on a native input, like the next four. */
  @Prop() pattern?: string;
  @Prop() min?: string;
  @Prop() max?: string;
  @Prop() step?: string;
  /** Several addresses with commas between them, for `type="email"`. */
  @Prop() multiple = false;
  @Prop({ attribute: 'aria-label' }) ariaLabel?: string;

  @Event() valueChange!: EventEmitter<{ value: string }>;
  @Event() valueInput!: EventEmitter<{ value: string }>;

  // Captured before first render so the form-default survives reflected-prop
  // writes (hasAttribute('value') no longer reports the original at reset).
  private defaultValue = '';
  private inputEl?: HTMLInputElement;

  componentWillLoad() {
    this.defaultValue = this.value;
  }

  connectedCallback() {
    defineValiditySurface(this.el, this.internals);
    this.syncFormValue();
  }

  @Watch('value')
  @Watch('disabled')
  syncFormValue() {
    this.internals.setFormValue(this.disabled ? null : (this.value ?? ''));
    const next = this.value ?? '';
    if (this.inputEl && this.inputEl.value !== next) {
      this.inputEl.value = next;
    }
    this.unread = false;
    // Mirror validity now, not on the render this write schedules: renders are
    // async, so `field.value = ''; form.checkValidity()` — or a submit in the
    // same tick — would otherwise ask the form about a value that has already
    // been replaced. Same reasoning as setCustomValidity() below, and cheap:
    // syncValidity() is idempotent and no-ops before the first render.
    this.syncValidity();
  }

  // Mirror the inner input's constraint validation onto the host's
  // ElementInternals so form.checkValidity(), submit gating and the stepper
  // see required/type/pattern violations. Runs after every render — the
  // inner input is always the source of truth. Also where `nativeError`
  // clears once the control becomes valid again (item 3 — there's no
  // dedicated "form said we're valid now" hook without patching the form,
  // so this per-render mirror is the sync point instead). Also called
  // directly from setCustomValidity() so the standard native pattern —
  // `setCustomValidity(msg); reportValidity()` — sees the new message
  // synchronously, without waiting for a render to come back around.
  componentDidRender() {
    this.syncValidity();
  }

  private syncValidity() {
    const input = this.inputEl;
    if (!input?.validity) return; // there is none on the server
    if (this.disabled) {
      this.internals.setValidity({});
      this.nativeError = false;
      return;
    }
    if (this.customValidityMessage) {
      this.internals.setValidity({ customError: true }, this.customValidityMessage, input);
      return;
    }
    if (input.validity.valid) {
      this.internals.setValidity({});
      this.nativeError = false;
      return;
    }
    const v = input.validity;
    this.internals.setValidity(
      {
        valueMissing: v.valueMissing,
        typeMismatch: v.typeMismatch,
        patternMismatch: v.patternMismatch,
        tooLong: v.tooLong,
        tooShort: v.tooShort,
        rangeUnderflow: v.rangeUnderflow,
        rangeOverflow: v.rangeOverflow,
        stepMismatch: v.stepMismatch,
        badInput: v.badInput,
      },
      input.validationMessage,
      input,
    );
  }

  // Guards checkValidity()'s internals.checkValidity() probe from painting
  // the inline error UI — only a real report (reportValidity() / form
  // submit) should do that (item 2; reference on-report-validity.ts:152-157).
  private suppressInvalid = false;

  /** Constraint validation, like a native input. */
  @Method()
  async checkValidity(): Promise<boolean> {
    this.suppressInvalid = true;
    const valid = this.internals.checkValidity();
    this.suppressInvalid = false;
    return valid;
  }

  /** Constraint validation. Unlike a native input, an invalid result renders
   *  the MD3 inline error (error + errorText) instead of the native bubble —
   *  see the `invalid` listener below. */
  @Method()
  async reportValidity(): Promise<boolean> {
    return this.internals.reportValidity();
  }

  /** Sets a custom validity message, like a native input's
   *  `setCustomValidity()`. Non-empty always wins over constraint checks and
   *  keeps the control invalid — until cleared by calling this again with
   *  `''`. Only takes effect in the UI on the next report (reportValidity()
   *  or a form submit attempt), matching native behavior. */
  @Method()
  async setCustomValidity(message: string): Promise<void> {
    this.customValidityMessage = message ?? '';
    // Fold into internals synchronously — @State → render → componentDidRender
    // would otherwise only catch up a microtask later, after this method's
    // own Promise has already resolved, so a caller's immediately-following
    // reportValidity() would still see the previous validity.
    this.syncValidity();
  }

  /** Focuses the inner input without colliding with HTMLElement#focus(). */
  @Method()
  async focusInput(): Promise<void> {
    this.inputEl?.focus();
  }

  /** Selects all the text in the input, like a native input's `select()`. */
  @Method()
  async select(): Promise<void> {
    this.inputEl?.select();
  }

  /** Sets the start/end/direction of the input's text selection, like a
   *  native input's `setSelectionRange()`. No-op before first render. */
  @Method()
  async setSelectionRange(
    start: number | null,
    end: number | null,
    direction?: 'forward' | 'backward' | 'none',
  ): Promise<void> {
    this.inputEl?.setSelectionRange(start, end, direction);
  }

  /** Replaces a range of text with a new string, like a native input's
   *  `setRangeText()`. Mirrors the value back onto `value` afterward since
   *  it edits the input directly. No-op before first render. */
  @Method()
  async setRangeText(
    replacement: string,
    start?: number,
    end?: number,
    selectMode?: 'select' | 'start' | 'end' | 'preserve',
  ): Promise<void> {
    const input = this.inputEl;
    if (!input) return;
    if (start === undefined) {
      input.setRangeText(replacement);
    } else {
      input.setRangeText(replacement, start, end ?? start, selectMode);
    }
    this.value = input.value;
  }

  /** Reads the current selection. A native input exposes selectionStart /
   *  selectionEnd / selectionDirection as sync property getter/setters —
   *  Stencil's @Method surface can't be a sync getter, so this is a
   *  deliberate deviation from the native/reference (text-field.ts:274-299)
   *  shape: one async getter returning all three instead of three synchronous
   *  properties. Setting is still per-field via setSelectionRange() above
   *  (direction) and setSelectionRange()/setRangeText() (start/end); there's
   *  no standalone setter for a single field. Returns nulls before first
   *  render. */
  @Method()
  async getSelectionRange(): Promise<{
    start: number | null;
    end: number | null;
    direction: 'forward' | 'backward' | 'none' | null;
  }> {
    const input = this.inputEl;
    return {
      start: input?.selectionStart ?? null,
      end: input?.selectionEnd ?? null,
      direction: (input?.selectionDirection as 'forward' | 'backward' | 'none' | null) ?? null,
    };
  }

  // ElementInternals dispatches `invalid` on the host (not the inner input,
  // which isn't itself a listed form control). Suppress the native popup and
  // paint our own inline error/errorText instead (item 1; reference
  // on-report-validity.ts + text-field.ts:799-810). The full "first invalid
  // control in the form" focus behavior requires patching
  // form.reportValidity()/requestSubmit() (reference :225-373) — out of
  // scope here; `shouldFocusInvalid` is a same-pass approximation instead
  // (see utils/native-validation.ts).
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
    if (report.shouldFocus) this.inputEl?.focus();
  }

  formDisabledCallback(disabled: boolean) {
    this.disabled = disabled;
  }

  formResetCallback() {
    this.value = this.defaultValue;
    if (this.inputEl) this.inputEl.value = this.defaultValue;
    this.unread = false;
    // A native input's reported-invalid state doesn't survive a form reset
    // either (reference text-field.ts's reset()) — setCustomValidity()
    // deliberately isn't cleared here, matching native setCustomValidity().
    this.nativeError = false;
    this.nativeErrorText = '';
  }

  formStateRestoreCallback(state: string | null) {
    this.value = state ?? '';
  }

  private handleInput = (e: Event) => {
    const target = e.target as HTMLInputElement;
    this.value = target.value;
    this.unread = !!target.validity?.badInput;
    this.valueInput.emit({ value: this.value });
  };

  // Enter submits the form, like it does from a real <input> — see
  // handleImplicitSubmission for why the inner input can't do this by itself
  // and why the submit is deferred rather than immediate.
  private handleKeyDown = (e: KeyboardEvent) => {
    handleImplicitSubmission(e, this.internals.form);
  };

  private handleChange = () => {
    this.valueChange.emit({ value: this.value });
    // The inner input's own 'input' event is already composed and escapes
    // the shadow root unmodified — don't double-fire it. Its 'change' is
    // bubbles-only (not composed), so it dies at the shadow boundary; re-fire
    // it from the host.
    dispatchNativeEvents(this.el, { change: true });
  };

  private clear = (e: Event) => {
    e.stopPropagation(); // no click for a field around this one
    const input = this.inputEl!;
    input.value = '';
    this.value = '';
    this.unread = false;
    // The button goes away.
    input.focus();
    this.valueInput.emit({ value: '' });
    // As if the user had deleted the text, so a form around hears of it.
    dispatchNativeEvents(this.el, { input: true });
    this.handleChange();
  };

  private togglePassword = (e: CustomEvent<{ selected: boolean }>) => {
    this.passwordVisible = e.detail.selected;
  };

  componentDidLoad() {
    // External <label for="…"> / internals.labels click activation: the
    // inner <label htmlFor="input"> only wires clicks within the shadow
    // tree — an outside label needs this to reach the inner input.
    activateOnLabelClick(this.el, () => {
      this.inputEl?.focus();
    });
  }

  render() {
    // `error`/`errorText` fold in native-invalid state so reportValidity()
    // and setCustomValidity() paint through the same mechanism a caller-set
    // `error` prop does (item 1). An empty errorText falls back to helpText
    // rather than showing nothing (reference field.ts:63-65).
    const error = this.error || this.nativeError;
    const errorText = this.errorText || this.nativeErrorText;
    const subText = (error && errorText) ? errorText : this.helpText;
    const tone: FieldTone = this.disabled ? 'disabled' : error ? 'error' : 'idle';

    const showPwdToggle = this.passwordToggle && this.type === 'password';
    const hasSlot = (name: string) => hasSlotted(this.el, name);
    const icon = (name?: string) => name && (
      <span class="icon" aria-hidden="true">{name}</span>
    );
    const affix = (text?: string) => text && (
      <span class="affix" aria-hidden="true">{text}</span>
    );

    const passwordToggle = () => (
      <material-icon-button
        size="s"
        variant="standard"
        toggle
        selected={this.passwordVisible}
        icon="visibility"
        selected-icon="visibility_off"
        disabled={this.disabled}
        aria-label={gettext('Show password')}
        onSelectedChange={this.togglePassword as any}
        // The toggle icon-button now dispatches its own native
        // input/change on selection — stop them here so a show/hide
        // click isn't mistaken for the textfield's own value changing.
        onInput={(e: Event) => e.stopPropagation()}
        onChange={(e: Event) => e.stopPropagation()}
      />
    );

    const end = showPwdToggle ? passwordToggle()
      : hasSlot('trailing') ? <slot name="trailing" />
        : icon(this.trailingIcon);
    const clear = this.clearable && !this.disabled && !this.readOnly && (this.value || this.unread) && (
      <material-icon-button
        key="clear"
        size="s"
        variant="standard"
        icon="close"
        aria-label={gettext('Clear')}
        onClick={this.clear}
        // The input keeps the focus, and with it the keyboard of a phone.
        onMouseDown={(e: MouseEvent) => e.preventDefault()}
      />
    );

    return [
      <Field
        variant={this.variant}
        tone={tone}
        label={this.label}
        required={this.required}
        floated={!!(this.value || this.placeholder || this.unread || /date|time|month|week/.test(this.type))}
        leading={hasSlot('leading') ? <slot name="leading" /> : icon(this.leadingIcon)}
        trailing={clear ? [clear, end] : end}
      >
        {affix(this.leadingText)}
        <input
          {...nativeHints(this.el)}
          ref={el => (this.inputEl = el)}
          id="input"
          class={this.dimmed ? 'input dimmed' : 'input'}
          type={showPwdToggle && this.passwordVisible ? 'text' : this.type}
          name={this.name}
          value={this.value}
          placeholder={this.placeholder}
          disabled={this.disabled}
          required={this.required}
          readonly={this.readOnly}
          maxLength={this.maxLength}
          pattern={this.pattern}
          min={this.min}
          max={this.max}
          step={this.step}
          multiple={this.multiple}
          aria-label={controlName(this)}
          // Said in any case: for Safari an empty required input is a wrong one.
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={subText ? 'description' : null}
          onFocus={markTabbed}
          onInput={this.handleInput}
          onChange={this.handleChange}
          onKeyDown={this.handleKeyDown}
        />
        {affix(this.trailingText)}
      </Field>,
      <Supporting
        tone={tone}
        text={subText}
        counter={countOf(this.value, this.maxLength)}
        alert={error && !this.refreshErrorAlert}
      />,
    ];
  }
}
