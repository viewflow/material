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
  h,
} from '@stencil/core';
import { nowISOTime } from '../../utils/date-utils';
import { markTabbed } from '../../utils/field';
import { defaultTimeMode, gettext } from '../../utils/i18n';
import { isServerRendered } from '../../utils/light-dom';
import { Ripple } from '../../utils/ripple';

export type MaterialTimePickerMode = '12' | '24';
export type MaterialTimePickerView = 'dial' | 'input';

type Part = 'hour' | 'minute';

/** A number on the dial. */
interface Mark {
  text: string;
  name: string;
  /** Degrees clockwise from the top. */
  turn: number;
  /** The time it picks; null when the limits rule it out. */
  time: number | null;
}

// Times are minutes since midnight in here, and ISO outside.
const NOON = 12 * 60;
const DAY = 24 * 60;

const TAB_STOP = '.mark[tabindex="0"]';

/** Google's modal time picker: a dial and a keyboard input to switch between.
 *  With `hide-actions` it comes without the container, for a place that has
 *  one. */
@Component({
  tag: 'material-time-picker',
  styleUrl: 'material-time-picker.css',
  shadow: true,
})
export class MaterialTimePicker {
  @Element() el!: HTMLElement;

  /** Selected time as ISO 24h `HH:MM`. Starts at the current time when empty,
   *  and moves to the nearest one that `precision` and the limits allow. */
  @Prop({ mutable: true, reflect: true }) value = '';

  /** Enable current time shortcuts in this IANA zone, UTC offset or "local" browser time. */
  @Prop() timeZone?: string;

  /** `'12'` (AM/PM) or `'24'`. Anything else picks what the locale prefers. */
  @Prop({ mutable: true, reflect: true }) mode: MaterialTimePickerMode = '24';

  /** Active view inside the picker. Toggled by the keyboard/clock icon. */
  @Prop({ mutable: true, reflect: true }) view: MaterialTimePickerView = 'dial';

  /** Leave out Cancel, OK and the container around the picker, for a form or a
   *  dialog that has its own. The button that switches the view stays, and so
   *  does the dial in a low window, where otherwise only the fields fit. */
  @Prop() hideActions = false;

  /** Override locale for default-mode resolution. */
  @Prop() locale = '';

  /** Granularity of selectable times as `HH:MM`. Default `00:01` allows any
   *  minute. `00:15` snaps to quarters; `01:00` only allows on-the-hour. */
  @Prop() precision = '00:01';

  /** Earliest selectable time as `HH:MM`. Empty = no lower bound. */
  @Prop() minimum = '';

  /** Latest selectable time as `HH:MM`. Empty = no upper bound. */
  @Prop() maximum = '';

  @Prop() okLabel = '';
  @Prop() cancelLabel = '';

  @State() editing: Part = 'hour';
  /** Text being typed into the fields, until it is left as a time. */
  @State() typed: { [part in Part]?: { text: string; wrong: boolean } } = {};
  /** Index of the number on the dial that Tab goes to, when it is not the one
   *  next to the hand. */
  @State() stop?: number;
  /** The window has no room for the dial, neither below the fields nor beside
   *  them. As in Compose, nothing offers it then. */
  @State() low = false;

  @Event() valueChange!: EventEmitter<{ value: string }>;
  @Event() viewChange!: EventEmitter<{ view: MaterialTimePickerView }>;
  @Event() pickerCancel!: EventEmitter<void>;
  @Event() pickerOk!: EventEmitter<{ value: string }>;

  private marks: Mark[] = [];
  private turn = 0;
  /** Selector of what the next render focuses. */
  private focusNext = '';

  connectedCallback() {
    this.onResize();
  }

  @Listen('resize', { target: 'window' })
  onResize() {
    this.low = !this.hideActions
      && matchMedia('(max-height: 399px), (max-width: 619px) and (max-height: 495px)').matches;
  }

