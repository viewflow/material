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
import { activateOnLabelClick, controlName, dispatchNativeEvents } from '../../utils/form-events';
import { Field, FieldTone, Supporting, keepFocus, markTabbed, rowMark } from '../../utils/field';
import { FieldChips, hiddenChips, limitText } from '../../utils/field-chips';
import { Live, resultCount } from '../../utils/live';
import { gettext } from '../../utils/i18n';
import { trackAnchored } from '../../utils/anchor-position';
import { Ripple } from '../../utils/ripple';
import { passFocus } from '../../utils/focus';
import { defineValiditySurface, handleInvalidEvent } from '../../utils/native-validation';

export type MaterialAutocompleteVariant = 'filled' | 'outlined';

// Same delimiter contract as material-select — see the comment there.
const VALUE_SEP = '\x1f';

// MD3 autocomplete — an editable combobox over the select's anatomy. Single
// mode commits one option; `multiple` renders chips and toggles options.
// Strict by default: only option values commit, free text reverts on blur
// (it is an FK picker, not a text input), and an emptied input clears the value.
// `custom-values` with `multiple` makes it a field for tags: Enter, a separator
// and leaving the field add what has been typed.
//
// Options come from any of three sources:
//   1. Slotted <material-option> elements — the same declarative markup as
//      material-select (a Django template renders them; Unpoly may swap them).
//      They are data carriers only, never displayed; filtering is client-side.
//   2. The `options` property — an array of {value, label, …} set from JS.
//      Client-side filtering too.
//   3. `src` — a URL fetched as JSON with `?q=<query>` (debounced, aborting
//      stale requests). The server filters; results replace the list. Accepts
//      `[{value,label}, …]`, `{results: […]}`, and select2-style `{id,text}`
//      items. With `pagination: {more: true}` the list fetches &page=2, etc.
//      as the user scrolls or arrows down. Selected values whose
//      option has scrolled out of the current result page keep their label
//      via an internal value→label cache, seeded from slotted options (render
//      the current selection as <material-option selected> for initial loads).
//
// Every query change also emits `materialSearch` — an integration that wants
// full control (custom transport, GraphQL, …) can listen and update the
// slotted options or the `options` property itself, without `src`.
//
// The listbox is rendered INSIDE this component's shadow root (not a slotted
// material-menu): focus must stay in the input while ArrowDown/Up move the
// active row, which needs aria-activedescendant — an IDREF that cannot cross
// a shadow boundary. Rows therefore live in the same tree as the input.
// Light dismiss falls out of focus handling: clicking anywhere outside blurs
// the input, and focusout closes the popup (rows cancel mousedown so
// clicking them never blurs).

export interface AutocompleteOption {
  value: string;
  label: string;
  supportingText?: string;
  disabled?: boolean;
}

interface MaterialOptionLike extends HTMLElement {
  value: string;
  label?: string;
  supportingText?: string;
  disabled: boolean;
  selected: boolean;
}

@Component({
  tag: 'material-autocomplete',
  styleUrl: 'material-autocomplete.css',
  shadow: true,
  formAssociated: true,
})
export class MaterialAutocomplete {
  @Element() el!: HTMLElement;
  @AttachInternals() internals!: ElementInternals;

  @Prop() variant: MaterialAutocompleteVariant = 'outlined';
  @Prop({ reflect: true }) name?: string;
  @Prop() label?: string;
  @Prop({ attribute: 'aria-label' }) ariaLabel?: string;
  @Prop() placeholder?: string;
  @Prop({ mutable: true, reflect: true }) disabled = false;
  @Prop({ reflect: true }) required = false;
  @Prop({ reflect: true, attribute: 'readonly' }) readOnly = false;
  @Prop() helpText?: string;
  @Prop() errorText?: string;
  @Prop({ reflect: true }) error = false;
  @Prop() leadingIcon?: string;
  @Prop() clearable = false;

  /** Committed value (single mode) / CSV mirror (multi mode). */
  @Prop({ mutable: true, reflect: true }) value = '';

  /** Chips + toggling options; posts one form entry per value. */
  @Prop({ reflect: true }) multiple = false;

  /** Source of truth in multi mode — same contract as material-select. */
  @Prop({ mutable: true }) values: string[] = [];

  /** With `multiple`: how many can be selected. What is already selected stays. */
  @Prop({ attribute: 'max-items' }) maxItems?: number;
  /** With `multiple`: how many chips to show. "+N" opens the rest. */
  @Prop({ attribute: 'max-chips' }) maxChips?: number;

