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
  h,
} from '@stencil/core';
import { isHelpLinkEvent, nativeHints } from '../../utils/field';
import { BlockedDates, blockedError } from '../../utils/blocked-dates';
import { defaultDateInputFormat, gettext, rangeText } from '../../utils/i18n';
import { formatDate, fromISO, inRange } from '../../utils/date-utils';
import { passFocus } from '../../utils/focus';
import { Live } from '../../utils/live';
import { shouldFocusInvalid } from '../../utils/native-validation';
import { inTextfield, onFormReset } from '../../utils/text-entry';

export type MaterialDateRangeFieldVariant = 'filled' | 'outlined';

interface MaterialCalendarRangeLike extends HTMLElement {
  startValue: string;
  endValue: string;
  displayMonth: string;
}

export interface DateRangePreset {
  label: string;
  /** ISO `YYYY-MM-DD`. */
  start: string;
  end: string;
}

interface MaterialDialogLike extends HTMLElement {
  show(): Promise<void> | void;
  close(returnValue?: string): Promise<void> | void;
}

// MD3 date range field — a read-only text field showing "start – end" that
// opens a modal material-dialog with a range-mode material-calendar.
//
// Light DOM (like material-date-field), so the two hidden ISO inputs ride
// along with the surrounding <form>: `start-name` / `end-name` map onto the
// usual Django pair (date_from / date_to). The trigger is read-only by
// design — for manual typing use two material-date-fields instead; a single
// free-text range is ambiguous to parse in every locale.

@Component({
  tag: 'material-date-range-field',
  styleUrl: 'material-date-range-field.css',
  shadow: false,
})
export class MaterialDateRangeField {
  @Element() el!: HTMLElement;

  @Prop() variant: MaterialDateRangeFieldVariant = 'outlined';
  @Prop() label?: string;
  @Prop({ attribute: 'aria-label' }) ariaLabel: string | null = null;
  @Prop() placeholder?: string;

  /** Range start, ISO `YYYY-MM-DD`. */
  @Prop({ mutable: true, reflect: true, attribute: 'start-value' }) startValue = '';
  /** Range end, ISO `YYYY-MM-DD`. */
  @Prop({ mutable: true, reflect: true, attribute: 'end-value' }) endValue = '';

  /** Form name for the start date's hidden input (e.g. `date_from`). */
  @Prop({ attribute: 'start-name' }) startName?: string;
  /** Form name for the end date's hidden input (e.g. `date_to`). */
  @Prop({ attribute: 'end-name' }) endName?: string;

  @Prop() min = '';
  @Prop() max = '';
  /** Dates that can't be chosen: an object, or its JSON in the attribute, such
   *  as `{"weekdays": [0, 6], "dates": {"2027-01-01": "New Year"}}`. The range
   *  can go over them, it only can't start or end there. */
  @Prop() blocked?: BlockedDates | string;
  /** Periods to choose with one click, such as the last quarter: a list of
   *  `{label, start, end}`, or its JSON in the attribute. */
  @Prop() presets?: DateRangePreset[] | string;

  /** strftime-style display format, like material-date-field. */
  @Prop() format = '';

  @Prop({ mutable: true, reflect: true }) disabled = false;
  @Prop({ reflect: true }) required = false;
  @Prop({ reflect: true, attribute: 'readonly' }) readOnly = false;
  @Prop() helpText?: string;
  @Prop() errorText?: string;
  @Prop({ mutable: true, reflect: true }) error = false;
  @Prop() clearable = false;

  @Prop() headline = '';
  @Prop() okLabel = '';
  @Prop() cancelLabel = '';
  @Prop() openLabel = '';
  @Prop() clearLabel = '';

  /** Calendar selection while the dialog is open — committed on OK only. */
  @State() pendingStart = '';
  @State() pendingEnd = '';
  @State() liveError = '';
  /** The dates of a chosen period. */
  @State() private announced = '';
  /** Why OK has not closed the dialog. */
  @State() pendingError = '';

  @Event() valueChange!: EventEmitter<{ start: string; end: string }>;

  private dialog?: MaterialDialogLike;
  private calendar?: MaterialCalendarRangeLike;

  private effectiveFormat(): string {
    return this.format || defaultDateInputFormat();
  }

  private formatValue(iso: string): string {
    const d = fromISO(iso);
    if (!d) return '';
    try {
      return formatDate(this.effectiveFormat(), d);
    } catch {
      return '';
    }
  }

