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
import { passFocus } from '../../utils/focus';
import { activateOnLabelClick, controlName, dispatchNativeEvents } from '../../utils/form-events';
import { hasSlotted } from '../../utils/light-dom';
import { handleInvalidEvent, defineValiditySurface } from '../../utils/native-validation';

export type MaterialTextareaVariant = 'filled' | 'outlined';

@Component({
  tag: 'material-textarea',
  styleUrl: 'material-textarea.css',
  shadow: true,
  formAssociated: true,
})
export class MaterialTextarea {
  @Element() el!: HTMLElement;
  @AttachInternals() internals!: ElementInternals;

  @Prop() variant: MaterialTextareaVariant = 'outlined';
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
  @Prop() trailingIcon?: string;
  @Prop() maxLength?: number;
  @Prop() rows = 3;
  @Prop() autoResize = false;
  @Prop() minRows?: number;
  @Prop() maxRows?: number;
  @Prop({ attribute: 'aria-label' }) ariaLabel?: string;

  // Inline-validation state — see material-textfield for the rationale
  // (same mechanism, mirrored here).
  @State() private nativeError = false;
  @State() private nativeErrorText = '';
  @State() private customValidityMessage = '';
  @State() private refreshErrorAlert = false;

  @Event() valueChange!: EventEmitter<{ value: string }>;
  @Event() valueInput!: EventEmitter<{ value: string }>;

  private defaultValue = '';
  private textareaEl?: HTMLTextAreaElement;
  private widthObserver?: ResizeObserver;

  componentWillLoad() {
    passFocus(this.el);
    this.defaultValue = this.value;
  }

  componentDidLoad() {
    this.applyAutoResize();
    this.observeWidth();
    // External <label for="…"> / internals.labels click activation: the
    // inner <label htmlFor="input"> only wires clicks within the shadow
    // tree — an outside label needs this to reach the inner textarea.
    activateOnLabelClick(this.el, () => {
      this.textareaEl?.focus();
    });
  }

  connectedCallback() {
    defineValiditySurface(this.el, this.internals);
    this.syncFormValue();
    if (this.textareaEl) this.observeWidth();
  }

  disconnectedCallback() {
    this.widthObserver?.disconnect();
  }

