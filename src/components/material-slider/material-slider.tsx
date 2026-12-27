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
  Prop,
  State,
  Watch,
  AttachInternals,
  h,
} from '@stencil/core';
import { controlName, dispatchNativeEvents } from '../../utils/form-events';
import { gettext } from '../../utils/i18n';
import { passFocus } from '../../utils/focus';

export type MaterialSliderSize = 'xs' | 's' | 'm' | 'l' | 'xl';
export type MaterialSliderOrientation = 'horizontal' | 'vertical';

type Thumb = 'low' | 'high';

function decimalPlaces(n: number) {
  const [mantissa, exponent = '0'] = String(n).split('e');
  return (mantissa.split('.')[1]?.length ?? 0) - Number(exponent);
}

// The form and the value indicator should both get 0.3 for three steps of 0.1.
function addSteps(start: number, step: number, count: number) {
  const value = start + count * step;
  if (Number.isInteger(value)) return value;
  const places = Math.max(decimalPlaces(start), decimalPlaces(step));
  return places > 0 && places <= 100 ? Number(value.toFixed(places)) : value;
}

@Component({
  tag: 'material-slider',
  styleUrl: 'material-slider.css',
  shadow: true,
  formAssociated: true,
})
export class MaterialSlider {
  @Element() el!: HTMLElement;
  @AttachInternals() internals!: ElementInternals;

  @Prop() min = 0;
  @Prop() max = 100;
  @Prop() step = 1;

  @Prop({ mutable: true, reflect: true }) value = 0;
  @Prop({ mutable: true }) valueLow?: number;
  @Prop({ mutable: true }) valueHigh?: number;

  @Prop() origin?: number;
  @Prop({ reflect: true }) discrete = false;

  @Prop({ reflect: true }) size: MaterialSliderSize = 's';
  @Prop({ reflect: true }) orientation: MaterialSliderOrientation = 'horizontal';
  @Prop() icon?: string;

  @Prop() valueIndicator = true;
  @Prop() valueFormatter?: (n: number) => string;
  @Prop({ reflect: true, attribute: 'tick-labels' }) tickLabels = false;

  @Prop({ mutable: true, reflect: true }) disabled = false;
  @Prop({ reflect: true }) readonly = false;
  @Prop({ reflect: true }) required = false;

  @Prop({ reflect: true }) name?: string;
  @Prop() label?: string;
  @Prop() helpText?: string;
  @Prop({ mutable: true, reflect: true }) error = false;
  @Prop() errorText?: string;
  @Prop({ attribute: 'aria-label' }) ariaLabel?: string;

  @Event() valueChange!: EventEmitter<
    { value: number } | { valueLow: number; valueHigh: number }
  >;
  @Event() valueCommit!: EventEmitter<
    { value: number } | { valueLow: number; valueHigh: number }
  >;

  @State() dragging = false;
  @State() activeThumb: Thumb = 'low';

  private defaultValue = 0;
  private defaultLow?: number;
  private defaultHigh?: number;

  componentWillLoad() {
    passFocus(this.el);
    this.defaultValue = this.value;
    this.defaultLow = this.valueLow;
    this.defaultHigh = this.valueHigh;
    this.value = this.clamp(this.snap(this.value));
    if (this.valueLow !== undefined)
      this.valueLow = this.clamp(this.snap(this.valueLow));
    if (this.valueHigh !== undefined)
      this.valueHigh = this.clamp(this.snap(this.valueHigh));
  }

  connectedCallback() {
    this.syncFormValue();
    this.syncValidity();
  }

  @Watch('value')
  @Watch('valueLow')
  @Watch('valueHigh')
  @Watch('name')
  syncFormValue() {
    if (this.isRange()) {
      const fd = new FormData();
      if (this.name) {
        fd.append(this.name, String(this.valueLow));
        fd.append(this.name, String(this.valueHigh));
      }
      this.internals.setFormValue(fd);
    } else {
      this.internals.setFormValue(String(this.value));
    }
  }

