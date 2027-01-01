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
import {
  datetimeInputFormats,
  defaultDatetimeFormat,
  defaultTimeMode,
  gettext,
  rangeText,
  withExample,
  defaultDateInputFormat,
  defaultTimeFormat,
} from '../../utils/i18n';
import {
  TimeRule,
  currentISO,
  formatDate,
  fromISO,
  fromISODateTime,
  fromISOTime,
  inRange,
  parseDateTimeAny,
  todayISO,
  toISODateTime,
  withSeconds,
} from '../../utils/date-utils';
import { isServerRendered } from '../../utils/light-dom';
import { BlockedDates, blockedError } from '../../utils/blocked-dates';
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

export type MaterialDatetimeFieldVariant = 'filled' | 'outlined';
export type MaterialDatetimeFieldMode = '12' | '24';

interface MaterialCalendarLike extends HTMLElement {
  value: string;
  min: string;
  max: string;
}

interface MaterialTimePickerLike extends HTMLElement {
  value: string;
  view: 'dial' | 'input';
  setFocus(): Promise<void>;
}

interface MaterialDialogLike extends HTMLElement {
  show(): Promise<void> | void;
  close(returnValue?: string): Promise<void> | void;
}

interface MaterialTextfieldLike extends HTMLElement {
  shadowRoot: ShadowRoot | null;
}

// Composite datetime field: textfield + trailing event icon → adaptive
// material-dialog containing material-calendar and material-time-picker.
// A toggle in the dialog footer swaps between date and time views; the
// dialog body has a fixed min-height so the chrome doesn't jump.

@Component({
  tag: 'material-datetime-field',
  styleUrl: 'material-datetime-field.css',
  shadow: false,
})
export class MaterialDatetimeField {
  @Element() el!: HTMLElement;

  @Prop() variant: MaterialDatetimeFieldVariant = 'outlined';
  @Prop() name?: string;
  @Prop() label?: string;
  @Prop({ attribute: 'aria-label' }) ariaLabel: string | null = null;
  /** ISO `YYYY-MM-DDTHH:MM`, or with `:SS` if `precision` has seconds. Always the canonical form for form posts. */
  @Prop({ mutable: true, reflect: true }) value = '';

  /** Enable Today and Now in this IANA zone, UTC offset or "local" browser time. */
  @Prop() timeZone?: string;
  /** `'12'` or `'24'`. Defaults to the locale via Intl. */
  @Prop({ mutable: true, reflect: true }) mode?: MaterialDatetimeFieldMode;

  /** Earliest selectable date as `YYYY-MM-DD`. Empty = no lower bound. */
  @Prop() minDate = '';
  /** Latest selectable date as `YYYY-MM-DD`. Empty = no upper bound. */
  @Prop() maxDate = '';
  /** Dates that can't be chosen: an object, or its JSON in the attribute, such
   *  as `{"weekdays": [0, 6], "dates": {"2027-01-01": "New Year"}}`. */
  @Prop() blocked?: BlockedDates | string;
  /** Earliest time-of-day as `HH:MM`, applied to *every* day in range
   *  (business-hours semantics). Empty = no lower bound. */
  @Prop() minTime = '';
  /** Latest time-of-day as `HH:MM`, applied to *every* day in range. */
  @Prop() maxTime = '';
  /** Time step granularity as `HH:MM`. Default `00:01` allows any minute. With
   *  seconds (`00:00:01`) the field shows, takes and posts them too. */
  @Prop() precision = '00:01';

  @Prop() format = '';
  @Prop() inputFormats?: string[];
  @Prop({ reflect: true }) disabled = false;
  @Prop({ reflect: true }) required = false;
  @Prop({ reflect: true, attribute: 'readonly' }) readOnly = false;
  /** A button that empties the field, while there is something in it. */
  @Prop() clearable = false;
  @Prop() helpText?: string;
  @Prop() errorText?: string;
  @Prop({ mutable: true, reflect: true }) error = false;
  @Prop() placeholder?: string;

  @Prop() okLabel = '';
  @Prop() cancelLabel = '';
  @Prop() openLabel = '';
  @Prop() invalidLabel = '';
  @Prop() dateLabel = '';
  @Prop() timeLabel = '';

