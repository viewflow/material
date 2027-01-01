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
  State,
  Watch,
  h,
} from '@stencil/core';
import { isHelpLinkEvent, nativeHints } from '../../utils/field';
import { passFocus } from '../../utils/focus';
import {
  getFormat,
  gettext,
  rangeText,
} from '../../utils/i18n';
import { Decimal, compare, decimal, toFixed, toText, unitsAt } from '../../utils/decimal';
import { Live } from '../../utils/live';
import {
  checkTyping,
  clearError,
  commitOnEnter,
  commitText,
  onFormReset,
  setValidity,
  show,
} from '../../utils/text-entry';

export type MaterialNumberFieldVariant = 'filled' | 'outlined';

// Number field — textfield with stepper buttons, min/max/step, decimal
// precision and optional locale-aware thousands grouping. Light DOM (like
// material-date-field): a hidden input posts the canonical dot-decimal
// string, so Django's DecimalField/IntegerField parse it unmodified while
// the visible text shows "12 400,50" per locale.
//
//   <material-number-field name="total" label="Total" min="0" step="0.01"
//                          decimals="2" grouping prefix-text="$"></material-number-field>
//
// Out-of-range, too precise or unparseable entry follows material-date-field's contract:
// keep the text, flag `error`, post nothing new — never silently clamp or round
// what the user typed. Steppers and ArrowUp/Down do clamp (they generate values).

@Component({
  tag: 'material-number-field',
  styleUrl: 'material-number-field.css',
  shadow: false,
})
export class MaterialNumberField {
  @Element() el!: HTMLElement;

  @Prop() variant: MaterialNumberFieldVariant = 'outlined';
  @Prop() name?: string;
  @Prop() label?: string;
  @Prop({ attribute: 'aria-label' }) ariaLabel: string | null = null;
  @Prop() placeholder?: string;

  /** Canonical value — dot-decimal string ("1234.5"), empty = no value. */
  @Prop({ mutable: true, reflect: true }) value = '';

  /** A bound with more than 15 digits has to be a string, as in HTML. */
  @Prop() min?: number | string;
  @Prop() max?: number | string;
  @Prop() step: number | string = 1;
  /** Accept only `min` plus whole steps, as a native input does. Without it
   *  `step` is for the arrows and the decimal places. */
  @Prop() strictStep = false;

  /** Fraction digits shown/kept. Defaults to the step's precision
   *  (step 0.01 → 2). */
  @Prop() decimals?: number;

  /** Group thousands in the visible text (via Intl, `locale` or page
   *  locale). The posted value stays plain. */
  @Prop({ reflect: true }) grouping = false;

  /** ISO 4217 code ("USD", "EUR", "JPY"). Displays the value as locale
   *  currency — symbol placement, grouping and fraction digits all come
   *  from Intl (JPY → 0 digits, BHD → 3, …); explicit `decimals` wins.
   *  The posted value stays the plain dot-decimal string. */
  @Prop() currency?: string;

  /** BCP 47 tag. Empty = page locale (`<html lang>`, which Django's
   *  LocaleMiddleware sets); with Django's jsi18n catalog loaded the
   *  DECIMAL_SEPARATOR / THOUSAND_SEPARATOR formats win over Intl. */
  @Prop() locale = '';

  /** Static text inside the field, e.g. a currency sign or unit. */
  @Prop() prefixText?: string;
  @Prop() suffix?: string;

  @Prop({ mutable: true, reflect: true }) disabled = false;
  @Prop({ reflect: true }) required = false;
  @Prop({ reflect: true, attribute: 'readonly' }) readOnly = false;
  /** A button that empties the field, while there is something in it. */
  @Prop() clearable = false;
  @Prop() helpText?: string;
  @Prop() errorText?: string;
  @Prop({ mutable: true, reflect: true }) error = false;
  @Prop() invalidLabel = '';

  @State() display = '';
  @State() liveError = '';
  /** A value that came by the buttons or the arrow keys. */
  @State() private announced = '';