  private display(): string {
    const start = this.formatValue(this.startValue);
    const end = this.formatValue(this.endValue);
    if (!start && !end) return '';
    return `${start || '…'} – ${end || '…'}`;
  }

  private openDialog = (e?: Event) => {
    e?.stopPropagation();
    if (this.disabled || this.readOnly) return;
    this.announced = '';
    this.pendingStart = this.startValue;
    this.pendingEnd = this.endValue;
    this.pendingError = '';
    if (this.calendar) {
      this.calendar.startValue = this.pendingStart;
      this.calendar.endValue = this.pendingEnd;
    }
    this.dialog?.show();
  };

  // See material-date-field: keep the mouse press from focusing the readonly
  // textfield for a frame before the dialog steals focus.
  private suppressTriggerFocus = (e: MouseEvent) => {
    e.preventDefault();
  };

  private handleFieldClick = (e: MouseEvent) => {
    if (isHelpLinkEvent(e)) return;
    const path = e.composedPath();
    if (path.some((n) => n instanceof HTMLElement && (n as HTMLElement).tagName === 'MATERIAL-ICON-BUTTON')) {
      return;
    }
    this.openDialog(e);
  };

  private handleRangeSelect = (e: Event) => {
    e.stopPropagation();
    const detail = (e as CustomEvent<{ start: string; end: string }>).detail;
    this.pendingStart = detail?.start ?? '';
    this.pendingEnd = detail?.end ?? '';
    this.pendingError = '';
  };

  private confirm = () => {
    if (!this.pendingStart || !this.pendingEnd) return;
    this.pendingError = this.wrong(this.pendingStart) || this.wrong(this.pendingEnd);
    if (this.pendingError) return;
    this.startValue = this.pendingStart;
    this.endValue = this.pendingEnd;
    this.error = false;
    this.liveError = '';
    this.valueChange.emit({ start: this.startValue, end: this.endValue });
    this.dialog?.close('ok');
  };

  /** Why the range can't start or end on a date. */
  private wrong(iso: string): string {
    if (!inRange(iso, this.min, this.max)) {
      const range = rangeText(this.formatValue(this.min), this.formatValue(this.max));
      return `${gettext('Date outside allowed range')}: ${range}`;
    }
    return blockedError(this.blocked, iso, this.formatValue(iso));
  }

  private presetList(): DateRangePreset[] {
    let list: unknown = this.presets;
    if (typeof list === 'string' && list) {
      try { list = JSON.parse(list); } catch { console.warn('presets: this is no JSON', list); }
    }
    return Array.isArray(list)
      ? list.filter((p) => p && fromISO(p.start) && fromISO(p.end) && p.start <= p.end) : [];
  }

  /** As if both days were picked: OK takes them. */
  private pickPreset({ start, end }: DateRangePreset) {
    this.pendingStart = start;
    this.pendingEnd = end;
    this.announced = `${this.formatValue(start)} – ${this.formatValue(end)}`;
    this.pendingError = '';
    if (!this.calendar) return;
    this.calendar.startValue = start;
    this.calendar.endValue = end;
    this.calendar.displayMonth = start.slice(0, 7);
  }

  private clear = (e?: Event) => {
    e?.stopPropagation();
    if (this.disabled || this.readOnly) return;
    if (!this.startValue && !this.endValue) return;
    this.startValue = '';
    this.endValue = '';
    this.valueChange.emit({ start: '', end: '' });
  };

  private setDialogRef = (el?: HTMLElement) => {
    this.dialog = el as MaterialDialogLike | undefined;
  };

  private setCalendarRef = (el?: HTMLElement) => {
    if (!el) return;
    this.calendar = el as MaterialCalendarRangeLike;
    this.calendar.startValue = this.pendingStart || this.startValue;
    this.calendar.endValue = this.pendingEnd || this.endValue;
  };

  private initial = ['', ''];
  private stopReset?: () => void;

  connectedCallback() {
    this.stopReset = onFormReset(this.el, () => {
      [this.startValue, this.endValue] = this.initial;
      this.error = false;
      this.liveError = '';
    });
  }

  disconnectedCallback() {
    this.stopReset?.();
  }

  // The text cannot be typed, so Enter does not send the form either.
  private handleKeyDown = (e: KeyboardEvent) => {
    const key = e.key === ' ' || e.key === 'ArrowDown' ? 'Enter' : e.key;
    if (key !== 'Enter' || !inTextfield(this.el, e) || this.disabled || this.readOnly) return;
    e.preventDefault();
    this.openDialog();
  };

