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
import { nativeHints } from '../../utils/field';
import {
  defaultTimeFormat,
  defaultTimeMode,
  gettext,
  timeInputFormats,
  rangeText,
  withExample,
} from '../../utils/i18n';
import {
  formatDate,
  fromISOTime,
  nowISOTime,
  parseDateTimeAny,
  toISOTime,
} from '../../utils/date-utils';
import { passFocus } from '../../utils/focus';
import {
  checkTyping,
  clearError,
  commitOnEnter,
  commitText,
  onFormReset,
  setValidity,
  show,
} from '../../utils/text-entry';

export type MaterialTimeFieldVariant = 'filled' | 'outlined';
export type MaterialTimeFieldMode = '12' | '24';

interface MaterialTimePickerLike extends HTMLElement {
  value: string;
  setFocus(): Promise<void>;
}

interface MaterialDialogLike extends HTMLElement {
  show(): Promise<void> | void;
  close(returnValue?: string): Promise<void> | void;
}

// Text field with a trailing schedule icon-button that opens Google's modal
// time picker: a material-dialog with nothing but a material-time-picker,
// which brings the container and the buttons.
//
// Light DOM, so a hidden `<input name="…" type="hidden" value="HH:MM">` can
// ride along with a surrounding `<form>` the same way material-date-field does.

@Component({
  tag: 'material-time-field',
  styleUrl: 'material-time-field.css',
  shadow: false,
})
export class MaterialTimeField {
  @Element() el!: HTMLElement;

  @Prop() variant: MaterialTimeFieldVariant = 'outlined';
  @Prop() name?: string;
  @Prop() label?: string;
  @Prop({ attribute: 'aria-label' }) ariaLabel: string | null = null;
  /** ISO 24h `HH:MM`. Always the canonical form for form posts. */
  @Prop({ mutable: true, reflect: true }) value = '';

  /** Enable current time shortcuts in this IANA zone, UTC offset or "local" browser time. */
  @Prop() timeZone?: string;
  /** `'12'` (AM/PM) or `'24'`. Defaults to the locale via Intl. */
  @Prop({ mutable: true, reflect: true }) mode?: MaterialTimeFieldMode;
  /** Step granularity as `HH:MM`. `00:15` = quarter-hour steps. Default
   *  `00:01` allows any minute. */
  @Prop() precision = '00:01';
  /** Earliest selectable time as `HH:MM`. Empty = no lower bound. */
  @Prop() minimum = '';
  /** Latest selectable time as `HH:MM`. Empty = no upper bound. */
  @Prop() maximum = '';
  /** strftime-style display format used when rendering `value` back into
   *  the textfield. Defaults to `%H:%M` (24h) or `%I:%M %p` (12h). Manual
   *  entry is more permissive — see `inputFormats`. */
  @Prop() format = '';
  /** Override the list of formats accepted on manual entry. Defaults to
   *  Django's `TIME_INPUT_FORMATS` list (or a synthesised set covering both
   *  12h and 24h shapes when Django's jsi18n catalog is not loaded). The
   *  lenient parser accepts mixed separators, 1- or 2-digit hours/minutes,
   *  compact `HHMM`, and case-insensitive AM/PM regardless. */
  @Prop() inputFormats?: string[];
  @Prop({ reflect: true }) disabled = false;
  @Prop({ reflect: true }) required = false;
  @Prop({ reflect: true, attribute: 'readonly' }) readOnly = false;
  @Prop() helpText?: string;
  @Prop() errorText?: string;
  @Prop({ mutable: true, reflect: true }) error = false;
  @Prop() placeholder?: string;

  @Prop() okLabel = '';
  @Prop() cancelLabel = '';
  @Prop() openLabel = '';
  @Prop() invalidLabel = '';

  @State() display = '';
  @State() liveError = '';

  @Event() valueChange!: EventEmitter<{ value: string }>;

  private dialog?: MaterialDialogLike;
  private picker?: MaterialTimePickerLike;
  private hiddenInput?: HTMLInputElement;

  private effectiveMode(): MaterialTimeFieldMode {
    return this.mode || defaultTimeMode();
  }

  private effectiveFormat(): string {
    return this.format || defaultTimeFormat(undefined, this.effectiveMode());
  }