  @Watch('required')
  @Watch('error')
  @Watch('errorText')
  syncValidity() {
    // `required` intentionally never reports `valueMissing`: a slider always
    // has a committed numeric value (defaults to 0, or to the low/high
    // bounds for a range), so there is no "empty" state to withhold commit
    // on — same as a native <input type="range">, which does not support
    // `required` at all. The prop still drives the visible required mark
    // and `aria-required` for assistive tech.
    if (this.error) {
      this.internals.setValidity(
        { customError: true },
        this.errorText || gettext('Invalid'),
      );
    } else {
      this.internals.setValidity({});
    }
  }

  formDisabledCallback(disabled: boolean) {
    this.disabled = disabled;
  }

  formResetCallback() {
    this.value = this.defaultValue;
    this.valueLow = this.defaultLow;
    this.valueHigh = this.defaultHigh;
  }

  formStateRestoreCallback(
    state: string | FormData | Array<[string, FormDataEntryValue]> | null,
  ) {
    if (state == null) return;
    if (typeof state === 'string') {
      const n = parseFloat(state);
      if (!isNaN(n)) this.value = n;
      return;
    }
    // Multi-entry state may arrive as FormData or as an Array<[name, value]>
    // of entries (both holding just this control's own entries), depending
    // on the browser.
    const all = (
      Array.isArray(state)
        ? state.map(([, v]) => v)
        : this.name
          ? state.getAll(this.name)
          : []
    ).map(v => parseFloat(String(v)));
    if (all.length >= 2 && all.every(n => !isNaN(n))) {
      this.valueLow = all[0];
      this.valueHigh = all[1];
    }
  }

  private isRange() {
    return this.valueLow !== undefined && this.valueHigh !== undefined;
  }

  private clamp(n: number) {
    return Math.max(this.min, Math.min(this.max, n));
  }

  private snap(n: number) {
    if (!this.step || this.step <= 0) return n;
    return addSteps(this.min, this.step, Math.round((n - this.min) / this.step));
  }

  /** Where a value stands on the track, 0 to 1. */
  private place(n: number) {
    return this.max === this.min ? 0 : (n - this.min) / (this.max - this.min);
  }

  private valueFromPointer(e: PointerEvent, container: HTMLElement) {
    // The handle is 4px thick and never leaves the track.
    const rect = container.getBoundingClientRect();
    let frac: number;
    if (this.orientation === 'vertical') {
      // Top is max in MD3 vertical sliders.
      frac = (rect.bottom - 2 - e.clientY) / (rect.height - 4);
    } else {
      const isRTL = getComputedStyle(this.el).direction === 'rtl';
      const x = (e.clientX - rect.left - 2) / (rect.width - 4);
      frac = isRTL ? 1 - x : x;
    }
    frac = Math.max(0, Math.min(1, frac));
    return this.clamp(this.snap(this.min + frac * (this.max - this.min)));
  }

  private writeValue(next: number, thumb: Thumb) {
    this.error = false;
    if (this.isRange()) {
      if (thumb === 'low') {
        const high = this.valueHigh ?? this.max;
        this.valueLow = Math.min(next, high);
      } else {
        const low = this.valueLow ?? this.min;
        this.valueHigh = Math.max(next, low);
      }
      this.valueChange.emit({
        valueLow: this.valueLow!,
        valueHigh: this.valueHigh!,
      });
    } else {
      this.value = next;
      this.valueChange.emit({ value: this.value });
    }
    dispatchNativeEvents(this.el, { input: true });
  }

  private emitChange() {
    if (this.isRange()) {
      this.valueCommit.emit({
        valueLow: this.valueLow!,
        valueHigh: this.valueHigh!,
      });
    } else {
      this.valueCommit.emit({ value: this.value });
    }
    dispatchNativeEvents(this.el, { change: true });
  }

  private nearestThumb(target: number): Thumb {
    if (!this.isRange()) return 'low';
    const dLow = Math.abs(target - (this.valueLow ?? this.min));
    const dHigh = Math.abs(target - (this.valueHigh ?? this.max));
    if (dLow === dHigh) {
      // Tie-break: pick the side the value is leaning toward.
      const mid = ((this.valueLow ?? 0) + (this.valueHigh ?? 0)) / 2;
      return target < mid ? 'low' : 'high';
    }
    return dLow < dHigh ? 'low' : 'high';
  }

