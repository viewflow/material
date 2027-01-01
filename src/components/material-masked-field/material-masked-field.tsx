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
  State,
  Watch,
  h,
} from '@stencil/core';
import { nativeHints } from '../../utils/field';
import { gettext } from '../../utils/i18n';
import { inTextfield, onFormReset, setValidity } from '../../utils/text-entry';

export type MaterialMaskedFieldVariant = 'filled' | 'outlined';

// Masked input — pattern-formatted text entry (phones, tax IDs, plates).
// Mask tokens: `#` digit, `A` letter, `*` letter-or-digit; everything else
// is a literal that types itself.
//
//   <material-masked-field name="phone" label="Phone"
//                          mask="+7 (###) ###-##-##"></material-masked-field>
//
// Light DOM with a hidden form input (material-date-field pattern). By
// default the FORMATTED value posts; `unmask` posts only the user-typed
// token characters ("9161234567") for storage-friendly backends.
//
// An edit changes the token characters around the caret, and the mask formats
// them again. Text that comes as a whole, pasted or from the server, may have
// the start of the mask, as "+7", or not.

const TOKEN_RE: Record<string, RegExp> = {
  '#': /[0-9]/,
  'A': /\p{L}/u,
  '*': /[\p{L}0-9]/u,
};
const ANY = TOKEN_RE['*'];
const TOKENS = /[#A*]/;

@Component({
  tag: 'material-masked-field',
  styleUrl: 'material-masked-field.css',
  shadow: false,
})
export class MaterialMaskedField {
  @Element() el!: HTMLElement;

  @Prop() variant: MaterialMaskedFieldVariant = 'outlined';
  @Prop() name?: string;
  @Prop() label?: string;
  @Prop({ attribute: 'aria-label' }) ariaLabel: string | null = null;

  /** The pattern: `#` digit, `A` letter, `*` alnum, others literal. */
  @Prop() mask!: string;

  /** Formatted value (mirrors what the field shows). */
  @Prop({ mutable: true, reflect: true }) value = '';

  /** Post only the raw token characters instead of the formatted string. */
  @Prop({ reflect: true }) unmask = false;

  /** Placeholder; defaults to the mask with tokens as underscores. */
  @Prop() placeholder?: string;

  @Prop({ mutable: true, reflect: true }) disabled = false;
  @Prop({ reflect: true }) required = false;
  @Prop({ reflect: true, attribute: 'readonly' }) readOnly = false;
  @Prop() helpText?: string;
  @Prop() errorText?: string;
  @Prop({ mutable: true, reflect: true }) error = false;
  @Prop() incompleteLabel = '';

  @State() liveError = '';

  @Event() valueChange!: EventEmitter<{ value: string; raw: string; complete: boolean }>;

  private hiddenInput?: HTMLInputElement;
  private textfield?: HTMLElement;
  /** What the field shows: `value`, or the "+" that somebody starts with. */
  private shown = '';
  private inputType = '';

  private initial = '';
  private stopReset?: () => void;

  connectedCallback() {
    this.stopReset = onFormReset(this.el, () => {
      this.value = this.initial;
      this.clearError();
    });
  }

  disconnectedCallback() {
    this.stopReset?.();
  }

  componentWillLoad() {
    this.onValueChange();
    this.initial = this.value;
  }

  private clearError() {
    this.error = false;
    this.liveError = '';
    setValidity(this.el, '');
  }

  private incomplete(): string {
    if (!this.value || this.applyMask(this.tokensOf(this.value)).complete) return '';
    return this.incompleteLabel || gettext('Incomplete value');
  }

  private check() {
    this.liveError = this.incomplete();
    if (this.liveError) this.error = true;
  }

  // The value is already there, but half of it must not be sent.
  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || !inTextfield(this.el, e)) return;
    this.check();
    if (this.liveError) e.preventDefault();
  };

  @Watch('value')
  onValueChange() {
    // A value from outside may be raw.
    const text = this.applyMask(this.extractRaw(this.value)).text;
    if (this.value !== text) this.value = text;
    this.shown = text;
    if (this.hiddenInput) this.hiddenInput.value = this.formValue();
  }

  /** The token characters of a formatted text. */
  private tokensOf(text: string, from = 0, to = text.length): string {
    return [...text].filter((_, i) => i >= from && i < to && TOKEN_RE[this.mask[i]]).join('');
  }

  /** The token characters of any text. */
  private extractRaw(whole: string): string {
    const text = (whole ?? '').trim();
    const formatted = [...text].every((char, i) =>
      TOKEN_RE[this.mask[i]]?.test(char) ?? char === this.mask[i]);
    if (formatted && this.tokensOf(text)) return this.tokensOf(text);

    const chars = [...text].filter((char) => ANY.test(char));
    // The "7" of "+7 (###)" is no data if its "+" is there too, or if there are
    // more characters than tokens.
    const lead = this.mask.slice(0, Math.max(0, this.mask.search(TOKENS)));
    const own = [...lead].filter((char) => ANY.test(char));
    const tokens = [...this.mask].filter((char) => TOKEN_RE[char]).length;
    const marked = own.length < lead.length
      && (text.startsWith(lead.trimEnd()) || (!ANY.test(lead[0]) && text[0] === lead[0]));
    if ((marked || chars.length >= own.length + tokens) && own.every((char, i) => chars[i] === char)) {
      chars.splice(0, own.length);
    }
    return chars.join('');
  }

  /** Feed raw characters through the mask. Characters that don't fit the
   *  next token are dropped (typing a letter into a digit slot is a no-op). */
  private applyMask(raw: string): { text: string; complete: boolean } {
    let text = '';
    let i = 0;
    let literals = '';
    for (const m of this.mask) {
      const re = TOKEN_RE[m];
      if (!re) {
        literals += m;
        continue;
      }
      while (i < raw.length && !re.test(raw[i])) i++;
      // Literals attach only when the next token fills, so an empty field
      // stays empty.
      if (i >= raw.length) return { text, complete: false };
      text += literals + raw[i++];
      literals = '';
    }
    return text ? { text: text + literals, complete: true } : { text, complete: false };
  }

  private formValue(): string {
    return this.unmask ? this.tokensOf(this.value) : this.value;
  }

  private defaultPlaceholder(): string {
    return this.mask.replace(/[#A*]/g, '_');
  }

  @Listen('beforeinput')
  handleBeforeInput(e: InputEvent) {
    this.inputType = e.inputType;
  }

  /** The place after `count` token characters: to type, past the literals. */
  private caretAfter(count: number, text: string, typing: boolean): number {
    let at = 0;
    for (let seen = 0; at < text.length; at++) {
      const token = TOKEN_RE[this.mask[at]];
      if (seen === count && (token || (count && !typing))) break;
      if (token) seen++;
    }
    return at;
  }

  private handleTextInput = (e: Event) => {
    e.stopPropagation();
    const typed = (e as CustomEvent<{ value: string }>).detail?.value ?? '';
    const input = this.textfield?.shadowRoot?.querySelector('input');
    const tf = this.textfield as (HTMLElement & { value: string }) | undefined;

    // What the edit has put between `start` and `end` of the text before it.
    const before = this.shown;
    let caret = input?.selectionStart ?? typed.length;
    if (!before.endsWith(typed.slice(caret))) caret = typed.length;
    const end = before.length - (typed.length - caret);
    let start = 0;
    while (start < Math.min(caret, end) && before[start] === typed[start]) start++;
    const inserted = typed.slice(start, caret);

    const lead = this.mask.slice(0, Math.max(0, this.mask.search(TOKENS)));
    if (inserted && lead.startsWith(typed) && !ANY.test(lead[0])) {
      this.shown = typed; // "+" and "+7": the number is still to come
      return;
    }

    let head = this.tokensOf(before, 0, start);
    let tail = this.tokensOf(before, end);
    if (!inserted && start < end && !this.tokensOf(before, start, end)) {
      // Only a literal is gone, and it will be back: delete the next character.
      if (this.inputType === 'deleteContentForward') tail = tail.slice(1);
      else head = head.slice(0, -1);
    }
    head += head ? [...inserted].filter((char) => ANY.test(char)).join('') : this.extractRaw(inserted);

    const { text, complete } = this.applyMask(head + tail);
    this.value = text;
    this.shown = text;
    if (tf && text !== typed) {
      // The textfield mirrors its `value` into the input on render.
      tf.value = text;
      const at = this.caretAfter(this.tokensOf(this.applyMask(head).text).length, text, !!inserted);
      requestAnimationFrame(() => {
        if (input && this.el.contains(document.activeElement)) input.setSelectionRange(at, at);
      });
    }
    this.clearError();
    setValidity(this.el, this.incomplete());
    this.valueChange.emit({ value: text, raw: this.tokensOf(text), complete });
  };

  private handleTextChange = (e: Event) => {
    e.stopPropagation();
    // Blur with a partially filled mask → flag it (empty is fine unless
    // `required`, which the form layer handles).
    const tf = this.textfield as (HTMLElement & { value: string }) | undefined;
    if (tf && !this.value) tf.value = this.shown = '';
    this.check();
  };

  render() {
    const subText = this.error ? (this.errorText || this.liveError) : this.helpText;
    return (
      <Host class="block w-full" onKeyDown={this.handleKeyDown}>
        <material-textfield
          {...nativeHints(this.el)}
          ref={(el) => {
            this.textfield = el as HTMLElement;
          }}
          variant={this.variant}
          label={this.label}
          value={this.value}
          placeholder={this.placeholder ?? this.defaultPlaceholder()}
          disabled={this.disabled}
          required={this.required}
          readOnly={this.readOnly}
          helpText={!this.error ? this.helpText : undefined}
          errorText={subText}
          error={this.error}
          onValueInput={this.handleTextInput as unknown as (e: Event) => void}
          onValueChange={this.handleTextChange as unknown as (e: Event) => void}
        >
          <slot name="help-link" slot="help-link" />
        </material-textfield>

        <input
          ref={(el) => {
            this.hiddenInput = el;
          }}
          type="hidden"
          name={this.name}
          value={this.formValue()}
        />
      </Host>
    );
  }
}