  private effectiveInputFormats(): string[] {
    if (this.inputFormats?.length) return this.inputFormats;
    const list = timeInputFormats(undefined, this.effectiveMode());
    if (this.format && !list.includes(this.format)) return [this.format, ...list];
    return list;
  }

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
    this.display = this.formatValue(this.value);
  }

  @Watch('value')
  onValueChange(next: string) {
    show(this, this.formatted());
    // A value from outside replaces the wrong text.
    if (this.liveError) clearError(this);
    if (this.hiddenInput) this.hiddenInput.value = next;
  }

  private formatValue(iso: string): string {
    const d = fromISOTime(iso);
    if (!d) return '';
    try {
      return formatDate(this.effectiveFormat(), d);
    } catch {
      return '';
    }
  }

  private openDialog = async (e: Event) => {
    e.stopPropagation();
    if (this.disabled || this.readOnly || !this.picker) return;
    this.picker.value = this.value;
    await this.dialog?.show();
    await this.picker.setFocus();
  };

  private suppressTriggerFocus = (e: MouseEvent) => {
    e.preventDefault();
  };

  private setDialogRef = (el?: HTMLElement) => {
    this.dialog = el as MaterialDialogLike | undefined;
  };

  private setPickerRef = (el?: HTMLElement) => {
    this.picker = el as MaterialTimePickerLike | undefined;
  };

  private setHiddenInputRef = (el?: HTMLInputElement) => {
    this.hiddenInput = el;
  };

  // Inner time-picker valueChange must not surface as this field's event.
  private handlePickerChange = (e: Event) => e.stopPropagation();

  private handlePickerOk = (e: Event) => {
    const { value } = (e as CustomEvent<{ value: string }>).detail;
    this.accept(value);
    this.dialog?.close('ok');
  };

  private handlePickerCancel = () => {
    this.dialog?.close();
  };

  formatted() {
    return this.formatValue(this.value);
  }

  read(text: string): { value: string } | { error: string } {
    try {
      const d = parseDateTimeAny(this.effectiveInputFormats(), text);
      const total = d.hour * 60 + d.minute;
      const lo = this.minimum ? this.toMinutes(this.minimum) : null;
      const hi = this.maximum ? this.toMinutes(this.maximum) : null;
      if ((lo != null && total < lo) || (hi != null && total > hi)) {
        const range = rangeText(this.formatValue(this.minimum), this.formatValue(this.maximum));
        return { error: this.invalidLabel || `${gettext('Time outside allowed range')}: ${range}` };
      }
      if (total % this.parsedStep() !== 0) {
        return { error: this.invalidLabel || `${gettext('Time not on allowed step')}: ${this.precision}` };
      }
      return { value: toISOTime(d) };
    } catch {
      return {
        error: this.invalidLabel
          || withExample(gettext('Invalid time'), this.formatValue(nowISOTime(this.timeZone))),
      };
    }
  }

  accept(value: string) {
    this.value = value;
    show(this, this.formatted());
    clearError(this);
    this.valueChange.emit({ value });
  }

  private handleTextChange = (e: Event) => {
    // Inner textfield valueChange must not surface as this field's event.
    e.stopPropagation();
    commitText(this, (e as CustomEvent<{ value: string }>).detail?.value ?? '');
  };

  private handleTyping = (e: Event) =>
    checkTyping(this, (e as CustomEvent<{ value: string }>).detail?.value ?? '');

  private toMinutes(iso: string): number | null {
    const m = /^(\d{1,2}):(\d{1,2})$/.exec(iso);
    if (!m) return null;
    return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
  }

  private parsedStep(): number {
    const m = /^(\d{1,2}):(\d{1,2})$/.exec(this.precision || '');
    if (!m) return 1;
    return Math.max(1, parseInt(m[1], 10) * 60 + parseInt(m[2], 10));
  }

  render() {
    const openLabel = this.openLabel || gettext('Open time picker');
    const subText = this.error ? (this.errorText || this.liveError) : this.helpText;

    return (
      <Host class="block w-full" onKeyDown={(e: KeyboardEvent) => commitOnEnter(this, e)}>
        <material-textfield
          {...nativeHints(this.el)}
          variant={this.variant}
          label={this.label}
          value={this.display}
          placeholder={this.placeholder}
          disabled={this.disabled}
          required={this.required}
          readOnly={this.readOnly}
          helpText={!this.error ? this.helpText : undefined}
          errorText={subText}
          error={this.error}
          onValueChange={this.handleTextChange as unknown as (e: Event) => void}
          onValueInput={this.handleTyping as unknown as (e: Event) => void}
        >
          <slot name="help-link" slot="help-link" />
          <material-icon-button
            slot="trailing"
            size="s"
            variant="standard"
            icon="schedule"
            disabled={this.disabled}
            aria-label={openLabel}
            ariaHasPopup="dialog"
            onClick={this.openDialog}
            onMouseDown={this.suppressTriggerFocus}
          />
        </material-textfield>

        <input
          ref={this.setHiddenInputRef}
          type="hidden"
          name={this.name}
          value={this.value}
        />

        <material-dialog ref={this.setDialogRef} aria-label={gettext('Select time')}>
          <material-time-picker
            timeZone={this.timeZone}
            ref={this.setPickerRef}
            mode={this.effectiveMode()}
            precision={this.precision}
            minimum={this.minimum}
            maximum={this.maximum}
            okLabel={this.okLabel}
            cancelLabel={this.cancelLabel}
            onValueChange={this.handlePickerChange as unknown as (e: Event) => void}
            onPickerOk={this.handlePickerOk as unknown as (e: Event) => void}
            onPickerCancel={this.handlePickerCancel as unknown as (e: Event) => void}
          />
        </material-dialog>
      </Host>
    );
  }
}
