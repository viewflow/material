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
  AttachInternals,
  h,
} from '@stencil/core';
import { requiredMark, Supporting } from '../../utils/field';
import { controlName, dispatchNativeEvents } from '../../utils/form-events';
import { defineValiditySurface, handleInvalidEvent } from '../../utils/native-validation';
import { gettext } from '../../utils/i18n';
import { Live } from '../../utils/live';
import { Ripple } from '../../utils/ripple';
import { passFocus } from '../../utils/focus';

// Dual listbox — the web-component analog of Django admin's
// `filter_horizontal` for M2M fields. Two panels (available / chosen) with
// per-side search, move buttons between them, double-click to move a single
// item, keyboard support inside each panel.
//
//   <material-transfer name="members" available-label="All users"
//                      chosen-label="Members">
//     <material-option value="1">Anna Petersen</material-option>
//     <material-option value="2" selected>Robert Chen</material-option>
//     …
//   </material-transfer>
//
// Options come from slotted <material-option>s (a Django widget renders one
// per queryset row; `selected` marks the chosen side — the same markup a
// <select multiple> would get) or from the `options` property. Form-associated:
// posts one `name=<value>` entry per chosen item, so the server side is a
// plain `request.POST.getlist(name)` / ModelMultipleChoiceField.
//
// Both panels keep the original option order regardless of when items moved.

export interface TransferOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface MaterialOptionLike extends HTMLElement {
  value: string;
  label?: string;
  disabled: boolean;
  selected: boolean;
}

type Side = 'available' | 'chosen';

@Component({
  tag: 'material-transfer',
  styleUrl: 'material-transfer.css',
  shadow: true,
  formAssociated: true,
})
export class MaterialTransfer {
  @Element() el!: HTMLElement;
  @AttachInternals() internals!: ElementInternals;

  @Prop() name?: string;
  @Prop() label?: string;
  @Prop() helpText?: string;
  @Prop({ mutable: true, reflect: true }) error = false;
  @Prop() errorText?: string;
  /** Accessible name of the whole control. A `<label for>` gives one too. */
  @Prop({ attribute: 'aria-label' }) ariaLabel?: string;
  @Prop({ attribute: 'available-label' }) availableLabel = '';
  @Prop({ attribute: 'chosen-label' }) chosenLabel = '';
  @Prop({ mutable: true, reflect: true }) disabled = false;
  @Prop({ reflect: true }) required = false;

  /** Per-side search boxes. */
  @Prop() filter = true;

  /** Visible rows per panel (sets the panel height). */
  @Prop() size = 8;

  /** Chosen values — source of truth. */
  @Prop({ mutable: true }) values: string[] = [];

  /** Options provided from JS instead of slotted material-options. */
  @Prop() options?: TransferOption[];

  @State() highlighted: Record<Side, Set<string>> = { available: new Set(), chosen: new Set() };
  @State() queries: Record<Side, string> = { available: '', chosen: '' };
  @State() active: Record<Side, number> = { available: -1, chosen: -1 };
  @State() slotRevision = 0;
  @State() private announced = '';
  @State() private nativeError = '';

  @Event() valueChange!: EventEmitter<{ values: string[] }>;

  private defaultValues: string[] = [];
  private slottedOptions: TransferOption[] = [];
  private panelEls: Partial<Record<Side, HTMLElement>> = {};
  private searchEls: Partial<Record<Side, HTMLInputElement>> = {};

  // --- lifecycle ------------------------------------------------------------

  componentWillLoad() {
    passFocus(this.el);
    this.readSlottedOptions(true);
    this.defaultValues = [...this.values];
  }

  connectedCallback() {
    defineValiditySurface(this.el, this.internals);
    this.syncFormValue();
  }