  componentWillLoad() {
    if (isServerRendered(this.el)) this.low = false;
    if (this.mode !== '12' && this.mode !== '24') {
      this.mode = defaultTimeMode(this.locale || undefined);
    }
    this.snap();
  }

  componentDidLoad() {
    this.onResize();
  }

  componentDidRender() {
    if (!this.focusNext) return;
    this.el.shadowRoot!.querySelector<HTMLElement>(this.focusNext)?.focus();
    this.focusNext = '';
  }

  /** Start over from the hour, and focus it. */
  @Method()
  async setFocus(): Promise<void> {
    this.typed = {};
    this.edit('hour');
    this.focusNext = '.field';
  }

  @Watch('value')
  @Watch('precision')
  @Watch('minimum')
  @Watch('maximum')
  snap() {
    this.value = format(this.snapped(this.value));
  }

  private snapped(value: string): number {
    const { step, from, to } = this.limits();
    const time = Math.round((parse(value) ?? parse(nowISOTime(this.timeZone))!) / step) * step;
    return Math.max(
      Math.ceil(from / step) * step,
      Math.min(Math.floor(to / step) * step, time),
    );
  }

  private pickNow = () => {
    this.typed = {};
    this.pick(this.snapped(nowISOTime(this.timeZone)));
  };

  @Watch('view')
  onViewChange(next: MaterialTimePickerView, prev: MaterialTimePickerView) {
    if (next === prev) return;
    this.typed = {};
    this.viewChange.emit({ view: next });
  }

  // ---- times ----

  private limits() {
    return {
      step: parse(this.precision) || 1,
      from: parse(this.minimum) ?? 0,
      to: parse(this.maximum) ?? DAY - 1,
    };
  }

  /** The first time between the two that may be picked. */
  private first(a: number, b: number): number | null {
    const { step, from, to } = this.limits();
    const time = Math.ceil(Math.max(a, from) / step) * step;
    return time <= Math.min(b, to) ? time : null;
  }

  /** The time with this hour or minute. An hour brings another minute with it
   *  when the current one is not allowed there. */
  private timeAt(part: Part, n: number): number | null {
    const now = parse(this.value)!;
    if (part === 'minute') {
      const time = now - (now % 60) + n;
      return n < 60 ? this.first(time, time) : null;
    }
    const twelve = this.mode === '12';
    if (twelve ? n < 1 || n > 12 : n > 23) return null;
    const hour = 60 * (twelve ? (n % 12) + (now < NOON ? 0 : 12) : n);
    const time = hour + (now % 60);
    return this.first(time, time) ?? this.first(hour, hour + 59);
  }

  /** The same time before or after noon, or else the first one there. */
  private timeIn(half: 0 | 1): number | null {
    const time = (parse(this.value)! % NOON) + half * NOON;
    return this.first(time, time) ?? this.first(half * NOON, half * NOON + NOON - 1);
  }

  private pick(time: number | null) {
    const value = time === null ? this.value : format(time);
    if (value === this.value) return;
    this.value = value;
    this.valueChange.emit({ value });
  }

  // ---- handlers ----

  private edit(part: Part) {
    this.editing = part;
    this.stop = undefined;
  }

  private onDial = (e: MouseEvent) => {
    const face = e.currentTarget as HTMLElement;
    let i = Array.from(face.children).indexOf(e.target as Element);
    // Takes the nearest number: next to each other on the 24-hour dial they
    // are too small a target. A key press comes without a place.
    if (e.detail) {
      const box = face.getBoundingClientRect();
      const x = (e.clientX - box.left) / box.width - 0.5;
      const y = (e.clientY - box.top) / box.height - 0.5;
      const ring = Math.min(this.marks.length, 12);
      i = Math.round((Math.atan2(x, -y) / (2 * Math.PI) + 1) * ring) % ring;
      if (this.marks.length > 12 && Math.hypot(x, y) < 0.34) i += 12;
    }
    const time = this.marks[i]?.time ?? null;
    if (time === null) return;
    this.pick(time);
    if (this.editing === 'hour' && this.limits().step < 60) {
      this.edit('minute');
      this.focusNext = TAB_STOP;
    }
  };