  private isInert() {
    return this.disabled || this.readonly;
  }

  private handlePointerDown = (e: PointerEvent) => {
    if (this.isInert()) return;
    const container = e.currentTarget as HTMLElement;
    try { container.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
    const next = this.valueFromPointer(e, container);
    const thumb = this.nearestThumb(next);
    this.activeThumb = thumb;
    this.dragging = true;
    this.writeValue(next, thumb);
    this.focusThumb(thumb);
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.dragging || this.isInert()) return;
    const container = e.currentTarget as HTMLElement;
    const next = this.valueFromPointer(e, container);
    this.writeValue(next, this.activeThumb);
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (!this.dragging) return;
    const container = e.currentTarget as HTMLElement;
    try {
      if (container.hasPointerCapture(e.pointerId)) {
        container.releasePointerCapture(e.pointerId);
      }
    } catch { /* synthetic events */ }
    this.dragging = false;
    this.emitChange();
  };

  private focusThumb(thumb: Thumb) {
    const sel = thumb === 'high' ? '[part~="thumb-high"]' : '[part~="thumb-low"]';
    const el = this.el.shadowRoot?.querySelector<HTMLElement>(sel);
    el?.focus();
  }

  private handleThumbKeyDown = (thumb: Thumb) => (e: KeyboardEvent) => {
    if (this.isInert()) return;
    // Per MD3: ArrowUp/Right always increase, ArrowDown/Left always decrease,
    // regardless of orientation.
    let next: number | null = null;
    const cur =
      thumb === 'high' ? this.valueHigh ?? this.max
      : this.isRange() ? this.valueLow ?? this.min
      : this.value;
    // With step="any" the pointer moves freely. An arrow moves 1% of the range.
    const step = this.step > 0 ? this.step : (this.max - this.min) / 100;
    switch (e.key) {
      case 'ArrowUp': case 'ArrowRight': next = addSteps(cur, step, 1); break;
      case 'ArrowDown': case 'ArrowLeft': next = addSteps(cur, step, -1); break;
      case 'PageUp':   next = addSteps(cur, step, 10); break;
      case 'PageDown': next = addSteps(cur, step, -10); break;
      case 'Home':     next = this.min; break;
      case 'End':      next = this.max; break;
      default: return;
    }
    e.preventDefault();
    const target = this.clamp(this.snap(next));
    // Squelch: a key held at a clamped boundary (e.g. ArrowUp at max, or a
    // range thumb pushed against its sibling) computes the same effective
    // value as before — don't emit spurious valueChange/valueCommit for a
    // no-op move. Mirror writeValue's own cross-thumb clamp so this check
    // sees the value that will actually land.
    const effective = this.isRange()
      ? thumb === 'high'
        ? Math.max(target, this.valueLow ?? this.min)
        : Math.min(target, this.valueHigh ?? this.max)
      : target;
    if (effective === cur) return;
    this.writeValue(target, thumb);
    this.emitChange();
  };

  private formatValue(n: number) {
    return this.valueFormatter ? this.valueFormatter(n) : String(n);
  }

  /** Steps between the first and the last dot on the track. */
  private intervals() {
    const count = this.discrete ? Math.round((this.max - this.min) / this.step) : 1;
    return count >= 1 && Number.isFinite(count) ? count : 1;
  }

  private renderTickLabels() {
    const count = this.intervals();
    if (!this.tickLabels || count > 200) return null;
    return Array.from({ length: count - 1 }, (_, i) => {
      const p = (i + 1) / count;
      return (
        <span part="tick-label" class="tick-label" style={{ '--p': `${p}` }} aria-hidden="true">
          {this.formatValue(addSteps(this.min, this.step, i + 1))}
        </span>
      );
    });
  }