  private suppressInvalid = false;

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
    if (report.shouldFocus) this.panelEls.available?.focus();
  }

  formDisabledCallback(d: boolean) {
    this.disabled = d;
  }

  formResetCallback() {
    this.nativeError = '';
    this.values = [...this.defaultValues];
    this.highlighted = { available: new Set(), chosen: new Set() };
  }

  formStateRestoreCallback(state: string | null) {
    if (state != null) this.values = state.split('\x1f').filter(Boolean);
  }

  // FormData entries include the name, which can change when a row is renumbered.
  @Watch('name')
  @Watch('values')
  @Watch('disabled')
  @Watch('required')
  syncFormValue() {
    if (this.disabled) {
      this.nativeError = '';
      this.internals.setFormValue(null);
      this.internals.setValidity({});
      return;
    }
    const fd = new FormData();
    if (this.name) for (const v of this.values) fd.append(this.name, v);
    this.internals.setFormValue(fd, this.values.join('\x1f'));
    if (this.required && this.values.length === 0) {
      this.internals.setValidity(
        { valueMissing: true },
        gettext('Please choose at least one option'),
        this.panelEls.available ?? this.el,
      );
    } else {
      this.nativeError = '';
      this.internals.setValidity({});
    }
  }

  // --- option sources ---------------------------------------------------------

  private readSlottedOptions(seedValues = false) {
    const nodes = Array.from(
      this.el.querySelectorAll<HTMLElement>('material-option'),
    ) as MaterialOptionLike[];
    this.slottedOptions = nodes.map((o) => ({
      value: o.value,
      label: (o.label ?? o.textContent ?? '').trim(),
      disabled: !!o.disabled,
    }));
    if (seedValues && !this.values.length) {
      const marked = nodes.filter((o) => o.selected).map((o) => o.value);
      if (marked.length) this.values = marked;
    }
  }

  private handleSlotChange = () => {
    this.readSlottedOptions();
    this.slotRevision++;
  };

  private allOptions(): TransferOption[] {
    return this.options ?? this.slottedOptions;
  }

  private sideOptions(side: Side): TransferOption[] {
    const chosen = new Set(this.values);
    return this.allOptions().filter((o) =>
      side === 'chosen' ? chosen.has(o.value) : !chosen.has(o.value));
  }

  /** Options currently visible in a panel (side + search filter). */
  private visibleOptions(side: Side): TransferOption[] {
    const q = this.queries[side].trim().toLowerCase();
    const list = this.sideOptions(side);
    if (!q) return list;
    return list.filter((o) => o.label.toLowerCase().includes(q));
  }

  // --- moving -------------------------------------------------------------------

  private move(valuesToMove: string[], to: Side) {
    if (this.disabled || !valuesToMove.length) return;
    const movable = new Set(
      valuesToMove.filter((v) => !this.allOptions().find((o) => o.value === v)?.disabled),
    );
    if (!movable.size) return;
    this.error = false;
    const chosen = new Set(this.values);
    for (const v of movable) {
      if (to === 'chosen') chosen.add(v);
      else chosen.delete(v);
    }
    // Preserve original option order on both sides.
    this.values = this.allOptions().filter((o) => chosen.has(o.value)).map((o) => o.value);
    const from: Side = to === 'chosen' ? 'available' : 'chosen';
    this.active = { ...this.active, [from]: Math.min(this.active[from], this.visibleOptions(from).length - 1) };
    this.highlighted = {
      ...this.highlighted,
      [from]: new Set([...this.highlighted[from]].filter((v) => !movable.has(v))),
    };
    this.announced = `${this.title('chosen')}: ${this.values.length}`;
    this.valueChange.emit({ values: this.values });
    dispatchNativeEvents(this.el, { input: true, change: true });
  }

  /** What the filter hides does not move along. */
  private visibleHighlighted(side: Side): string[] {
    return this.visibleOptions(side).map((o) => o.value).filter((v) => this.highlighted[side].has(v));
  }

  private moveHighlighted(to: Side) {
    const from: Side = to === 'chosen' ? 'available' : 'chosen';
    this.move(this.visibleHighlighted(from), to);
  }

  private moveAll(to: Side) {
    const from: Side = to === 'chosen' ? 'available' : 'chosen';
    // "All" respects the active filter — matches Django's chooser behavior.
    this.move(this.visibleOptions(from).filter((o) => !o.disabled).map((o) => o.value), to);
  }

  // --- panel interaction -----------------------------------------------------------

  private toggleHighlight(side: Side, value: string) {
    if (this.disabled) return;
    const set = new Set(this.highlighted[side]);
    set.has(value) ? set.delete(value) : set.add(value);
    this.highlighted = { ...this.highlighted, [side]: set } as Record<Side, Set<string>>;
  }

  private handleRowClick(side: Side, i: number, e: MouseEvent) {
    const visible = this.visibleOptions(side);
    const from = this.active[side];
    if (this.disabled || visible[i].disabled) return;
    this.active = { ...this.active, [side]: i };
    if (e.shiftKey && from >= 0) {
      const range = visible.slice(Math.min(from, i), Math.max(from, i) + 1).filter((o) => !o.disabled);
      const values = [...this.highlighted[side], ...range.map((o) => o.value)];
      this.highlighted = { ...this.highlighted, [side]: new Set(values) };
    } else {
      this.toggleHighlight(side, visible[i].value);
    }
  }

  private search(side: Side, query: string) {
    this.queries = { ...this.queries, [side]: query };
    this.active = { ...this.active, [side]: -1 };
  }

  private clearSearch(side: Side) {
    this.search(side, '');
    this.searchEls[side]?.focus();
  }

  private handleRowDblClick(side: Side, o: TransferOption) {
    if (o.disabled) return;
    this.move([o.value], side === 'available' ? 'chosen' : 'available');
  }

  private handlePanelKeyDown(side: Side, e: KeyboardEvent) {
    if (this.disabled) return;
    const visible = this.visibleOptions(side);
    if (!visible.length) return;
    const idx = this.active[side];

    switch (e.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        e.preventDefault();
        const delta = e.key === 'ArrowDown' ? 1 : -1;
        const from = idx < 0 ? (delta > 0 ? -1 : 0) : idx;
        const next = (from + delta + visible.length) % visible.length;
        this.active = { ...this.active, [side]: next } as Record<Side, number>;
        this.scrollActiveIntoView(side, next);
        return;
      }
      case 'Home':
      case 'End': {
        e.preventDefault();
        const next = e.key === 'Home' ? 0 : visible.length - 1;
        this.active = { ...this.active, [side]: next };
        this.scrollActiveIntoView(side, next);
        return;
      }
      case ' ': {
        e.preventDefault();
        const o = visible[idx];
        if (o && !o.disabled) this.toggleHighlight(side, o.value);
        return;
      }
      case 'Enter': {
        e.preventDefault();
        const highlighted = this.visibleHighlighted(side);
        const values = highlighted.length || !visible[idx] ? highlighted : [visible[idx].value];
        this.move(values, side === 'available' ? 'chosen' : 'available');
        return;
      }
    }
  }

  private scrollActiveIntoView(side: Side, index: number) {
    requestAnimationFrame(() => {
      this.panelEls[side]
        ?.querySelector(`#${side}-opt-${index}`)
        ?.scrollIntoView({ block: 'nearest' });
    });
  }

  // --- public API ---------------------------------------------------------------------

  @Method()
  async getValues(): Promise<string[]> {
    return [...this.values];
  }

  // --- render -----------------------------------------------------------------------------

  private title(side: Side): string {
    return side === 'available'
      ? this.availableLabel || gettext('Available')
      : this.chosenLabel || gettext('Chosen');
  }

  private renderPanel(side: Side) {
    const title = this.title(side);
    const visible = this.visibleOptions(side);
    const total = this.sideOptions(side).length;
    const activeIdx = this.active[side];

    return (
      <div class="panel">
        <div class="panel-head">
          <span class="panel-title">{title}</span>
          <span class="panel-count">
            {this.queries[side].trim()
              ? `${visible.length} / ${total}`
              : String(total)}
          </span>
        </div>

        {this.filter && (
          <div class="search">
            <span class="search-icon" aria-hidden="true">search</span>
            <input
              type="search"
              class="search-input"
              placeholder={gettext('Filter…')}
              disabled={this.disabled}
              aria-label={`${gettext('Filter')} ${title}`}
              value={this.queries[side]}
              ref={(el) => (this.searchEls[side] = el)}
              onInput={(e: InputEvent) => this.search(side, (e.target as HTMLInputElement).value)}
              onKeyDown={(e: KeyboardEvent) => {
                if (e.key !== 'Escape' || !this.queries[side]) return;
                e.preventDefault();
                e.stopPropagation(); // not for the dialog around
                this.clearSearch(side);
              }}
            />
            {this.queries[side] && !this.disabled && (
              <button
                type="button"
                class="search-icon search-clear"
                aria-label={gettext('Clear')}
                onClick={() => this.clearSearch(side)}
              >close</button>
            )}
          </div>
        )}

        <div
          class="listbox"
          role="listbox"
          aria-multiselectable="true"
          aria-label={title}
          aria-disabled={this.disabled ? 'true' : null}
          aria-activedescendant={activeIdx >= 0 ? `${side}-opt-${activeIdx}` : undefined}
          tabIndex={this.disabled ? -1 : 0}
          style={{ '--transfer-rows': String(this.size) }}
          ref={(el) => (this.panelEls[side] = el)}
          onKeyDown={(e: KeyboardEvent) => this.handlePanelKeyDown(side, e)}
        >
          {visible.map((o, i) => (
            <div
              id={`${side}-opt-${i}`}
              class={{
                row: true,
                highlighted: this.highlighted[side].has(o.value),
                active: i === activeIdx,
                disabled: !!o.disabled,
              }}
              role="option"
              aria-selected={this.highlighted[side].has(o.value) ? 'true' : 'false'}
              aria-disabled={o.disabled ? 'true' : null}
              onClick={(e: MouseEvent) => this.handleRowClick(side, i, e)}
              onDblClick={() => this.handleRowDblClick(side, o)}
              data-ripple
            >
              <Ripple />
              <span class="row-label">{o.label}</span>
              {this.highlighted[side].has(o.value) && <span class="search-icon" aria-hidden="true">check</span>}
            </div>
          ))}
          {/* a listbox must own at least one option — the empty state is a
              disabled informative one, not a presentational div */}
          {!visible.length && (
            <div class="empty" role="option" aria-disabled="true" aria-selected="false">
              {this.queries[side].trim() ? gettext('No matches') : gettext('Empty')}
            </div>
          )}
        </div>
      </div>
    );
  }

  render() {
    const invalid = this.error || !!this.nativeError;
    const description = this.nativeError || (this.error ? this.errorText : this.helpText);
    const availHl = this.visibleHighlighted('available').length;
    const chosenHl = this.visibleHighlighted('chosen').length;
    const availVisible = this.visibleOptions('available').some((o) => !o.disabled);
    const chosenVisible = this.visibleOptions('chosen').some((o) => !o.disabled);

    const btn = (
      icon: string,
      label: string,
      onClick: () => void,
      enabled: boolean,
    ) => (
      <material-icon-button
        variant="outlined"
        size="s"
        icon={icon}
        class="move-btn"
        aria-label={label}
        disabled={this.disabled}
        // Not `disabled`, which would take the focus from the button that has just moved the last item
        softDisabled={!enabled}
        onClick={onClick}
      />
    );

    return (
      <Host>
        {this.label && <div part="label" class="label">{this.label}{requiredMark(this.required)}</div>}
        <div
          class="grid"
          role="group"
          aria-label={controlName(this) || this.label}
          aria-describedby={description ? 'description' : undefined}
          aria-invalid={invalid ? 'true' : undefined}
        >
          {this.renderPanel('available')}

          <div class="controls" role="group" aria-label={gettext('Move items')}>
            {btn('keyboard_double_arrow_right', gettext('Choose all'), () => this.moveAll('chosen'), availVisible)}
            {btn('chevron_right', gettext('Choose selected'), () => this.moveHighlighted('chosen'), availHl > 0)}
            {btn('chevron_left', gettext('Remove selected'), () => this.moveHighlighted('available'), chosenHl > 0)}
            {btn('keyboard_double_arrow_left', gettext('Remove all'), () => this.moveAll('available'), chosenVisible)}
          </div>

          {this.renderPanel('chosen')}
        </div>
        <Supporting tone={invalid ? 'error' : 'idle'} text={description} alert={invalid} />
        <Live text={this.announced} />

        {/* Slotted material-options are data only — never displayed. */}
        <div class="option-source" hidden>
          <slot onSlotchange={this.handleSlotChange} />
        </div>
      </Host>
    );
  }
}