  /** With `multiple`: take new values too, as in a field for tags. */
  @Prop({ attribute: 'custom-values' }) customValues = false;
  /** With `custom-values`: each of these characters ends a value, typed or
   *  pasted. A line break in pasted text always does. */
  @Prop() separators = ',';

  /** Options provided from JS instead of slotted material-options. */
  @Prop() options?: AutocompleteOption[];

  /** Remote JSON endpoint. When set, the server filters (`?q=` appended)
   *  and slotted/`options` lists only seed the label cache. */
  @Prop() src?: string;

  /** Query-string parameter appended to `src`. */
  @Prop({ attribute: 'query-param' }) queryParam = 'q';

  /** Debounce for remote fetches, ms. */
  @Prop() debounce = 250;

  /** Minimum typed characters before `src` is queried (0 = fetch on open). */
  @Prop({ attribute: 'min-chars' }) minChars = 0;

  @Prop() noResultsLabel = '';
  @Prop() loadingLabel = '';
  /** What the list says when `src` cannot be read. */
  @Prop() loadErrorLabel = '';
  @Prop() clearLabel = '';
  @Prop() openLabel = '';

  @State() open = false;
  @State() private expanded = false;
  /** What became of typed tags, for a screen reader. */
  @State() private announced = '';
  @State() inputText = '';
  @State() highlightedIndex = -1;
  @State() loading = false;
  @State() failed = false;
  @State() private nativeError = false;
  @State() private nativeErrorText = '';
  @State() remoteOptions: AutocompleteOption[] = [];
  @State() slotRevision = 0; // bump to re-read slotted options

  @Event() valueChange!: EventEmitter<{ value: string; values: string[] }>;
  @Event() openChange!: EventEmitter<{ open: boolean }>;
  @Event() materialSearch!: EventEmitter<{ query: string }>;

  private defaultValue = '';
  private defaultValues: string[] = [];
  private labelCache = new Map<string, string>();
  private dirty = false; // input text diverged from the committed label
  private inputEl?: HTMLInputElement;
  private popupEl?: HTMLElement;
  private fieldEl?: HTMLElement;
  private stopTracking?: () => void;
  private searchTimer = 0;
  private abortCtl?: AbortController;
  private everFetched = false;
  private nextPage?: number;
  private advanceOnLoad = false;

  // --- lifecycle ----------------------------------------------------------

  componentWillLoad() {
    passFocus(this.el);
    this.defaultValue = this.value;
    if (this.multiple) {
      if (!this.values?.length && this.value) {
        this.values = this.value.split(VALUE_SEP).filter(Boolean);
      }
      this.defaultValues = [...(this.values ?? [])];
      this.value = this.values.join(VALUE_SEP);
    }
    this.readSlottedOptions();
    this.cacheLabels(this.options);
  }

  connectedCallback() {
    defineValiditySurface(this.el, this.internals);
    this.syncFormValue();
    this.mirrorValuesAttr();
  }

  componentDidLoad() {
    this.refreshInputFromValue();
    activateOnLabelClick(this.el, () => this.inputEl?.focus());
  }

  disconnectedCallback() {
    window.clearTimeout(this.searchTimer);
    this.abortCtl?.abort();
    this.stopTracking?.();
  }

  componentDidRender() {
    this.syncPopup();
    // A small page may leave no scrollbar to reach the next one.
    const list = this.popupEl;
    if (this.open && this.nextPage && !this.loading && !this.failed && list && list.scrollHeight <= list.clientHeight) {
      requestAnimationFrame(this.loadMore);
    }
  }

  // --- value plumbing (same contract as material-select) -------------------

  @Watch('value')
  onValueChange() {
    if (this.multiple) {
      const parsed = this.value ? this.value.split(VALUE_SEP).filter(Boolean) : [];
      if (parsed.join(VALUE_SEP) !== this.values.join(VALUE_SEP)) {
        this.values = parsed;
        return;
      }
    }
    this.refreshInputFromValue();
    this.syncFormValue();
  }

  @Watch('values')
  onValuesChange() {
    if (!this.multiple) return;
    const joined = this.values.join(VALUE_SEP);
    if (this.value !== joined) this.value = joined;
    this.syncFormValue();
    this.mirrorValuesAttr();
  }

  @Watch('disabled')
  @Watch('error')
  @Watch('required')
  onAttrChange() {
    this.syncFormValue();
  }

  @Watch('src')
  onSrcChange() {
    this.resetRemote();
    if (this.src && this.open && this.query().length >= this.minChars) this.fetchRemote(this.query());
  }