  /** `number` is for small sums: it loses digits after the 15th, `value` doesn't. */
  @Event() valueChange!: EventEmitter<{ value: string; number: number | null }>;

  private hiddenInput?: HTMLInputElement;

  private initial = '';
  private stopReset?: () => void;

  connectedCallback() {
    this.stopReset = onFormReset(this.el, () => {
      this.value = this.initial;
      clearError(this);
    });
  }

  disconnectedCallback() {
    this.stopReset?.();
  }

  @Watch('liveError')
  onLiveErrorChange() {
    setValidity(this.el, this.liveError);
  }

  componentWillLoad() {
    passFocus(this.el);
    this.initial = this.value;
    this.display = this.formatted();
  }

  @Watch('value')
  onValueChange() {
    show(this, this.formatted());
    // A value from outside replaces the wrong text.
    if (this.liveError) clearError(this);
    if (this.hiddenInput) this.hiddenInput.value = this.value;
  }

  /** The `value` prop is ALWAYS the canonical dot-decimal string — parse it
   *  as such. The lenient locale-aware `parse()` is only for user-typed
   *  text (in a de locale it would eat the dot in "9800.25" as a thousands
   *  separator and read 980025). */
  private exact(): Decimal | null {
    return decimal(this.value);
  }

  private currencyFormat(options?: Intl.NumberFormatOptions): Intl.NumberFormat | undefined {
    if (!this.currency) return undefined;
    try {
      return new Intl.NumberFormat(this.effectiveLocale(), {
        style: 'currency',
        currency: this.currency,
        ...options,
      });
    } catch {
      return undefined; // not a currency code: a plain number
    }
  }

  private effectiveDecimals(): number {
    if (typeof this.decimals === 'number') return this.decimals;
    const currency = this.currencyFormat();
    if (currency) return currency.resolvedOptions().maximumFractionDigits ?? 2;
    return decimal(this.step)?.scale ?? 0;
  }

  private effectiveLocale(): string | undefined {
    return this.locale || document.documentElement.lang || undefined;
  }

  private separators(): { group: string; decimal: string } {
    // Django's jsi18n formats win when the catalog is loaded — the page's
    // localization settings stay the single source of truth.
    const djDecimal = getFormat('DECIMAL_SEPARATOR');
    if (typeof djDecimal === 'string' && djDecimal) {
      const djGroup = getFormat('THOUSAND_SEPARATOR');
      return {
        decimal: djDecimal,
        group: typeof djGroup === 'string' ? djGroup : '',
      };
    }
    // Austria groups prices with a dot, and other numbers with a space.
    const parts = (this.currencyFormat() ?? new Intl.NumberFormat(this.effectiveLocale()))
      .formatToParts(12345.6);
    return {
      group: parts.find((p) => p.type === 'group')?.value ?? ',',
      decimal: parts.find((p) => p.type === 'decimal')?.value ?? '.',
    };
  }