  private handleMissing = (e: Event) => {
    e.preventDefault();
    this.error = true;
    this.liveError = (e.target as HTMLInputElement).validationMessage;
    if (shouldFocusInvalid(this.el)) this.el.focus();
  };

  componentWillLoad() {
    passFocus(this.el);
    this.initial = [this.startValue, this.endValue];
  }

  render() {
    const okLabel = this.okLabel || gettext('OK');
    const cancelLabel = this.cancelLabel || gettext('Cancel');
    const headline = this.headline || gettext('Select dates');
    const openLabel = this.openLabel || gettext('Open calendar');
    const clearLabel = this.clearLabel || gettext('Clear selection');
    const showClear = this.clearable && !!(this.startValue || this.endValue)
      && !this.disabled && !this.readOnly;
    // Both dates picked → OK commits; otherwise it is a no-op close.
    const presets = this.presetList();
    const okDisabled = !this.pendingStart || !this.pendingEnd;

    return (
      <Host class="block w-full" onKeyDown={this.handleKeyDown}>
        <material-textfield
          {...nativeHints(this.el)}
          variant={this.variant}
          label={this.label}
          value={this.display()}
          placeholder={this.placeholder}
          disabled={this.disabled}
          required={this.required}
          readOnly={true}
          helpText={!this.error ? this.helpText : undefined}
          errorText={this.errorText || this.liveError}
          error={this.error}
          onClick={this.handleFieldClick as unknown as (e: MouseEvent) => void}
        >
          <slot name="help-link" slot="help-link" />
          {showClear && (
            <material-icon-button
              slot="trailing"
              size="s"
              variant="standard"
              icon="close"
              aria-label={clearLabel}
              onClick={this.clear}
              onMouseDown={this.suppressTriggerFocus}
            />
          )}
          <material-icon-button
            slot="trailing"
            size="s"
            variant="standard"
            icon="date_range"
            disabled={this.disabled}
            aria-label={openLabel}
            ariaHasPopup="dialog"
            onClick={this.openDialog}
            onMouseDown={this.suppressTriggerFocus}
          />
        </material-textfield>

        {this.startName && (
          <input type="hidden" name={this.startName} value={this.startValue} />
        )}
        {this.endName && (
          <input type="hidden" name={this.endName} value={this.endValue} />
        )}

        {/* A readonly control is never missing for the browser. */}
        {this.required && !this.readOnly && (
          <input
            hidden
            required
            disabled={this.disabled}
            value={this.startValue && this.endValue}
            onInvalid={this.handleMissing}
          />
        )}

        <material-dialog
          ref={this.setDialogRef}
          variant="adaptive"
          headline={headline}
        >
          {presets.length > 0 && (
            <div class="md-date-presets" role="group" aria-label={gettext('Periods')}>
              {presets.map((preset) => {
                const wrong = this.wrong(preset.start) || this.wrong(preset.end);
                const chosen = preset.start === this.pendingStart && preset.end === this.pendingEnd;
                return (
                  <material-button
                    type="button"
                    size="xs"
                    variant={chosen ? 'filled' : 'tonal'}
                    label={preset.label}
                    title={wrong || undefined}
                    disabled={!!wrong}
                    onClick={() => this.pickPreset(preset)}
                  />
                );
              })}
              <Live text={this.announced} />
            </div>
          )}
          {/* displayMonth is deliberately NOT bound — the calendar seeds it
              from startValue and re-snaps via its own watcher; binding it
              here would clobber in-dialog month navigation on re-render. */}
          <material-calendar
            ref={this.setCalendarRef}
            range={true}
            min={this.min}
            max={this.max}
            blocked={this.blocked}
            onRangeSelect={this.handleRangeSelect as unknown as (e: Event) => void}
          />
          {this.pendingError && <p class="md-picker-error" role="alert">{this.pendingError}</p>}
          <div slot="actions">
            {/* type="button": this component renders into light DOM
                (shadow: false), so when the field sits inside a consumer's
                <form> these buttons would otherwise associate with it and
                submit it (material-button now defaults to type="submit"). */}
            <material-button
              type="button"
              variant="text"
              label={cancelLabel}
              data-dialog-close
            />
            <material-button
              type="button"
              variant="filled"
              label={okLabel}
              disabled={okDisabled}
              onClick={this.confirm}
            />
          </div>
        </material-dialog>
      </Host>
    );
  }
}