  formDisabledCallback(d: boolean) {
    this.disabled = d;
  }

  formResetCallback() {
    if (this.src) this.resetRemote();
    if (this.multiple) {
      this.values = [...this.defaultValues];
    } else {
      this.value = this.defaultValue;
    }
    this.setInput(this.multiple ? '' : this.labelFor(this.value));
    this.nativeError = false;
  }

  formStateRestoreCallback(state: string | null) {
    if (state == null) return;
    if (this.multiple) {
      this.values = state ? state.split(VALUE_SEP).filter(Boolean) : [];
    } else {
      this.value = state;
    }
  }

  private mirrorValuesAttr() {
    if (this.multiple) {
      this.el.setAttribute('data-values', JSON.stringify(this.values));
    } else if (this.el.hasAttribute('data-values')) {
      this.el.removeAttribute('data-values');
    }
  }

  private syncFormValue() {
    this.syncValidity();
    if (!this.internals.validity?.valueMissing) this.nativeError = false;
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

  /** Constraint validation. An invalid result shows in the field instead of the
   *  native bubble. */
  @Method()
  async reportValidity(): Promise<boolean> {
    return this.internals.reportValidity();
  }

  @Listen('invalid')
  handleInvalid(e: Event) {
    const report = handleInvalidEvent(e, this.el, this.internals, this.suppressInvalid);
    if (!report) return;
    this.nativeError = true;
    this.nativeErrorText = report.message;
    if (report.shouldFocus) this.inputEl?.focus();
  }

  private syncValidity() {
    if (this.disabled) {
      this.internals.setFormValue(null);
      this.internals.setValidity({});
      return;
    }
    if (this.multiple) {
      const fd = new FormData();
      if (this.name) for (const v of this.values) fd.append(this.name, v);
      this.internals.setFormValue(fd, this.values.join(VALUE_SEP));
      if (this.required && this.values.length === 0) {
        this.internals.setValidity(
          { valueMissing: true },
          gettext('Please select at least one option'),
          this.inputEl ?? this.el,
        );
      } else {
        this.internals.setValidity({});
      }
      return;
    }
    this.internals.setFormValue(this.value);
    if (this.required && !this.value) {
      this.internals.setValidity(
        { valueMissing: true },
        gettext('Please select an option'),
        this.inputEl ?? this.el,
      );
    } else {
      this.internals.setValidity({});
    }
  }

  // --- option sources -------------------------------------------------------

  private slottedOptions: AutocompleteOption[] = [];

  private readSlottedOptions() {
    const nodes = Array.from(
      this.el.querySelectorAll<HTMLElement>('material-option'),
    ) as MaterialOptionLike[];
    this.slottedOptions = nodes.map((o) => ({
      value: o.value,
      label: (o.label ?? o.textContent ?? '').trim(),
      supportingText: o.supportingText,
      disabled: !!o.disabled,
    }));
    this.cacheLabels(this.slottedOptions);
    // Selected markers seed value state on first read (server-rendered form),
    // and are what a form reset returns to.
    const marked = nodes.filter((o) => o.selected).map((o) => o.value);
    if (marked.length && !this.value && !this.values.length) {
      if (this.multiple) {
        this.values = marked;
        this.defaultValues = [...marked];
      } else {
        this.value = marked[0];
        this.defaultValue = marked[0];
      }
    }
  }

  private cacheLabels(options: AutocompleteOption[] = []) {
    for (const o of options) this.labelCache.set(o.value, o.label);
  }

  @Watch('options')
  onOptionsChange() {
    this.cacheLabels(this.options);
    this.refreshInputFromValue();
  }

  private handleSlotChange = () => {
    this.readSlottedOptions();
    this.slotRevision++;
    this.refreshInputFromValue();
  };

  private staticOptions(): AutocompleteOption[] {
    return this.options ?? this.slottedOptions;
  }

  private query(): string {
    return this.dirty ? this.inputText.trim() : '';
  }

  /** Rows currently shown in the listbox. */
  private displayedOptions(): AutocompleteOption[] {
    if (this.src) return this.remoteOptions;
    const q = this.query().toLowerCase();
    const all = this.staticOptions();
    if (!q) return all;
    return all.filter((o) => this.matches(o, q));
  }

  private matches(o: AutocompleteOption, q: string): boolean {
    return [o.label, o.supportingText].some((text) => text?.toLowerCase().includes(q));
  }

  private labelFor(v: string): string {
    return v ? (this.labelCache.get(v) ?? v) : '';
  }

  // --- remote search --------------------------------------------------------

  private resetRemote(loading = false) {
    window.clearTimeout(this.searchTimer);
    this.abortCtl?.abort();
    this.abortCtl = undefined;
    this.loading = loading;
    this.failed = false;
    this.everFetched = false;
    this.nextPage = undefined;
    this.advanceOnLoad = false;
    this.remoteOptions = [];
    this.highlightedIndex = -1;
    if (this.popupEl) this.popupEl.scrollTop = 0;
  }

  private loadMore = () => {
    const list = this.popupEl;
    if (!this.open || this.loading || !this.nextPage || !list?.clientHeight) return;
    // A scroll event may precede the render that appends a page.
    if (list.lastElementChild?.id !== `opt-${this.remoteOptions.length - 1}`) return;
    if (list.scrollHeight - list.scrollTop - list.clientHeight <= 48) {
      this.fetchRemote(this.query(), this.nextPage);
    }
  };

  private scheduleSearch() {
    window.clearTimeout(this.searchTimer);
    const q = this.query();
    this.searchTimer = window.setTimeout(() => {
      this.materialSearch.emit({ query: q });
      if (this.src && q.length >= this.minChars) this.fetchRemote(q);
    }, this.src ? this.debounce : 0);
  }

  private async fetchRemote(q: string, page = 1) {
    this.abortCtl?.abort();
    const ctl = (this.abortCtl = new AbortController());
    this.loading = true;
    this.failed = false;
    this.everFetched = true;
    try {
      const url = new URL(this.src!, document.baseURI);
      url.searchParams.set(this.queryParam, q);
      if (page > 1) url.searchParams.set('page', String(page));
      const res = await fetch(url.toString(), {
        signal: ctl.signal,
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) throw new Error(res.statusText);
      const data = await res.json();
      if (ctl.signal.aborted) return;
      const items: unknown[] = Array.isArray(data) ? data : data.results;
      const rows = items.map((raw) => this.normalizeItem(raw));
      this.cacheLabels(rows);
      const start = page === 1 ? 0 : this.remoteOptions.length;
      this.remoteOptions = start ? [...this.remoteOptions, ...rows] : rows;
      this.nextPage = rows.length > 0 && data?.pagination?.more === true ? page + 1 : undefined;
      if (page === 1) this.highlightedIndex = this.firstHighlight(rows);
      else if (this.advanceOnLoad && this.nextEnabled(this.highlightedIndex, 1) >= start) {
        this.highlightedIndex = this.nextEnabled(this.highlightedIndex, 1);
        this.scrollHighlightedIntoView();
      }
    } catch {
      if (!ctl.signal.aborted) {
        // The next opening, scroll or ArrowDown tries again.
        this.failed = true;
        this.everFetched = false;
      }
    } finally {
      if (this.abortCtl === ctl) {
        this.loading = false;
        this.advanceOnLoad = false;
      }
    }
  }

  // Accepts our shape and select2's {id, text} so existing Django endpoints
  // (django-select2, admin autocomplete views) work unmodified.
  private normalizeItem(raw: any): AutocompleteOption {
    const value = String(raw?.value ?? raw?.id ?? '');
    return {
      value,
      label: String(raw?.label ?? raw?.text ?? value),
      supportingText: raw?.supportingText ?? raw?.supporting_text ?? undefined,
      disabled: !!raw?.disabled,
    };
  }

  // --- open/close -----------------------------------------------------------

  // While typing a multi-select filter, the first Down enters the results.
  private firstHighlight(rows: AutocompleteOption[]) {
    if (this.multiple && this.query() && !this.advanceOnLoad) return -1;
    if (this.isCleared()) return -1; // Enter would pick what nobody asked for
    return rows.findIndex((o) => !o.disabled);
  }

  /** The next row after `from` that can be picked, or -1. */
  private nextEnabled(from: number, delta: 1 | -1): number {
    const rows = this.displayedOptions();
    let i = from + delta;
    while (rows[i]?.disabled) i += delta;
    return rows[i] ? i : -1;
  }

  /** The text of a single value is deleted. */
  private isCleared(): boolean {
    return !this.multiple && this.dirty && !this.inputText.trim();
  }

  private setOpen(open: boolean) {
    if (this.open === open) return;
    if (open && (this.disabled || this.readOnly)) return;
    this.open = open;
    this.openChange.emit({ open });
    if (open) {
      const displayed = this.displayedOptions();
      const selected = this.multiple ? null : this.value;
      const selIdx = displayed.findIndex((o) => o.value === selected);
      this.highlightedIndex = selIdx >= 0 ? selIdx : this.firstHighlight(displayed);
      if (this.src && !this.dirty && !this.everFetched && this.minChars === 0) this.fetchRemote('');
    }
  }

  /** A field for tags without suggestions has nothing to open. */
  private isListed(): boolean {
    return this.open && (!this.takesTags() || this.displayedOptions().length > 0 || !!this.statusText());
  }

  /** Drive the manual popover + anchored tracking from the `open` state. */
  private syncPopup() {
    const popup = this.popupEl;
    const anchor = this.fieldEl;
    // The server has no popovers.
    if (!popup?.showPopover || !anchor) return;
    const isOpen = popup.matches(':popover-open');
    const open = this.isListed();
    if (open && !isOpen) {
      popup.style.minWidth = `${Math.round(anchor.getBoundingClientRect().width)}px`;
      popup.showPopover();
      this.stopTracking = trackAnchored(popup, anchor, {
        placement: 'bottom-start',
        offset: 4,
        maxHeight: 320,
      });
    } else if (!open && isOpen) {
      popup.hidePopover();
      this.stopTracking?.();
      this.stopTracking = undefined;
    }
  }

  // --- committing -----------------------------------------------------------

  private setInput(text: string) {
    if (this.src && this.dirty) this.resetRemote();
    this.inputText = text;
    this.dirty = false;
    if (this.inputEl) this.inputEl.value = text;
  }

  private refreshInputFromValue() {
    if (this.multiple) return; // multi input is only ever the query
    if (this.dirty) return;
    this.setInput(this.labelFor(this.value));
  }

  private emitChange(changed = true) {
    const values = this.multiple ? this.values : this.value ? [this.value] : [];
    this.valueChange.emit({ value: this.value, values });
    if (changed) dispatchNativeEvents(this.el, { input: true, change: true });
  }

  private pick(o: AutocompleteOption) {
    if (o.disabled || this.disabled || this.readOnly) return;
    this.labelCache.set(o.value, o.label);
    if (this.multiple) {
      const set = new Set(this.values);
      if (!set.has(o.value) && this.isFull()) return;
      set.has(o.value) ? set.delete(o.value) : set.add(o.value);
      this.values = [...set];
      this.setInput('');
      if (this.src && !this.everFetched && !this.minChars) this.fetchRemote('');
      if (!this.src) this.highlightedIndex = this.indexOf(o);
      this.emitChange();
      this.inputEl?.focus();
      return; // stays open
    }
    const changed = this.value !== o.value;
    this.value = o.value;
    this.setInput(o.label);
    this.setOpen(false);
    this.emitChange(changed);
    this.inputEl?.focus();
  }

  private isFull(): boolean {
    return this.multiple && this.maxItems != null && this.values.length >= this.maxItems;
  }

  private indexOf(o: AutocompleteOption): number {
    return this.displayedOptions().findIndex((x) => x.value === o.value);
  }

  private removeValue(v: string) {
    if (this.disabled || this.readOnly) return;
    if (!this.values.includes(v)) return;
    this.values = this.values.filter((x) => x !== v);
    this.emitChange();
  }

  private clear = (e?: Event) => {
    e?.stopPropagation();
    if (this.src) this.resetRemote();
    if (this.multiple) {
      if (!this.values.length) return;
      this.values = [];
    } else {
      if (!this.value) return;
      this.value = '';
    }
    this.setInput('');
    if (this.src && this.open && !this.minChars) this.fetchRemote('');
    this.emitChange();
    this.inputEl?.focus();
  };

  /** Leave the input: an empty one clears the value. */
  private settleInput() {
    if (this.takesTags()) {
      this.takeText(this.inputText, true);
      return;
    }
    const cleared = this.isCleared() && !!this.value;
    if (cleared) this.value = '';
    this.revertInput();
    if (cleared) this.emitChange();
  }

  /** Discard uncommitted text (single reverts to the committed label). */
  private revertInput() {
    if (this.multiple) this.setInput('');
    else this.setInput(this.labelFor(this.value));
  }

  // --- tags -------------------------------------------------------------------

  private takesTags(): boolean {
    return this.multiple && this.customValues;
  }

  private split(text: string): string[] {
    return Array.from(text).reduce<string[]>((parts, char) => {
      if (char === '\n' || char === '\r' || this.separators.includes(char)) parts.push('');
      else parts[parts.length - 1] += char;
      return parts;
    }, ['']);
  }

  /** Adds new tags, without the ones that are there in any case of letters, and
   *  gives back what has no place. */
  private addTags(texts: string[]): string[] {
    const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
    const values = [...this.values];
    const added: string[] = [];
    const twice: string[] = [];
    const left: string[] = [];
    for (const text of texts.map((t) => t.trim()).filter(Boolean)) {
      const known = [...(this.options ?? this.slottedOptions), ...this.remoteOptions].find((o) => same(o.label, text));
      const value = known?.value ?? text;
      if (known?.disabled) left.push(text);
      else if (values.some((v) => same(v, value))) twice.push(text);
      else if (this.maxItems != null && values.length >= this.maxItems) left.push(text);
      else {
        if (known) this.labelCache.set(value, known.label);
        values.push(value);
        added.push(text);
      }
    }
    this.announced = [
      added.length && `${gettext('Added')}: ${added.join(', ')}`,
      twice.length && `${gettext('Already there')}: ${twice.join(', ')}`,
    ].filter(Boolean).join('. ');
    if (added.length) {
      this.values = values;
      this.emitChange();
    }
    return left;
  }

  /** Adds the finished part of the text, or all of it. */
  private takeText(text: string, all: boolean) {
    const parts = this.split(text);
    const rest = all ? '' : parts.pop()!;
    const left = this.addTags(parts);
    this.setInput([...left, rest.trimStart()].filter(Boolean).join(`${this.separators[0] ?? ','} `));
    // What is left is still to be edited.
    this.dirty = !!this.inputText;
  }

  private handlePaste = (e: ClipboardEvent) => {
    const text = e.clipboardData?.getData('text') ?? '';
    if (!this.takesTags() || this.disabled || this.readOnly || this.split(text).length < 2) return;
    e.preventDefault();
    const { selectionStart, selectionEnd, value } = this.inputEl!;
    this.takeText(value.slice(0, selectionStart!) + text + value.slice(selectionEnd!), true);
  };

  /** With an input method, the text is ready only now. */
  private handleCompositionEnd = () => {
    const text = this.inputEl!.value;
    if (this.takesTags() && this.split(text).length > 1) this.takeText(text, false);
  };

  // --- input events -----------------------------------------------------------

  private handleInput = (e: InputEvent) => {
    let text = (e.target as HTMLInputElement).value;
    this.announced = '';
    if (this.takesTags() && !e.isComposing && this.split(text).length > 1) {
      this.takeText(text, false);
      text = this.inputText;
    }
    this.inputText = text;
    this.dirty = true;
    const enough = !this.src || text.trim().length >= this.minChars;
    // Invalidate the previous request immediately, before the debounce.
    if (this.src) this.resetRemote(enough);
    this.setOpen(true);
    if (enough) {
      this.scheduleSearch();
      if (!this.src) {
        this.highlightedIndex = this.firstHighlight(this.displayedOptions());
      }
    }
  };

  private handleFocus = (e: FocusEvent) => {
    markTabbed(e);
    // Select-all so typing replaces the committed label instead of appending.
    if (!this.multiple && this.inputEl?.value) this.inputEl.select();
  };

  private handleFocusOut = (e: FocusEvent) => {
    const next = e.relatedTarget as Node | null;
    if (next && this.el.shadowRoot?.contains(next)) return;
    if (next && this.el.contains(next)) return;
    this.setOpen(false);
    this.settleInput();
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    // 229: Safari ends the composition before the Enter that has ended it.
    if (this.disabled || this.readOnly || e.isComposing || e.keyCode === 229) return;
    const displayed = this.displayedOptions();

    switch (e.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        e.preventDefault();
        if (!this.open) {
          this.setOpen(true);
          return;
        }
        const delta = e.key === 'ArrowDown' ? 1 : -1;
        if (!displayed.length) {
          if (delta > 0 && this.failed) this.fetchRemote(this.query());
          this.advanceOnLoad = this.loading && delta > 0;
          return;
        }
        let next = this.nextEnabled(this.highlightedIndex, delta);
        if (next < 0 && delta > 0 && this.nextPage) {
          this.advanceOnLoad = true;
          if (!this.loading) this.fetchRemote(this.query(), this.nextPage);
          return;
        }
        if (next < 0) next = this.nextEnabled(delta > 0 ? -1 : displayed.length, delta);
        this.highlightedIndex = next;
        this.scrollHighlightedIntoView();
        return;
      }
      case ' ':
      case 'Enter': {
        if (e.key === ' ') {
          if (!this.open || !this.multiple) return;
          // Let a space start another word unless an arrow picked a row.
          if (this.highlightedIndex < 0) {
            if (this.takesTags()) return;
            if (displayed.length !== 1 || this.nextPage) return;
            if (this.inputEl?.selectionStart !== this.inputText.length) return;
            if (this.matches(displayed[0], `${this.query().toLowerCase()} `)) return;
          }
        } else if (!this.open) {
          // Native parity: Enter in a closed field submits the surrounding
          // form (implicit submission doesn't cross the shadow boundary).
          this.internals.form?.requestSubmit();
          return;
        }
        e.preventDefault();
        if (this.isCleared() && this.highlightedIndex < 0) {
          this.setOpen(false);
          this.settleInput();
          return;
        }
        if (this.takesTags() && this.highlightedIndex < 0 && this.query()) {
          this.takeText(this.inputText, true);
          return;
        }
        const o = displayed[e.key === ' ' ? Math.max(0, this.highlightedIndex) : this.highlightedIndex];
        if (o && !e.repeat) this.pick(o);
        return;
      }
      case 'Escape': {
        if (this.open) {
          e.preventDefault();
          this.setOpen(false);
          this.revertInput();
        }
        return;
      }
      case 'Tab': {
        this.setOpen(false);
        this.settleInput();
        return;
      }
      case 'Backspace': {
        if (this.multiple && !this.inputEl?.value && this.values.length) {
          e.preventDefault();
          // The last one is out of sight: show it first.
          if (!this.expanded && hiddenChips(this.values, this.maxChips)) this.expanded = true;
          else this.removeValue(this.values[this.values.length - 1]);
        }
        return;
      }
    }
  };

  private handleShellClick = (e: MouseEvent) => {
    if (this.disabled || this.readOnly) return;
    const path = e.composedPath();
    if (path.some((n) => n instanceof HTMLElement
        && ((n as HTMLElement).tagName === 'MATERIAL-ICON-BUTTON'
            || (n as HTMLElement).matches?.('.chip-remove, .chip-more')))) {
      return;
    }
    this.inputEl?.focus();
    this.setOpen(true);
  };

  private toggleMenu = (e?: Event) => {
    e?.stopPropagation();
    if (this.open) {
      this.setOpen(false);
      this.inputEl?.focus();
    } else {
      this.inputEl?.focus();
      this.setOpen(true);
    }
  };

  private scrollHighlightedIntoView() {
    requestAnimationFrame(() => {
      this.popupEl
        ?.querySelector(`#opt-${this.highlightedIndex}`)
        ?.scrollIntoView({ block: 'nearest' });
    });
  }

  // --- render -----------------------------------------------------------------

  private renderMatch(label: string) {
    const q = this.query();
    if (!q) return label;
    const idx = label.toLowerCase().indexOf(q.toLowerCase());
    if (idx < 0) return label;
    return [
      label.slice(0, idx),
      <span class="match">{label.slice(idx, idx + q.length)}</span>,
      label.slice(idx + q.length),
    ];
  }

  /** The line in place of the options, or under them. */
  private statusText(): string {
    if (this.loading) return this.loadingLabel || gettext('Loading…');
    if (this.src && this.query().length < this.minChars) {
      return gettext('Type at least %s characters').replace('%s', String(this.minChars));
    }
    if (this.failed) return this.loadErrorLabel || gettext('The results could not be loaded');
    if (this.takesTags()) {
      const q = this.query().toLowerCase();
      const known = [...this.values, ...this.displayedOptions().map((o) => o.label)].some((t) => t.toLowerCase() === q);
      return q && !known && !this.isFull() ? gettext('Enter adds “%s”').replace('%s', this.query()) : '';
    }
    return this.displayedOptions().length ? '' : this.noResultsLabel || gettext('No results');
  }

  private renderPopup() {
    const displayed = this.displayedOptions();
    const status = this.statusText();
    const full = this.isFull();

    return (
      <div
        class="popup md-popup"
        popover="manual"
        role="listbox"
        id="listbox"
        tabindex="-1"
        aria-multiselectable={this.multiple ? 'true' : null}
        aria-label={controlName(this) ?? this.label}
        ref={(el) => (this.popupEl = el)}
        onMouseDown={keepFocus}
        onScroll={this.loadMore}
      >
        {displayed.map((o, i) => {
          const selected = this.multiple ? this.values.includes(o.value) : o.value === this.value;
          const disabled = o.disabled || (full && !selected);
          return (
            <div
              class={{
                row: true,
                [rowMark()]: i === this.highlightedIndex,
                selected,
                disabled: !!disabled,
              }}
              role="option"
              id={`opt-${i}`}
              aria-selected={this.multiple ? null : (selected ? 'true' : 'false')}
              aria-checked={this.multiple ? (selected ? 'true' : 'false') : null}
              aria-disabled={disabled ? 'true' : null}
              data-ripple
              onClick={() => this.pick(o)}
            >
              <Ripple />
              {(this.multiple || selected) && (
                <span class="row-icon" aria-hidden="true">
                  {!this.multiple ? 'check' : selected ? 'check_box' : 'check_box_outline_blank'}
                </span>
              )}
              <span class="row-text">
                <span class="row-label">{this.renderMatch(o.label)}</span>
                {o.supportingText && <span class="row-supporting">{o.supportingText}</span>}
              </span>
            </div>
          );
        })}
        {status && (
          <div
            class={this.loading && displayed.length ? 'status loading-more' : 'status'}
            role="presentation"
          >
            {status}
          </div>
        )}
      </div>
    );
  }

  render() {
    const hasSelection = this.multiple ? this.values.length > 0 : !!this.value;
    const locked = this.disabled || this.readOnly;
    const suggests = !this.takesTags() || !!this.src || this.staticOptions().length > 0;
    const error = this.error || this.nativeError;
    const tone: FieldTone = this.disabled ? 'disabled' : error ? 'error' : 'idle';
    const limit = this.isFull() ? limitText(this.maxItems!) : '';
    const subText = error ? this.errorText || (this.nativeError && this.nativeErrorText)
      : [this.helpText, limit].filter(Boolean).join(' · ');
    // Chips take the place of the placeholder.
    const placeholder = this.multiple && hasSelection ? undefined : this.placeholder;

    const input = (
      <input
        id="input"
        class="input"
        ref={(el) => (this.inputEl = el)}
        type="text"
        role="combobox"
        autocomplete="off"
        spellcheck={false}
        value={this.inputText}
        placeholder={placeholder}
        disabled={this.disabled}
        readOnly={this.readOnly}
        aria-label={controlName(this) ?? this.label}
        aria-autocomplete="list"
        aria-haspopup="listbox"
        aria-expanded={this.isListed() ? 'true' : 'false'}
        aria-controls="listbox"
        aria-activedescendant={this.open && this.highlightedIndex >= 0 ? `opt-${this.highlightedIndex}` : undefined}
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={subText ? 'description' : null}
        aria-required={this.required ? 'true' : null}
        onInput={this.handleInput}
        onFocus={this.handleFocus}
        onKeyDown={this.handleKeyDown}
        onPaste={this.handlePaste}
        onCompositionend={this.handleCompositionEnd}
      />
    );

    return (
      <Host onFocusout={this.handleFocusOut}>
        <Field
          ref={(el) => (this.fieldEl = el)}
          variant={this.variant}
          tone={tone}
          label={this.label}
          required={this.required}
          floated={!!(hasSelection || this.inputText || placeholder)}
          leading={this.leadingIcon && (
            <span class="icon" aria-hidden="true">{this.leadingIcon}</span>
          )}
          trailing={[
            this.loading && <span class="icon spinner" aria-hidden="true">progress_activity</span>,
            this.clearable && hasSelection && !locked && (
              <material-icon-button
                size="s"
                variant="standard"
                icon="close"
                aria-label={this.clearLabel || gettext('Clear selection')}
                onClick={this.clear}
                onMouseDown={keepFocus}
              />
            ),
            suggests && <material-icon-button
              size="s"
              variant="standard"
              icon="arrow_drop_down"
              aria-label={this.openLabel || gettext('Open list')}
              disabled={this.disabled}
              class={this.open ? 'chevron open' : 'chevron'}
              onClick={this.toggleMenu}
              onMouseDown={keepFocus}
            />,
          ]}
          onClick={this.handleShellClick}
        >
          {this.multiple ? (
            <div class="chips">
              <FieldChips
                values={this.values}
                labelFor={(v) => this.labelFor(v)}
                disabled={locked}
                max={this.maxChips}
                expanded={this.expanded}
                onExpand={(expanded) => (this.expanded = expanded)}
                onRemove={(v, e) => { e.stopPropagation(); this.removeValue(v); }}
              />
              {input}
            </div>
          ) : input}
        </Field>
        <Supporting tone={tone} text={subText || undefined} alert={error} />

        <Live text={this.announced || (this.isListed() ? limit || this.statusText() || resultCount(this.displayedOptions().length) : '')} />
        {this.renderPopup()}

        {/* Slotted material-options are data only — never displayed. */}
        <div class="option-source" hidden>
          <slot onSlotchange={this.handleSlotChange} />
        </div>
      </Host>
    );
  }
}