  /** Lenient parse of user text: a sign or the brackets of accounting, a
   *  currency sign or the texts of the field around it, and either mark as
   *  the decimal one. */
  private parse(text: string): Decimal | null {
    let raw = (text ?? '')
      .replace(/[\u2212\u2012-\u2014\uFE63\uFF0D]/g, '-') // the minus signs
      .replace(/[\u200E\u200F\u061C]/g, '')
      .trim();
    if (!raw) return null;
    for (const own of [this.prefixText?.trim(), this.suffix?.trim()]) {
      if (own && !/\d/.test(own)) raw = raw.replace(own, ' ');
    }
    const match = /^(\D*?)([.,]?\d(?:.*\d)?[.,]?)(\D*)$/.exec(raw);
    if (!match) return null;
    const [, head, number, tail] = match;
    // The dot of "Rs.500" belongs to the currency.
    const body = /\p{L}$/u.test(head) ? number.replace(/^\./, '') : number;

    // Around the number: one sign or a pair of brackets, and the currency.
    const around = (head + '#' + tail).replace(this.currency ? /[\p{L}\p{Sc}.\s]/gu : /[\p{Sc}\s]/gu, '');
    if (!/^([+-]?#|\(#\))$/.test(around)) return null;
    const sign = around === '#' || around === '+#' ? '' : '-';

    const plain = this.toPlain(body);
    return plain === null ? null : decimal(sign + plain);
  }

  /** "1,234.50" or "1.234,50" → "1234.50"; null = the marks make no sense. */
  private toPlain(body: string): string | null {
    const { group, decimal } = this.separators();
    let s = body.replace(/[\s'\u2019]/g, '');
    if (group && !/[.,]/.test(group)) s = s.split(group).join('');
    if (decimal && !/[.,]/.test(decimal)) s = s.replace(decimal, '.');

    const marks = s.match(/[.,]/g) ?? [];
    const last = marks[marks.length - 1];
    let whole = s;
    let fraction = '';
    if (last && (marks.length === 1 ? !this.isGroup(s, last, group) : marks[0] !== last)) {
      const at = s.lastIndexOf(last);
      whole = s.slice(0, at);
      fraction = s.slice(at + 1);
    }
    // Thousands, or the lakhs of India.
    if (/[.,]/.test(whole)) {
      if (!/^\d{1,3}(?=([.,]))(?:\1\d{2,3})*\1\d{3}$/.test(whole)) return null;
      whole = whole.replace(/[.,]/g, '');
    }
    return /^\d*$/.test(whole) && /^\d*$/.test(fraction) ? `${whole || 0}.${fraction || 0}` : null;
  }

  /** Whether the only mark of "1,250" is the one of thousands. */
  private isGroup(s: string, mark: string, group: string): boolean {
    if (mark !== group || !/^[1-9]\d{0,2}[.,]\d{3}$/.test(s)) return false;
    // Without grouping the field itself writes a decimal dot.
    return mark !== '.' || this.grouping || !!this.currency || this.effectiveDecimals() < 3;
  }

  private format(d: Decimal | null): string {
    if (!d) return '';
    const decimals = this.effectiveDecimals();
    const digits = { minimumFractionDigits: decimals, maximumFractionDigits: decimals };
    const text = toFixed(d, decimals);
    const intl = this.currencyFormat(digits)
      ?? (this.grouping && new Intl.NumberFormat(this.effectiveLocale(), { ...digits, useGrouping: true }));
    // Intl reads a string exactly. The types don't know it yet.
    return intl ? intl.format(text as unknown as number) : text;
  }

  formatted() {
    return this.format(this.exact());
  }

  read(text: string): { value: string } | { error: string } {
    const d = this.parse(text);
    if (!d) return { error: this.invalidLabel || gettext('Invalid number') };
    if (d.scale > this.effectiveDecimals()) {
      return { error: this.invalidLabel || `${gettext('Maximum decimal places')}: ${this.effectiveDecimals()}` };
    }
    const min = decimal(this.min);
    const max = decimal(this.max);
    if ((min && compare(d, min) < 0) || (max && compare(d, max) > 0)) {
      const range = rangeText(this.format(min), this.format(max));
      return { error: this.invalidLabel || `${gettext('Value outside allowed range')}: ${range}` };
    }
    const near = this.strictStep && this.aligned(d);
    if (near && compare(near[0], near[1])) {
      const values = near.filter((v) => !(min && compare(v, min) < 0) && !(max && compare(v, max) > 0));
      return {
        error: this.invalidLabel
          || `${gettext('Nearest allowed values')}: ${values.map((v) => this.format(v)).join('; ')}`,
      };
    }
    return { value: toText(d) };
  }

  /** The allowed values around `d`: both are `d` if it is one of them. */
  private aligned(d: Decimal): [Decimal, Decimal] | undefined {
    const step = decimal(this.step);
    if (!step || step.units <= BigInt(0)) return undefined;
    const base = decimal(this.min) ?? decimal(0)!;
    const scale = Math.max(d.scale, step.scale, base.scale);
    const by = unitsAt(step, scale);
    const units = unitsAt(d, scale);
    const over = (((units - unitsAt(base, scale)) % by) + by) % by;
    const below = units - over;
    return [{ units: below, scale }, { units: over ? below + by : below, scale }];
  }

  accept(value: string) {
    this.value = value;
    show(this, this.formatted());
    clearError(this);
    this.valueChange.emit({ value, number: value ? Number(value) : null });
  }

  private handleTextChange = (e: Event) => {
    e.stopPropagation();
    this.announced = '';
    commitText(this, (e as CustomEvent<{ value: string }>).detail?.value ?? '');
  };

  private handleTyping = (e: Event) =>
    checkTyping(this, (e as CustomEvent<{ value: string }>).detail?.value ?? '');

  private nudge(direction: 1 | -1) {
    if (this.disabled || this.readOnly) return;
    const current = this.exact();
    const min = decimal(this.min);
    const max = decimal(this.max);
    const step = decimal(this.step) ?? decimal(1)!;
    let next = current ?? (direction > 0 ? min : max) ?? decimal(0)!;
    if (current) {
      const scale = Math.max(current.scale, step.scale, min?.scale ?? 0);
      const by = unitsAt(step, scale);
      // From 7 with a strict step of 5 up to 10, not to 12.
      const from = (this.strictStep && this.aligned(current)?.[direction > 0 ? 0 : 1]) || current;
      next = { units: unitsAt(from, scale) + (direction > 0 ? by : -by), scale };
    }
    next = decimal(toFixed(next, this.effectiveDecimals()))!;
    if (min && compare(next, min) < 0) next = min;
    if (max && compare(next, max) > 0) next = max;
    if (this.strictStep) next = this.aligned(next)?.[0] ?? next;
    this.accept(toText(next));
    this.announced = this.display;
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    if (isHelpLinkEvent(e)) return;
    commitOnEnter(this, e);
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      this.nudge(1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      this.nudge(-1);
    }
  };

  // Keep stepper mouse presses from stealing focus (label flicker).
  private suppressFocus = (e: MouseEvent) => e.preventDefault();

  render() {
    const subText = this.error ? (this.errorText || this.liveError) : this.helpText;
    const current = this.exact();
    const min = decimal(this.min);
    const max = decimal(this.max);
    const atMin = !!current && !!min && compare(current, min) <= 0;
    const atMax = !!current && !!max && compare(current, max) >= 0;

    return (
      <Host class="block w-full" onKeyDown={this.handleKeyDown}>
        <material-textfield
          {...nativeHints(this.el)}
          variant={this.variant}
          label={this.label}
          value={this.display}
          placeholder={this.placeholder}
          disabled={this.disabled}
          required={this.required}
          readOnly={this.readOnly}
          clearable={this.clearable}
          helpText={!this.error ? this.helpText : undefined}
          errorText={subText}
          error={this.error}
          leadingText={this.prefixText}
          trailingText={this.suffix}
          onValueChange={this.handleTextChange as unknown as (e: Event) => void}
          onValueInput={this.handleTyping as unknown as (e: Event) => void}
        >
          <slot name="help-link" slot="help-link" />
          <material-icon-button
            slot="trailing"
            size="s"
            variant="standard"
            icon="remove"
            aria-label={gettext('Decrease')}
            disabled={this.disabled || this.readOnly || atMin}
            onClick={() => this.nudge(-1)}
            onMouseDown={this.suppressFocus}
          />
          <material-icon-button
            slot="trailing"
            size="s"
            variant="standard"
            icon="add"
            aria-label={gettext('Increase')}
            disabled={this.disabled || this.readOnly || atMax}
            onClick={() => this.nudge(1)}
            onMouseDown={this.suppressFocus}
          />
        </material-textfield>
        <Live text={this.announced} />

        <input
          ref={(el) => {
            this.hiddenInput = el;
          }}
          type="hidden"
          name={this.name}
          value={this.value}
        />
      </Host>
    );
  }
}