  private onDialKey = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const count = this.marks.length;
    let i = Array.from((e.currentTarget as HTMLElement).children).indexOf(e.target as Element);
    do i = (i + by + count) % count; while (this.marks[i].time === null);
    this.stop = i;
    this.focusNext = TAB_STOP;
  };

  private onPeriodKey = (e: KeyboardEvent) => {
    if (!e.key.startsWith('Arrow')) return;
    e.preventDefault();
    const other = (e.currentTarget as HTMLElement).querySelector<HTMLElement>('[aria-checked="false"]');
    other?.focus();
    other?.click();
  };

  private onType(part: Part, e: Event) {
    const { value: text } = e.target as HTMLInputElement;
    const time = text ? this.timeAt(part, +text) : null;
    const left = e.type === 'blur';
    if (!left) this.pick(time);
    // A single digit may be the first of two, so it is not wrong until left.
    const wrong = !!text && time === null && (left || text.length > 1);
    this.typed = { ...this.typed, [part]: left && !wrong ? undefined : { text, wrong } };
  }

  /** The third digit starts the number anew. */
  private onDigit = (e: Event) => {
    const input = e.target as HTMLInputElement;
    if (/\d/.test((e as InputEvent).data ?? '') && input.value.length > 1) input.select();
  };

  private onOk = () => {
    const wrong = this.el.shadowRoot!.querySelector<HTMLElement>('[aria-invalid]');
    if (wrong) wrong.focus();
    else this.pickerOk.emit({ value: this.value });
  };

  // ---- render ----

  private hasDial = () => this.view === 'dial' && !this.low;

  render() {
    const dial = this.hasDial();
    const wrong = !dial && (this.typed.hour?.wrong || this.typed.minute?.wrong);
    return (
      <Host>
        <div class={{ picker: true, modal: !this.hideActions, dial }}>
          <div class="time">
            <div class="fields">
              {this.renderField('hour')}
              <span class="separator" aria-hidden="true">:</span>
              {this.renderField('minute')}
            </div>
            {this.mode === '12' && this.renderPeriods()}
          </div>
          {dial && this.renderDial()}
          {wrong && <div class="error" role="alert">{gettext('Invalid time')}</div>}
          <div class={{ actions: true, 'actions--now': !!this.timeZone }} part="actions">
            {!this.low && (
              <material-icon-button
                size="s"
                variant="standard"
                icon={dial ? 'keyboard' : 'schedule'}
                aria-label={dial ? gettext('Toggle input picker') : gettext('Toggle dial picker')}
                onClick={() => { this.view = dial ? 'input' : 'dial'; }}
              />
            )}
            {!this.hideActions && [
              this.timeZone && (
                <material-button type="button" variant="text" label={gettext('Now')} onClick={this.pickNow} />
              ),
              <material-button
                type="button"
                variant="text"
                label={this.cancelLabel || gettext('Cancel')}
                onClick={() => this.pickerCancel.emit()}
              />,
              <material-button
                type="button"
                variant="text"
                label={this.okLabel || gettext('OK')}
                onClick={this.onOk}
              />,
            ]}
          </div>
        </div>
      </Host>
    );
  }

  private renderField(part: Part) {
    const time = parse(this.value)!;
    const hour = part === 'hour';
    const twelve = this.mode === '12';
    const n = !hour ? time % 60 : twelve ? Math.floor(time / 60) % 12 || 12 : Math.floor(time / 60);
    const name = hour ? gettext('Hour') : gettext('Minute');

    if (this.hasDial()) {
      return (
        <button
          type="button"
          class="field"
          aria-label={`${name} ${pad2(n)}`}
          aria-pressed={String(this.editing === part)}
          onFocus={markTabbed}
          onClick={() => this.edit(part)}
        >
          {pad2(n)}
        </button>
      );
    }
    const typed = this.typed[part];
    return (
      <input
        type="number"
        class="field"
        min={hour && twelve ? 1 : 0}
        max={!hour ? 59 : twelve ? 12 : 23}
        value={typed ? typed.text : pad2(n)}
        aria-label={name}
        aria-invalid={typed?.wrong ? 'true' : undefined}
        onFocus={markTabbed}
        onInput={(e) => this.onType(part, e)}
        onBlur={(e) => this.onType(part, e)}
        {...{ 'on-beforeinput': this.onDigit }}
      />
    );
  }

  private renderPeriods() {
    const now = parse(this.value)! < NOON ? 0 : 1;
    return (
      <div class="periods" role="radiogroup" aria-label={gettext('AM or PM')} onKeyDown={this.onPeriodKey}>
        {([0, 1] as const).map((half) => {
          const time = this.timeIn(half);
          return (
            <button
              type="button"
              class="period"
              role="radio"
              aria-checked={String(half === now)}
              tabIndex={half === now ? 0 : -1}
              disabled={time === null}
              data-ripple
              onClick={() => this.pick(time)}
            >
              {half ? gettext('PM') : gettext('AM')}
              <Ripple />
            </button>
          );
        })}
      </div>
    );
  }

  private renderDial() {
    const time = parse(this.value)!;
    const hour = this.editing === 'hour';
    const twelve = this.mode === '12';
    const { step } = this.limits();
    const every = hour ? 1 : step >= 5 && 60 % step === 0 ? step : 5;
    const count = hour ? (twelve ? 12 : 24) : 60 / every;
    const ring = Math.min(count, 12);
    const name = !hour ? gettext('Minute %s of 60') : twelve ? gettext('Hour %s of 12') : gettext('Hour %s');

    const marks = this.marks = Array.from({ length: count }, (_, i) => {
      const n = hour && twelve ? i || 12 : i * every;
      const text = hour && n ? String(n) : pad2(n);
      return {
        text,
        name: name.replace('%s', text),
        turn: (360 / ring) * i,
        time: this.timeAt(this.editing, n),
      };
    });

    const inner = hour && !twelve && time >= NOON;
    const turn = hour ? Math.floor((time % NOON) / 60) * 30 : (time % 60) * 6;
    // The short way round from where the hand is.
    this.turn += ((((turn - this.turn) % 360) + 540) % 360) - 180;

    const next = this.stop ?? (Math.round(turn / (360 / ring)) % ring) + (inner ? 12 : 0);
    const stop = marks[next].time !== null ? next : marks.findIndex((mark) => mark.time !== null);

    return (
      <div
        class={{ face: true, minutes: !hour, double: count > 12 }}
        role="group"
        aria-label={hour ? gettext('Select hour') : gettext('Select minute')}
        onClick={this.onDial}
        onKeyDown={this.onDialKey}
      >
        {marks.map((mark, i) => (
          <button
            type="button"
            class={{ mark: true, inner: i > 11 }}
            style={{ '--turn': `${mark.turn}deg` }}
            tabIndex={i === stop ? 0 : -1}
            disabled={mark.time === null}
            aria-label={mark.name}
            aria-pressed={String(mark.time === time)}
          >
            {mark.text}
          </button>
        ))}
        {/* The numbers once more, in the color for the knob, which is a window
            on them: it may stand between two. */}
        <div class={{ hand: true, inner }} style={{ '--turn': `${this.turn}deg` }} aria-hidden="true">
          <div class="knob">
            <div class="under">
              {marks.map((mark, i) => (
                <span class={{ mark: true, inner: i > 11 }} style={{ '--turn': `${mark.turn}deg` }}>
                  {mark.text}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }
}

const pad2 = (n: number) => String(n).padStart(2, '0');

const format = (time: number) => `${pad2(Math.floor(time / 60))}:${pad2(time % 60)}`;

function parse(iso: string): number | null {
  const m = /^(\d{1,2}):(\d{1,2})$/.exec(iso || '');
  return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null;
}
