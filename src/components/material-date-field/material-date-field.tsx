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
  dateInputFormats,
  defaultDateInputFormat,
  gettext,
  rangeText,
  withExample,
} from '../../utils/i18n';
import { trackAnchored } from '../../utils/anchor-position';
import {
  formatDate,
  fromISO,
  inRange,
  parseDateTimeAny,
  toISO,
  todayISO,
} from '../../utils/date-utils';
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

export type MaterialDateFieldVariant = 'filled' | 'outlined';

interface MaterialCalendarLike extends HTMLElement {
  value: string;
}

interface MaterialDialogLike extends HTMLElement {
  show(): Promise<void> | void;
  close(returnValue?: string): Promise<void> | void;
}

// MD3 date field — text-field with a trailing calendar trigger.
//
// Two picker surfaces (spec: date picker variants):
//   - docked — dropdown calendar anchored just below the field; clicking a
//     date commits and closes (spec recommends it for medium/expanded
//     windows, near AND distant dates, since typing stays available);
//   - modal  — adaptive material-dialog with OK/Cancel.
// `picker="auto"` (default) docks on ≥600px viewports and goes modal on
// compact ones.
//
// Light DOM, so a hidden <input name="…" type="hidden" value="ISO"> can ride
// along with a surrounding <form> the same way material-file-field does.

@Component({
  tag: 'material-date-field',
  styleUrl: 'material-date-field.css',
  shadow: false,
})
export class MaterialDateField {
  @Element() el!: HTMLElement;

  @Prop() variant: MaterialDateFieldVariant = 'outlined';
  @Prop() name?: string;
  @Prop() label?: string;
  @Prop({ attribute: 'aria-label' }) ariaLabel: string | null = null;
  /** ISO `YYYY-MM-DD`. Always the canonical form for form posts. */
  @Prop({ mutable: true, reflect: true }) value = '';

  /** Enable current date shortcuts in this IANA zone, UTC offset or "local" browser time. */
  @Prop() timeZone?: string;
  @Prop() min = '';
  @Prop() max = '';
  /** Dates that can't be chosen: an object, or its JSON in the attribute, such
   *  as `{"weekdays": [0, 6], "dates": {"2027-01-01": "New Year"}}`. */
  @Prop() blocked?: BlockedDates | string;
  /** strftime-style display format used when rendering `value` back into
   *  the textfield. Defaults to Django's `DATE_INPUT_FORMATS[0]` or a
   *  locale-derived one. Manual entry is more permissive — see
   *  `inputFormats`. */
  @Prop() format = '';
  /** Override the list of formats accepted on manual entry. Defaults to
   *  Django's full `DATE_INPUT_FORMATS` list (or `[format]` when Django's
   *  jsi18n catalog is not loaded). The lenient parser accepts mixed
   *  separators, 1- or 2-digit day/month, 2-digit years (00–68 → 20xx,
   *  69–99 → 19xx), and month names regardless. */
  @Prop() inputFormats?: string[];
  @Prop({ reflect: true }) disabled = false;
  @Prop({ reflect: true }) required = false;
  @Prop({ reflect: true, attribute: 'readonly' }) readOnly = false;
  /** A button that empties the field, while there is something in it. */
  @Prop() clearable = false;

  /** Picker surface: docked dropdown, modal dialog, or auto by viewport. */
  @Prop() picker: 'auto' | 'docked' | 'modal' = 'auto';
  @Prop() helpText?: string;
  @Prop() errorText?: string;
  @Prop({ mutable: true, reflect: true }) error = false;
  @Prop() placeholder?: string;

  /** Override label for OK action. Defaults to `gettext('OK')`. */
  @Prop() okLabel = '';
  /** Override label for Cancel action. Defaults to `gettext('Cancel')`. */
  @Prop() cancelLabel = '';
  /** Override dialog headline. Defaults to `gettext('Select date')`. */
  @Prop() headline = '';
  /** Override aria-label of the trailing trigger. Defaults to
   *  `gettext('Open calendar')`. */
  @Prop() openLabel = '';
  /** Override the error message shown when manual entry fails to parse.
   *  Defaults to `gettext('Invalid date')`. */
  @Prop() invalidLabel = '';

