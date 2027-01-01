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
  AttachInternals,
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
  h,
} from '@stencil/core';
import { Supporting, markTabbed, nativeHints, requiredMark } from '../../utils/field';
import { activateOnLabelClick, controlName, dispatchNativeEvents } from '../../utils/form-events';
import { handleImplicitSubmission } from '../../utils/form-submitter';
import { gettext } from '../../utils/i18n';
import { defineValiditySurface, handleInvalidEvent } from '../../utils/native-validation';

export type CodeFieldType = 'numeric' | 'alphanumeric';

// A one-time code. It is one <input>, so the keyboard of a phone fills it from
// a message, a paste works, and Tab stops once. The cells are only drawn: the
// input lies over them, and selects the character that the next key replaces.

/**
 * A field for a one-time code, such as the six digits of a second factor.
 *
 * @slot help-link - A link after the help text.
 */
@Component({
  tag: 'material-code-field',
  styleUrl: 'material-code-field.css',
  shadow: { delegatesFocus: true },
  formAssociated: true,
})
export class MaterialCodeField {
  @Element() el!: HTMLElement;
  @AttachInternals() internals!: ElementInternals;

  @Prop({ reflect: true }) name?: string;
  @Prop() label?: string;
  @Prop({ attribute: 'aria-label' }) ariaLabel?: string;
  /** A string: zeros at the start stay. */
  @Prop({ mutable: true }) value = '';
  /** How many characters the code has. */
  @Prop() length = 6;
  /** `numeric` takes digits, `alphanumeric` letters as well. */
  @Prop() type: CodeFieldType = 'numeric';
  @Prop({ mutable: true, reflect: true }) disabled = false;
  @Prop({ reflect: true, attribute: 'readonly' }) readOnly = false;
  @Prop({ reflect: true }) required = false;
  @Prop() helpText?: string;
  @Prop() errorText?: string;
  @Prop({ reflect: true }) error = false;

  /** The cell that the next key goes to, while the field has the focus. */
  @State() private active = -1;
  @State() private nativeError = '';

  @Event() valueInput!: EventEmitter<{ value: string }>;
  @Event() valueChange!: EventEmitter<{ value: string }>;
  /** All characters are there. The form is not sent. */
  @Event() materialCodeComplete!: EventEmitter<{ value: string }>;

  private input?: HTMLInputElement;
  private defaultValue = '';
  /** The value that the last `valueChange` told. */
  private told = '';
  private suppressInvalid = false;

  connectedCallback() {
    defineValiditySurface(this.el, this.internals);
    this.sync();
  }

  componentWillLoad() {
    this.value = this.clean(this.value);
    this.defaultValue = this.value;
  }

  componentDidLoad() {
    this.sync();
    activateOnLabelClick(this.el, () => this.input?.focus());
  }

  /** The characters that a code can have, without spaces and dashes. */
  private clean(text?: string): string {
    return (text ?? '').replace(this.type === 'numeric' ? /[^0-9]/g : /[^0-9a-z]/gi, '').slice(0, this.length);
  }

  @Watch('value')
  handleValue() {
    if (this.input && this.input.value !== this.value) this.input.value = this.value;
    this.sync();
  }

  @Watch('disabled')
  @Watch('required')
  @Watch('length')
  sync() {
    const { value, input } = this;
    this.internals.setFormValue(this.disabled ? null : value);
    if (this.disabled || (!value && !this.required) || value.length === this.length) {
      this.internals.setValidity({});
      this.nativeError = '';
    } else if (value) {
      this.internals.setValidity(
        { tooShort: true }, gettext('Enter all %s characters').replace('%s', String(this.length)), input,
      );
    } else {
      this.internals.setValidity({ valueMissing: true }, gettext('Enter the code'), input);
    }
  }

  /** Constraint validation, like a native input. */
  @Method()
  async checkValidity(): Promise<boolean> {
    this.suppressInvalid = true;
    const valid = this.internals.checkValidity();
    this.suppressInvalid = false;
    return valid;
  }

  /** Constraint validation that also shows what is wrong. */
  @Method()
  async reportValidity(): Promise<boolean> {
    return this.internals.reportValidity();
  }