  /** Each of two thumbs says which one it is. */
  private thumbName(thumb: Thumb) {
    const name = controlName(this) ?? this.label;
    if (!this.isRange()) return name;
    return [name, thumb === 'low' ? gettext('From') : gettext('To')].filter(Boolean).join(': ');
  }

  private renderThumb(thumb: Thumb, descId?: string) {
    const v =
      thumb === 'high'
        ? this.valueHigh!
        : this.isRange()
          ? this.valueLow!
          : this.value;
    const partExtra = thumb === 'high' ? 'thumb-high' : 'thumb-low';
    return (
      <div
        part={`thumb ${partExtra}`}
        class={{ thumb: true, dragged: this.dragging && this.activeThumb === thumb }}
        role="slider"
        tabindex={this.isInert() ? -1 : 0}
        aria-orientation={this.orientation}
        aria-valuemin={this.min}
        aria-valuemax={this.max}
        aria-valuenow={v}
        aria-valuetext={this.formatValue(v)}
        aria-label={this.thumbName(thumb)}
        aria-disabled={this.disabled ? 'true' : null}
        aria-readonly={this.readonly ? 'true' : null}
        aria-required={this.required ? 'true' : null}
        aria-invalid={this.error ? 'true' : null}
        aria-describedby={descId}
        style={{ '--p': `${this.place(v)}` }}
        onKeyDown={this.handleThumbKeyDown(thumb)}
      >
        {this.valueIndicator && (
          <div part="value-indicator" class="indicator" aria-hidden="true">
            {this.formatValue(v)}
          </div>
        )}
      </div>
    );
  }

  render() {
    const range = this.isRange();
    // The active stretch: between the two handles, or from the origin, or else
    // the start of the track, to the one handle.
    const centered = !range && this.origin !== undefined;
    const fromStart = !range && !centered;
    const from = range ? this.place(this.valueLow!) : centered ? this.place(this.clamp(this.origin!)) : 0;
    const to = this.place(range ? this.valueHigh! : this.value);
    const track = {
      '--low': `${Math.min(from, to)}`,
      '--high': `${Math.max(from, to)}`,
      // No handle stands at the origin, only a thin cut.
      '--gap-low': centered && to > from ? '2px' : 'var(--gap)',
      '--gap-high': centered && to < from ? '2px' : 'var(--gap)',
      '--n': `${this.intervals()}`,
    };

    // Per spec: from size m, and only where the track has one clear start.
    const showInsetIcon = !!this.icon && fromStart && ['m', 'l', 'xl'].includes(this.size);

    const subText = this.error ? this.errorText : this.helpText;
    const subId = subText ? 'sub' : undefined;

    return (
      <div class="root">
        {this.label && (
          <span part="label" class="label">
            {this.label}{this.required && <span class="required-mark" aria-hidden="true">*</span>}
          </span>
        )}
        <div
          part="container"
          class={{ container: true, dragging: this.dragging }}
          onPointerDown={this.handlePointerDown}
          onPointerMove={this.handlePointerMove}
          onPointerUp={this.handlePointerUp}
          onPointerCancel={this.handlePointerUp}
        >
          <div part="track" class="track" style={track}>
            <div part="seg-leading" class="seg leading" aria-hidden="true"></div>
            <div
              part="seg-active"
              class={{ seg: true, active: true, 'from-start': fromStart }}
              aria-hidden="true"
            ></div>
            <div part="seg-trailing" class="seg trailing" aria-hidden="true"></div>

            {showInsetIcon && (
              <span part="icon" class="icon inactive" aria-hidden="true">{this.icon}</span>
            )}
            {showInsetIcon && (
              <span part="icon-active" class="icon active" aria-hidden="true">{this.icon}</span>
            )}

            {this.renderTickLabels()}
          </div>

          {this.renderThumb('low', subId)}
          {range && this.renderThumb('high', subId)}
        </div>

        {subText && (
          <div
            id={subId}
            part={this.error ? 'error-text' : 'help-text'}
            class={{ subtext: true, error: this.error }}
          >
            {subText}<slot name="help-link" />
          </div>
        )}
      </div>
    );
  }
}