  /** Local copy of the visible (formatted) text shown in the textfield. */
  @State() display = '';
  /** Whatever the calendar currently has selected while the dialog is open. */
  @State() pending = '';
  /** Whether the dropdown is open. */
  @State() docked = false;
  /** Why OK has not closed the dialog. */
  @State() pendingError = '';
  /** Last error message, if any (used for textfield supportingText). */
  @State() liveError = '';

  @Event() valueChange!: EventEmitter<{ value: string }>;

  private dialog?: MaterialDialogLike;
  private calendar?: MaterialCalendarLike;
  private hiddenInput?: HTMLInputElement;
  private popupEl?: HTMLElement;
  private dockedCalendar?: MaterialCalendarLike;
  private textfieldEl?: HTMLElement;
  private stopTracking?: () => void;
  private effectiveFormat(): string {
    return this.format || defaultDateInputFormat();
  }

  private effectiveInputFormats(): string[] {
    if (this.inputFormats?.length) return this.inputFormats;
    const list = dateInputFormats();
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
    this.closeDocked();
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
    const d = fromISO(iso);
    if (!d) return '';
    try {
      return formatDate(this.effectiveFormat(), d);
    } catch {
      return '';
    }
  }

  private isDocked(): boolean {
    if (this.picker === 'docked') return true;
    if (this.picker === 'modal') return false;
    return typeof window !== 'undefined'
      && window.matchMedia('(min-width: 600px)').matches;
  }

  private openDialog = (e?: MouseEvent) => {
    e?.stopPropagation();
    if (this.disabled || this.readOnly) return;
    this.pending = this.value || todayISO(this.timeZone);
    this.pendingError = '';
    if (this.isDocked()) {
      this.openDocked();
      // A click without the pointer: the keyboard goes on in the calendar.
      if (e?.detail === 0) requestAnimationFrame(() => this.dayEl()?.focus());
      return;
    }
    if (this.calendar) this.calendar.value = this.pending;
    this.dialog?.show();
  };

  // --- docked dropdown -------------------------------------------------------

  private openDocked() {
    const popup = this.popupEl;
    const anchor = this.textfieldEl;
    if (!popup || !anchor || popup.matches(':popover-open')) return;
    if (this.dockedCalendar) this.dockedCalendar.value = this.value || '';
    popup.showPopover();
    this.docked = true;
    this.stopTracking = trackAnchored(popup, anchor, {
      placement: 'bottom-start',
      offset: 4,
    });
    document.addEventListener('pointerdown', this.onDocPointerDown, true);
    document.addEventListener('keydown', this.onDocKeyDown, true);
  }

  private closeDocked = () => {
    const popup = this.popupEl;
    if (!popup || !popup.matches(':popover-open')) return;
    if (popup.matches(':focus-within')) {
      this.el.querySelector('material-icon-button')?.shadowRoot?.querySelector('button')?.focus();
    }
    popup.hidePopover();
    this.docked = false;
    this.stopTracking?.();
    this.stopTracking = undefined;
    document.removeEventListener('pointerdown', this.onDocPointerDown, true);
    document.removeEventListener('keydown', this.onDocKeyDown, true);
  };

  private dayEl() {
    return (this.dockedCalendar as HTMLElement | undefined)
      ?.shadowRoot?.querySelector<HTMLElement>('.cal__day[tabindex="0"]');
  }

  private onDocPointerDown = (e: PointerEvent) => {
    if (!this.el.contains(e.target as Node)) this.closeDocked();
  };