  @State() display = '';
  @State() pendingDate = '';
  @State() pendingTime = '';
  @State() liveError = '';
  /** Why OK has not closed the dialog. */
  @State() pendingError = '';
  @State() view: 'date' | 'time' = 'date';
  @State() typing = false;
  /** The window has no room for the dial, only for the fields. */
  @State() low = false;

  @Event() valueChange!: EventEmitter<{ value: string }>;

  private dialog?: MaterialDialogLike;
  private calendar?: MaterialCalendarLike;
  private picker?: MaterialTimePickerLike;
  private textfield?: MaterialTextfieldLike;
  private hiddenInput?: HTMLInputElement;

  private effectiveMode(): MaterialDatetimeFieldMode {
    return this.mode || defaultTimeMode();
  }

  private effectiveFormat(): string {
    const format = this.format || defaultDatetimeFormat(undefined, this.effectiveMode());
    return this.rule().seconds ? withSeconds(format) : format;
  }

  private effectiveInputFormats(): string[] {
    if (this.inputFormats?.length) return this.inputFormats;
    const list = datetimeInputFormats(undefined, this.effectiveMode());
    if (this.format && !list.includes(this.format)) list.unshift(this.format);
    return this.rule().seconds ? [...new Set([...list.map(withSeconds), ...list])] : list;
  }

  private rule() {
    return new TimeRule(this.precision, this.minTime, this.maxTime);
  }

  private initial = '';
  private stopReset?: () => void;