  @Listen('invalid')
  handleInvalid(e: Event) {
    const report = handleInvalidEvent(e, this.el, this.internals, this.suppressInvalid);
    if (!report) return;
    this.nativeError = report.message;
    if (report.shouldFocus) this.input?.focus();
  }

  formDisabledCallback(disabled: boolean) {
    this.disabled = disabled;
  }

  formResetCallback() {
    this.value = this.defaultValue;
    this.nativeError = '';
  }

  formStateRestoreCallback(state: string | null) {
    this.value = this.clean(state ?? '');
  }

  /** Goes to a cell: a character there is selected, so a key replaces it. */
  private goTo(cell: number) {
    const at = Math.max(0, Math.min(cell, this.value.length, this.length - 1));
    this.active = at;
    this.input?.setSelectionRange(at, at + 1);
  }

  private handleInput = (e: InputEvent) => {
    if (e.isComposing) return;
    const input = this.input!;
    const before = this.value;
    const caret = this.clean(input.value.slice(0, input.selectionStart ?? undefined)).length;
    this.value = input.value = this.clean(input.value);
    this.goTo(caret);
    if (this.value === before) return;
    this.nativeError = '';
    this.valueInput.emit({ value: this.value });
    if (this.value.length === this.length) this.materialCodeComplete.emit({ value: this.value });
  };

  private handlePaste = (e: ClipboardEvent) => {
    const code = this.clean(e.clipboardData?.getData('text'));
    // A whole code takes the place of what is there, wherever the caret is.
    if (code.length === this.length && !this.readOnly) this.input!.select();
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const to: Record<string, number> = {
      ArrowLeft: this.active - 1, ArrowRight: this.active + 1, Home: 0, End: this.length,
    };
    if (e.key in to && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      this.goTo(to[e.key]);
    }
    handleImplicitSubmission(e, this.internals.form);
  };

  private handleClick = (e: MouseEvent) => {
    const { left, width } = this.input!.getBoundingClientRect();
    this.goTo(Math.floor(((e.clientX - left) / width) * this.length));
  };

  private handleFocus = (e: FocusEvent) => {
    markTabbed(e);
    this.told = this.value;
    this.goTo(this.value.length);
  };

  // On a blur as well: a browser may tell of no change after the field has
  // taken a wrong character out.
  private handleChange = () => {
    if (this.told === this.value) return;
    this.told = this.value;
    this.valueChange.emit({ value: this.value });
    dispatchNativeEvents(this.el, { change: true });
  };

  render() {
    const error = this.error || !!this.nativeError;
    const errorText = this.errorText || this.nativeError;
    const text = (error && errorText) || this.helpText;
    const tone = this.disabled ? 'disabled' : error ? 'error' : 'idle';
    const numeric = this.type === 'numeric';
    return (
      <Host>
        {this.label && <label class={`label ${tone}`} htmlFor="input">{this.label}{requiredMark(this.required)}</label>}
        <div class={`code ${tone}`} style={{ '--length': String(this.length) }}>
          <input
            autocomplete="one-time-code"
            autocapitalize="off"
            inputmode={numeric ? 'numeric' : 'text'}
            {...nativeHints(this.el)}
            id="input"
            type="text"
            spellcheck={false}
            ref={(el) => (this.input = el)}
            value={this.value}
            disabled={this.disabled}
            readOnly={this.readOnly}
            required={this.required}
            aria-label={controlName(this)}
            aria-invalid={error ? 'true' : 'false'}
            aria-describedby={text ? 'description' : null}
            onInput={this.handleInput}
            onChange={this.handleChange}
            onPaste={this.handlePaste}
            onKeyDown={this.handleKeyDown}
            onClick={this.handleClick}
            onFocus={this.handleFocus}
            onBlur={() => {
              this.active = -1;
              this.handleChange();
            }}
          />
          {Array.from({ length: this.length }, (_, i) => (
            <span class={{ cell: true, active: i === this.active, empty: !this.value[i] }} aria-hidden="true">
              {this.value[i]}
            </span>
          ))}
        </div>
        <Supporting tone={tone} text={text} alert={error} />
      </Host>
    );
  }
}