  private onDocKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      // Not for the dialog that the field may stand in.
      e.preventDefault();
      e.stopPropagation();
      this.closeDocked();
    }
  };

  private handleDockedSelect = (e: Event) => {
    e.stopPropagation();
    const detail = (e as CustomEvent<{ value: string }>).detail;
    const iso = detail?.value ?? '';
    if (!iso) return;
    // Docked pattern: picking a date commits and closes — no OK/Cancel.
    this.accept(iso);
    this.closeDocked();
  };

  // Prevent the trigger from taking focus on mouse press. Without this the
  // textfield's :focus-within fires for a few ms before showModal() pulls
  // focus into the dialog, which makes the label float up then snap back.
  // Keyboard users (Tab + Enter) are unaffected — they still focus the button.
  private suppressTriggerFocus = (e: MouseEvent) => {
    e.preventDefault();
  };

  private confirm = () => {
    this.pendingError = this.wrong(this.pending);
    if (this.pendingError) return;
    if (this.pending) this.accept(this.pending);
    this.dialog?.close('ok');
  };

  /** Why a date can't be taken. */
  private wrong(iso: string): string {
    if (!inRange(iso, this.min, this.max)) return this.rangeError();
    const error = blockedError(this.blocked, iso, this.formatValue(iso));
    return error && (this.invalidLabel || error);
  }

  private rangeError(): string {
    const range = rangeText(this.formatValue(this.min), this.formatValue(this.max));
    return this.invalidLabel || `${gettext('Date outside allowed range')}: ${range}`;
  }

  private setDialogRef = (el?: HTMLElement) => {
    this.dialog = el as MaterialDialogLike | undefined;
  };

  private setCalendarRef = (el?: HTMLElement) => {
    if (!el) return;
    this.calendar = el as MaterialCalendarLike;
    this.calendar.value = this.pending || this.value || '';
  };

  private setHiddenInputRef = (el?: HTMLInputElement) => {
    this.hiddenInput = el;
  };

  private handleCalendarSelect = (e: Event) => {
    // Keep the inner calendar's dateSelect from leaking to consumers.
    e.stopPropagation();
    const detail = (e as CustomEvent<{ value: string }>).detail;
    this.pending = detail?.value ?? '';
    this.pendingError = '';
  };

  formatted() {
    return this.formatValue(this.value);
  }

  read(text: string) {
    try {
      const value = toISO(parseDateTimeAny(this.effectiveInputFormats(), text));
      // Typed entry must respect min/max the same way the calendar does.
      const error = this.wrong(value);
      return error ? { error } : { value };
    } catch {
      return {
        error: this.invalidLabel
          || withExample(gettext('Invalid date'), this.formatValue(todayISO(this.timeZone))),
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
    // The inner textfield's own valueChange bubbles through this light-DOM
    // host; stop it so consumers only see this field's canonical event.
    e.stopPropagation();
    commitText(this, (e as CustomEvent<{ value: string }>).detail?.value ?? '');
  };

  private handleTyping = (e: Event) =>
    checkTyping(this, (e as CustomEvent<{ value: string }>).detail?.value ?? '');

  render() {
    const okLabel = this.okLabel || gettext('OK');
    const cancelLabel = this.cancelLabel || gettext('Cancel');
    const headline = this.headline || gettext('Select date');
    const openLabel = this.openLabel || gettext('Open calendar');
    const subText = this.error ? (this.errorText || this.liveError) : this.helpText;

    return (
      <Host class="block w-full" onKeyDown={(e: KeyboardEvent) => commitOnEnter(this, e)}>
        <material-textfield
          {...nativeHints(this.el)}
          ref={(el) => (this.textfieldEl = el as HTMLElement)}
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
            icon="calendar_month"
            disabled={this.disabled}
            aria-label={openLabel}
            ariaHasPopup="dialog"
            ariaExpanded={this.docked ? 'true' : 'false'}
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

        {/* Docked dropdown (spec: calendar appears just below the field). */}
        <div
          class="date-popup md-popup"
          role="dialog"
          aria-label={headline}
          popover="manual"
          ref={(el) => (this.popupEl = el)}
        >
          <material-calendar
            timeZone={this.timeZone}
            ref={(el) => {
              this.dockedCalendar = el as MaterialCalendarLike;
            }}
            min={this.min}
            max={this.max}
            blocked={this.blocked}
            onDateSelect={this.handleDockedSelect as unknown as (e: Event) => void}
          />
        </div>

        <material-dialog
          ref={this.setDialogRef}
          variant="adaptive"
          headline={headline}
        >
          <material-calendar
            timeZone={this.timeZone}
            ref={this.setCalendarRef}
            min={this.min}
            max={this.max}
            blocked={this.blocked}
            onDateSelect={this.handleCalendarSelect as unknown as (e: Event) => void}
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
              onClick={this.confirm}
            />
          </div>
        </material-dialog>
      </Host>
    );
  }
}