  connectedCallback() {
    this.onResize();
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

  @Listen('resize', { target: 'window' })
  onResize() {
    this.low = matchMedia('(max-height: 491px), (min-width: 600px) and (max-height: 603px)').matches;
  }

  componentWillLoad() {
    passFocus(this.el);
    if (isServerRendered(this.el)) this.low = false;
    this.initial = this.value;
    this.display = this.formatValue(this.value);
  }

  componentDidLoad() {
    this.onResize();
  }

  @Watch('value')
  onValueChange(next: string) {
    show(this, this.formatted());
    // A value from outside replaces the wrong text.
    if (this.liveError) clearError(this);
    if (this.hiddenInput) this.hiddenInput.value = next;
  }

  private formatValue(iso: string): string {
    const d = fromISODateTime(iso);
    if (!d) return '';
    try {
      // Seconds that came from the server are shown, even if none can be typed.
      const format = this.effectiveFormat();
      return formatDate(d.second ? withSeconds(format) : format, d);
    } catch {
      return '';
    }
  }

  /** Read current cursor position from the textfield's inner input —
   *  only meaningful when the input is the active element. */
  private cursorPos(): number | null {
    const input = this.textfield?.shadowRoot?.querySelector('input');
    if (!input) return null;
    const root = (input.getRootNode() as ShadowRoot);
    if (root.activeElement !== input) return null;
    return input.selectionStart ?? null;
  }

  /** Decide which view to open in based on the cursor's position relative
   *  to where the date portion of the formatted display ends. Falls back
   *  to 'date' when the textfield isn't focused (i.e. trigger click). */
  private viewFromCursor(): 'date' | 'time' {
    const pos = this.cursorPos();
    if (pos == null || !this.value) return 'date';
    const fmt = this.effectiveFormat();
    // Find the offset where the date specs end and time specs begin —
    // strftime tokens in `%[a-zA-Z%]` form. Walk the format string,
    // tracking the rendered length of each literal/spec.
    const d = fromISODateTime(this.value);
    if (!d) return 'date';
    let dateEnd = 0;
    let i = 0;
    let cursor = 0;
    while (i < fmt.length) {
      const ch = fmt[i];
      if (ch === '%' && i + 1 < fmt.length) {
        const spec = fmt[i + 1];
        const rendered = formatDate(`%${spec}`, d);
        if (spec === 'H' || spec === 'I' || spec === 'M' || spec === 'S' || spec === 'p') {
          // First time spec marks end of date portion.
          break;
        }
        cursor += rendered.length;
        dateEnd = cursor;
        i += 2;
      } else {
        cursor += 1;
        // Don't advance dateEnd past trailing literals after last date spec —
        // they'll get pulled in below if a time spec hasn't yet appeared.
        dateEnd = cursor;
        i += 1;
      }
    }
    return pos > dateEnd ? 'time' : 'date';
  }

  private openDialog = (e?: Event) => {
    e?.stopPropagation();
    if (this.disabled || this.readOnly) return;

    this.view = this.viewFromCursor();
    this.typing = false;
    if (fromISODateTime(this.value)) this.setPending(this.value);
    else this.pickNow();
    // After the render: the dialog focuses the first control it finds.
    requestAnimationFrame(() => this.dialog?.show());
  };

  private setPending(iso: string) {
    this.pendingError = '';
    this.pendingDate = iso.slice(0, 10);
    this.pendingTime = this.rule().seconds ? iso.slice(11) : iso.slice(11, 16);
    if (this.calendar) {
      this.calendar.min = this.minDate;
      this.calendar.max = this.maxDate;
      this.calendar.value = this.pendingDate;
    }
    if (this.picker) this.picker.value = this.pendingTime.slice(0, 5);
  }

  private pickNow = () => {
    const now = currentISO(this.timeZone);
    this.setPending(now.slice(0, 11) + this.rule().snapped(now.slice(11)));
    if (this.view === 'time') this.picker?.setFocus();
  };

  private suppressTriggerFocus = (e: MouseEvent) => {
    e.preventDefault();
  };

  private toggleView = () => {
    this.view = this.view === 'date' ? 'time' : 'date';
  };

  private toggleTyping = () => {
    this.typing = !this.typing;
  };

  private confirm = () => {
    const wrong = this.picker?.shadowRoot?.querySelector<HTMLElement>('[aria-invalid]');
    if (wrong) {
      this.view = 'time';
      // After the render: the time may have been hidden.
      requestAnimationFrame(() => wrong.focus());
      return;
    }
    const iso = `${this.pendingDate}T${this.pendingTime}`;
    const error = this.wrong(iso);
    if (error) {
      const day = this.pendingDate;
      this.view = day && inRange(day, this.minDate, this.maxDate) && !blockedError(this.blocked, day, day) ? 'time' : 'date';
      this.pendingError = error;
      return;
    }
    this.accept(iso);
    this.dialog?.close('ok');
  };

  /** "01.12.2026 – 31.12.2026, 09:00 – 18:00, 00:15" */
  private limits(): string {
    const day = (iso?: string) => iso && formatDate(defaultDateInputFormat(), fromISO(iso)!);
    const time = (iso?: string) =>
      iso && formatDate(defaultTimeFormat(undefined, this.effectiveMode()), fromISOTime(iso)!);
    return [
      rangeText(day(this.minDate), day(this.maxDate)),
      rangeText(time(this.minTime), time(this.maxTime)),
      this.rule().step > (this.rule().seconds ? 1 : 60) && this.precision,
    ].filter(Boolean).join(', ');
  }

  private rangeError(): string {
    return this.invalidLabel || `${gettext('Datetime outside allowed range')}: ${this.limits()}`;
  }

  /** Why a value can't be taken. */
  private wrong(iso: string): string {
    if (!this.validateISO(iso)) return this.rangeError();
    const day = iso.slice(0, 10);
    const error = blockedError(this.blocked, day, formatDate(defaultDateInputFormat(), fromISO(day)!));
    return error && (this.invalidLabel || error);
  }

  private validateISO(iso: string): boolean {
    if (!fromISODateTime(iso) || !inRange(iso.slice(0, 10), this.minDate, this.maxDate)) return false;
    const time = iso.slice(11);
    return this.rule().inRange(time) && this.rule().onStep(time);
  }

  private setDialogRef = (el?: HTMLElement) => {
    this.dialog = el as MaterialDialogLike | undefined;
  };

  private setCalendarRef = (el?: HTMLElement) => {
    if (!el) return;
    this.calendar = el as MaterialCalendarLike;
    this.calendar.min = this.minDate;
    this.calendar.max = this.maxDate;
    this.calendar.value = this.pendingDate || (this.value ? this.value.slice(0, 10) : '');
  };

  private setPickerRef = (el?: HTMLElement) => {
    if (!el) return;
    this.picker = el as MaterialTimePickerLike;
    this.picker.value = (this.pendingTime || this.value.slice(11)).slice(0, 5);
  };

  private setTextfieldRef = (el?: unknown) => {
    this.textfield = el as MaterialTextfieldLike | undefined;
  };

  private setHiddenInputRef = (el?: HTMLInputElement) => {
    this.hiddenInput = el;
  };

  private handleCalendarSelect = (e: Event) => {
    // Keep the inner calendar's dateSelect from leaking to consumers.
    e.stopPropagation();
    const detail = (e as CustomEvent<{ value: string }>).detail;
    this.pendingDate = detail?.value ?? '';
    this.pendingError = '';
  };

  private handleTimeChange = (e: Event) => {
    // Inner time-picker valueChange must not surface as this field's event.
    e.stopPropagation();
    const detail = (e as CustomEvent<{ value: string }>).detail;
    this.pendingTime = this.rule().picked(detail?.value ?? '', this.pendingTime);
    this.pendingError = '';
  };

  formatted() {
    return this.formatValue(this.value);
  }

  read(text: string) {
    try {
      const d = parseDateTimeAny(this.effectiveInputFormats(), text);
      const { seconds } = this.rule();
      if (d.second && !seconds) {
        return { error: this.invalidLabel || gettext('Enter the time without seconds') };
      }
      const value = toISODateTime(d, seconds);
      const error = this.wrong(value);
      return error ? { error } : { value };
    } catch {
      return {
        error: this.invalidLabel
          || withExample(gettext('Invalid datetime'), this.formatValue(currentISO(this.timeZone))),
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

  render() {
    const okLabel = this.okLabel || gettext('OK');
    const cancelLabel = this.cancelLabel || gettext('Cancel');
    const openLabel = this.openLabel || gettext('Open date and time picker');
    const dateLabel = this.dateLabel || gettext('Pick date');
    const timeLabel = this.timeLabel || gettext('Pick time');
    const subText = this.error ? (this.errorText || this.liveError) : this.helpText;
    const isDate = this.view === 'date';

    return (
      <Host class="block w-full" onKeyDown={(e: KeyboardEvent) => commitOnEnter(this, e)}>
        <material-textfield
          {...nativeHints(this.el)}
          ref={this.setTextfieldRef}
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
          onValueChange={this.handleTextChange as unknown as (e: Event) => void}
          onValueInput={this.handleTyping as unknown as (e: Event) => void}
        >
          <slot name="help-link" slot="help-link" />
          <material-icon-button
            slot="trailing"
            size="s"
            variant="standard"
            icon="event"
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

        <material-dialog
          ref={this.setDialogRef}
          variant="adaptive"
          aria-label={isDate ? gettext('Select date') : gettext('Select time')}
        >
          <div class="dtf__body">
            <material-calendar
              timeZone={this.timeZone}
              ref={this.setCalendarRef}
              hidden={!isDate}
              min={this.minDate}
              max={this.maxDate}
              blocked={this.blocked}
              onDateSelect={this.handleCalendarSelect as unknown as (e: Event) => void}
            />
            <material-time-picker
              timeZone={this.timeZone}
              ref={this.setPickerRef}
              hidden={isDate}
              mode={this.effectiveMode()}
              {...this.rule().picker}
              view={this.typing || this.low ? 'input' : 'dial'}
              hide-actions
              onValueChange={this.handleTimeChange as unknown as (e: Event) => void}
            />
          </div>
          {this.pendingError && <p class="md-picker-error" role="alert">{this.pendingError}</p>}

          <div slot="actions" class="dtf__actions">
            <material-icon-button
              size="s"
              variant="standard"
              icon={isDate ? 'schedule' : 'event'}
              aria-label={isDate ? timeLabel : dateLabel}
              onClick={this.toggleView}
            />
            {!isDate && !this.low && (
              <material-icon-button
                size="s"
                variant="standard"
                icon={this.typing ? 'schedule' : 'keyboard'}
                aria-label={this.typing ? gettext('Toggle dial picker') : gettext('Toggle input picker')}
                onClick={this.toggleTyping}
              />
            )}
            <span class="dtf__actions-spacer" />
            {this.timeZone && (
              <material-button
                type="button"
                variant="text"
                label={gettext('Now')}
                disabled={!inRange(todayISO(this.timeZone), this.minDate, this.maxDate)}
                onClick={this.pickNow}
              />
            )}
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
              onClick={this.confirm}
            />
          </div>
        </material-dialog>
      </Host>
    );
  }
}