  @Watch('autoResize')
  observeWidth() {
    this.widthObserver?.disconnect();
    if (!this.autoResize || !this.textareaEl || typeof ResizeObserver === 'undefined') return;

    // Wrapping can change without an input event. Ignore our own height
    // changes and write the new height outside the observer callback.
    let width = 0;
    this.widthObserver = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width === width) return;
      width = entry.contentRect.width;
      requestAnimationFrame(() => {
        if (this.el.isConnected) this.applyAutoResize();
      });
    });
    this.widthObserver.observe(this.textareaEl);
  }

  @Watch('value')
  @Watch('disabled')
  syncFormValue() {
    this.internals.setFormValue(this.disabled ? null : (this.value ?? ''));
  }

  @Watch('value')
  syncTextareaValue() {
    // The `value` is seeded as a JSX child, which only sets the textarea's
    // initial content — later programmatic writes never reach the live DOM
    // node. Push them through here. The guard avoids clobbering the caret
    // during user typing (handleInput has already set value === DOM value).
    if (this.textareaEl && this.textareaEl.value !== (this.value ?? '')) {
      this.textareaEl.value = this.value ?? '';
      this.applyAutoResize();
    }
    // Mirror validity on the write rather than on the render it schedules, so
    // `field.value = ''; form.checkValidity()` doesn't answer for the previous
    // value. Brings this in line with material-checkbox/-select/-radio-group,
    // which already sync validity from their watchers.
    this.syncValidity();
  }

  // Mirror the inner textarea's constraint validation onto ElementInternals —
  // see material-textfield for rationale, including where `nativeError`
  // clears on the next valid sync, and why setCustomValidity() also calls
  // this directly instead of waiting for the next render.
  componentDidRender() {
    this.syncValidity();
  }

  private syncValidity() {
    const ta = this.textareaEl;
    if (!ta?.validity) return; // there is none on the server
    if (this.disabled) {
      this.internals.setValidity({});
      this.nativeError = false;
      return;
    }
    if (this.customValidityMessage) {
      this.internals.setValidity({ customError: true }, this.customValidityMessage, ta);
      return;
    }
    if (ta.validity.valid) {
      this.internals.setValidity({});
      this.nativeError = false;
      return;
    }
    const v = ta.validity;
    this.internals.setValidity(
      { valueMissing: v.valueMissing, tooLong: v.tooLong, tooShort: v.tooShort, badInput: v.badInput },
      ta.validationMessage,
      ta,
    );
  }

  // See material-textfield for rationale (items 1/2/4).
  private suppressInvalid = false;

  /** Constraint validation, like a native textarea. */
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

  /** Sets a custom validity message, like a native textarea's
   *  `setCustomValidity()`. See material-textfield for the contract. */
  @Method()
  async setCustomValidity(message: string): Promise<void> {
    this.customValidityMessage = message ?? '';
    // Fold into internals synchronously — see material-textfield's
    // setCustomValidity() for why this can't wait for componentDidRender.
    this.syncValidity();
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
    if (report.shouldFocus) this.textareaEl?.focus();
  }

  formDisabledCallback(disabled: boolean) {
    this.disabled = disabled;
  }

  formResetCallback() {
    this.value = this.defaultValue;
    if (this.textareaEl) {
      this.textareaEl.value = this.defaultValue;
      this.applyAutoResize();
    }
    // A native reported-invalid state doesn't survive a form reset either
    // (see material-textfield's formResetCallback).
    this.nativeError = false;
    this.nativeErrorText = '';
  }

  formStateRestoreCallback(state: string | null) {
    this.value = state ?? '';
  }

  private applyAutoResize() {
    const ta = this.textareaEl;
    if (!this.autoResize || !ta) return;
    const line = parseFloat(getComputedStyle(ta).lineHeight);
    const min = (this.minRows ?? this.rows) * line;
    const max = this.maxRows ? this.maxRows * line : Infinity;
    ta.style.height = 'auto';
    ta.style.height = `${Math.max(min, Math.min(ta.scrollHeight, max))}px`;
    ta.style.overflowY = ta.scrollHeight > max ? 'auto' : 'hidden';
  }

  private handleInput = (e: Event) => {
    const target = e.target as HTMLTextAreaElement;
    this.value = target.value;
    this.valueInput.emit({ value: this.value });
    this.applyAutoResize();
  };

  private handleChange = () => {
    this.valueChange.emit({ value: this.value });
    // The inner textarea's own 'input' event is already composed and
    // escapes the shadow root unmodified — don't double-fire it. Its
    // 'change' is bubbles-only (not composed), so re-fire it from the host.
    dispatchNativeEvents(this.el, { change: true });
  };

  render() {
    // See material-textfield's render() for the error/errorText fold-in and
    // empty-errorText-falls-back-to-helpText rationale.
    const error = this.error || this.nativeError;
    const errorText = this.errorText || this.nativeErrorText;
    const subText = (error && errorText) ? errorText : this.helpText;
    const tone: FieldTone = this.disabled ? 'disabled' : error ? 'error' : 'idle';
    const hasTrailingSlot = hasSlotted(this.el, 'trailing');

    return [
      <Field
        variant={this.variant}
        tone={tone}
        label={this.label}
        required={this.required}
        floated={!!(this.value || this.placeholder)}
        trailing={hasTrailingSlot ? <slot name="trailing" /> : this.trailingIcon && (
          <span class="icon" aria-hidden="true">{this.trailingIcon}</span>
        )}
      >
        <textarea
          {...nativeHints(this.el)}
          ref={el => (this.textareaEl = el)}
          id="input"
          class="input"
          name={this.name}
          rows={this.rows}
          placeholder={this.placeholder}
          disabled={this.disabled}
          required={this.required}
          readonly={this.readOnly}
          maxLength={this.maxLength}
          aria-label={controlName(this)}
          // Said in any case: for Safari an empty required input is a wrong one.
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={subText ? 'description' : null}
          onFocus={markTabbed}
          onInput={this.handleInput}
          onChange={this.handleChange}
          // Not a child: the server puts a comment before each text it draws,
          // and inside a <textarea> that comment would be text too.
          {...{ textContent: this.value }}
        />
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
