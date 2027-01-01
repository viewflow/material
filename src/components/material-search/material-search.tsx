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
  AttachInternals,
  h,
} from '@stencil/core';
import { controlName } from '../../utils/form-events';
import { rowMark } from '../../utils/field';
import { Live, resultCount } from '../../utils/live';
import { gettext } from '../../utils/i18n';
import { positionAnchored, trackAnchored, AnchorPositionOptions } from '../../utils/anchor-position';
import { reducedMotion, SPATIAL } from '../../utils/motion';
import { Ripple } from '../../utils/ripple';
import { passFocus } from '../../utils/focus';

// MD3 Search (contained style) — the standalone search bar + search view
// pair from m3.material.io/components/search. The bar is a 56dp pill on
// `surface container high`; focusing it opens the search view with
// suggestions/results:
//
//   - docked (medium/expanded windows): a rounded results container tracks
//     2dp below the bar, capped at 2/3 of the viewport height;
//   - full-screen (compact windows): the whole component expands into a
//     fixed overlay on `surface container low` — back arrow, input, clear,
//     results below. `layout="auto"` (default) switches on viewport width.
//
// Spec: docs/wiki/specs/google-material/search/ (bar + view token sets).
//
// Suggestions come from the same three sources as material-autocomplete:
//   1. Slotted <material-option> — server-rendered (Django/Unpoly swappable).
//      `leading-icon`, `supporting-text`, `data-section` ("Recent", …) and
//      `data-href` are honored. With `src` set they still show for the empty
//      query — the natural place for recent searches.
//   2. The `items` property — [{label, value?, icon?, avatar?, avatarName?,
//      supportingText?, section?, href?}, …] set from JS.
//   3. `src` — a JSON endpoint queried with `?q=` (debounced, aborted).
//
// Unlike autocomplete this is not an FK picker: free text IS the value.
// The component is form-associated and posts `name=<query>`; Enter (with no
// active suggestion) submits the surrounding form, so a plain Django search
// view works with zero JS. Items with `href` navigate through a temporary
// light-DOM anchor so Unpoly's document-level click delegation sees it
// (same pattern as material-command-palette).
//
// The listbox lives in this shadow root (combobox pattern — focus stays in
// the input, aria-activedescendant cannot cross shadow boundaries).

export type MaterialSearchLayout = 'auto' | 'docked' | 'fullscreen';

export interface SearchItem {
  /** Committed into the input when picked; defaults to `label`. */
  value?: string;
  label: string;
  /** Material Symbols ligature shown before the label. */
  icon?: string;
  /** Avatar image URL (wins over `avatarName`). */
  avatar?: string;
  /** Name rendered as an auto-colored initials avatar. */
  avatarName?: string;
  supportingText?: string;
  /** Group label — consecutive items with the same section share a header. */
  section?: string;
  /** Navigate on pick instead of committing text. */
  href?: string;
  disabled?: boolean;
}

interface MaterialOptionLike extends HTMLElement {
  value: string;
  label?: string;
  leadingIcon?: string;
  supportingText?: string;
  disabled: boolean;
}

const COMPACT_MQ = '(max-width: 599px)';

@Component({
  tag: 'material-search',
  styleUrl: 'material-search.css',
  shadow: true,
  formAssociated: true,
})
export class MaterialSearch {
  @Element() el!: HTMLElement;
  @AttachInternals() internals!: ElementInternals;

  @Prop({ reflect: true }) name?: string;
  /** "Search" when it isn't given. */
  @Prop() placeholder?: string;
  @Prop({ mutable: true, reflect: true }) value = '';
  @Prop({ mutable: true, reflect: true }) disabled = false;

  /** Show the × button while there is text (spec: optional clear icon). */
  @Prop() clearable = true;

  /** Suggestions provided from JS instead of slotted material-options. */
  @Prop() items?: SearchItem[];

  /** Remote JSON endpoint; the server filters (`?q=` appended). */
  @Prop() src?: string;
  @Prop({ attribute: 'query-param' }) queryParam = 'q';
  @Prop() debounce = 250;
  @Prop({ attribute: 'min-chars' }) minChars = 0;

  /** View layout: auto = full-screen on compact viewports, docked otherwise. */
  @Prop({ reflect: true }) layout: MaterialSearchLayout = 'auto';

  /** `up-target` copied to the navigation anchor for href suggestions. */
  @Prop({ attribute: 'up-target' }) upTarget?: string;

  @Prop({ attribute: 'aria-label' }) ariaLabel?: string;
  @Prop() noResultsLabel = '';
  @Prop() loadingLabel = '';
  /** Shown when `src` did not answer or its answer cannot be read. */
  @Prop() loadErrorLabel = '';
  @Prop() clearLabel = '';
  @Prop() backLabel = '';

  @State() open = false;
  @State() compact = false;
  @State() highlightedIndex = -1;
  @State() loading = false;
  @State() failed = false;
  @State() remoteItems: SearchItem[] = [];
  @State() slotRevision = 0;

  @Event() materialSearchInput!: EventEmitter<{ query: string }>;
  @Event() materialSearchSubmit!: EventEmitter<{ query: string }>;
  @Event({ cancelable: true }) materialSelect!: EventEmitter<{ item: SearchItem }>;
  @Event() openChange!: EventEmitter<{ open: boolean }>;

  private defaultValue = '';
  private inputEl?: HTMLInputElement;
  private popupEl?: HTMLElement;
  private barEl?: HTMLElement;
  private listEl?: HTMLElement;
  private stopTracking?: () => void;
  private searchTimer = 0;
  private abortCtl?: AbortController;
  private everFetched = false;
  private compactMq?: MediaQueryList;

  // --- lifecycle ----------------------------------------------------------

  componentWillLoad() {
    passFocus(this.el);
    this.defaultValue = this.value;
    this.readSlottedItems();
  }

  connectedCallback() {
    this.syncFormValue();
    // Create the MQL here, not in componentWillLoad: connectedCallback runs
    // FIRST, so attaching the listener before creating the list left the
    // component blind to viewport changes (stuck docked on a shrunk window).
    if (!this.compactMq && typeof window !== 'undefined' && 'matchMedia' in window) {
      this.compactMq = window.matchMedia(COMPACT_MQ);
      this.compact = this.compactMq.matches;
    }
    this.compactMq?.addEventListener('change', this.onCompactChange);
  }

  disconnectedCallback() {
    window.clearTimeout(this.searchTimer);
    this.abortCtl?.abort();
    this.stopTracking?.();
    this.compactMq?.removeEventListener('change', this.onCompactChange);
  }

  /** Where the bar was before the fullscreen view came or went. */
  private barFrom?: DOMRect;
  private fullscreen = false;

  componentWillRender() {
    const fullscreen = this.open && this.isFullscreen();
    if (fullscreen !== this.fullscreen) this.barFrom = this.barEl?.getBoundingClientRect();
    this.fullscreen = fullscreen;
  }

  componentDidRender() {
    this.syncPopup();
    if (this.barFrom && !reducedMotion()) this.moveBar(this.barFrom);
    this.barFrom = undefined;
  }

  /** The bar springs to its new place, and the fullscreen view fades in. */
  private moveBar(from: DOMRect) {
    const bar = this.barEl!;
    bar.getAnimations().forEach((a) => a instanceof CSSTransition && a.finish());
    const to = bar.getBoundingClientRect();
    const side = getComputedStyle(bar).direction === 'rtl' ? 'right' : 'left';
    bar.animate(
      {
        translate: [`${from[side] - to[side]}px ${from.y - to.y}px`, '0 0'],
        width: [`${from.width}px`, `${to.width}px`],
      },
      SPATIAL,
    );
    if (!this.fullscreen) return;
    const frame = bar.parentElement!;
    frame.animate([{ backgroundColor: 'transparent' }, {}], 150);
    frame.querySelector('.sheet')!.animate({ opacity: [0, 1] }, 150);
  }

  private onCompactChange = (e: MediaQueryListEvent) => {
    this.compact = e.matches;
  };

  private isFullscreen(): boolean {
    return this.layout === 'fullscreen' || (this.layout === 'auto' && this.compact);
  }

  // --- form plumbing --------------------------------------------------------

  @Watch('value')
  @Watch('disabled')
  syncFormValue() {
    this.internals.setFormValue(this.disabled ? null : (this.value ?? ''));
  }

  formDisabledCallback(d: boolean) {
    this.disabled = d;
  }

  formResetCallback() {
    this.value = this.defaultValue;
    if (this.inputEl) this.inputEl.value = this.defaultValue;
  }

  formStateRestoreCallback(state: string | null) {
    this.value = state ?? '';
  }

  // --- suggestion sources ----------------------------------------------------

  private slottedItems: SearchItem[] = [];

  private readSlottedItems() {
    const nodes = Array.from(
      this.el.querySelectorAll<HTMLElement>('material-option'),
    ) as MaterialOptionLike[];
    this.slottedItems = nodes.map((o) => ({
      value: o.value || undefined,
      label: (o.label ?? o.textContent ?? '').trim(),
      icon: o.leadingIcon,
      supportingText: o.supportingText,
      section: o.dataset.section,
      href: o.dataset.href,
      avatar: o.dataset.avatar,
      avatarName: o.dataset.avatarName,
      disabled: !!o.disabled,
    }));
  }

  private handleSlotChange = () => {
    this.readSlottedItems();
    this.slotRevision++;
  };

  private staticItems(): SearchItem[] {
    return this.items ?? this.slottedItems;
  }

  /** Rows currently shown. Empty query always shows the static list (recent
   *  searches / entry points); with `src`, typing switches to remote results. */
  private displayedItems(): SearchItem[] {
    const q = this.value.trim().toLowerCase();
    if (!q) return this.staticItems();
    if (this.src) return this.remoteItems;
    return this.staticItems().filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        (i.supportingText ?? '').toLowerCase().includes(q),
    );
  }

  /** The results of another query must not be shown or picked. */
  @Watch('value')
  dropResults() {
    window.clearTimeout(this.searchTimer);
    this.abortCtl?.abort();
    this.abortCtl = undefined;
    this.loading = false;
    this.failed = false;
    this.everFetched = false;
    this.remoteItems = [];
    this.highlightedIndex = -1;
  }

  // --- remote search ----------------------------------------------------------

  private scheduleSearch() {
    window.clearTimeout(this.searchTimer);
    const q = this.value.trim();
    if (!this.src || !q || q.length < this.minChars) return;
    this.loading = true;
    this.searchTimer = window.setTimeout(() => this.fetchRemote(q), this.debounce);
  }

  private async fetchRemote(q: string) {
    this.abortCtl?.abort();
    const ctl = (this.abortCtl = new AbortController());
    this.loading = true;
    this.failed = false;
    this.everFetched = true;
    try {
      const url = new URL(this.src!, document.baseURI);
      url.searchParams.set(this.queryParam, q);
      const res = await fetch(url.toString(), {
        signal: ctl.signal,
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) throw new Error(res.statusText);
      const data = await res.json();
      const items: unknown[] = Array.isArray(data) ? data : data.results;
      if (ctl.signal.aborted) return;
      this.remoteItems = items.map((raw) => this.normalizeItem(raw));
      this.highlightedIndex = this.remoteItems.length ? 0 : -1;
    } catch {
      if (ctl.signal.aborted) return;
      // ArrowDown, a click on the bar, or the next opening tries again.
      this.failed = true;
      this.everFetched = false;
      this.remoteItems = [];
    } finally {
      if (this.abortCtl === ctl) this.loading = false;
    }
  }

  // Accepts our shape and select2's {id, text} like material-autocomplete.
  private normalizeItem(raw: any): SearchItem {
    return {
      value: raw?.value ?? raw?.id ?? undefined,
      label: String(raw?.label ?? raw?.text ?? raw?.value ?? raw?.id ?? ''),
      icon: raw?.icon ?? undefined,
      avatar: raw?.avatar ?? undefined,
      avatarName: raw?.avatarName ?? raw?.avatar_name ?? undefined,
      supportingText: raw?.supportingText ?? raw?.supporting_text ?? undefined,
      section: raw?.section ?? undefined,
      href: raw?.href ?? raw?.url ?? undefined,
      disabled: !!raw?.disabled,
    };
  }

  // --- open/close --------------------------------------------------------------

  private setOpen(open: boolean) {
    if (this.open === open) return;
    if (open && this.disabled) return;
    this.open = open;
    this.openChange.emit({ open });
    if (open) {
      this.highlightedIndex = -1;
      const q = this.value.trim();
      if (this.src && q.length >= Math.max(this.minChars, 1) && !this.everFetched && !this.loading) {
        this.fetchRemote(q);
      }
    }
  }

  /** Drive the docked popover from `open`; the fullscreen view is pure CSS. */
  private syncPopup() {
    const popup = this.popupEl;
    const anchor = this.barEl;
    // The server has no popovers.
    if (!popup?.showPopover || !anchor) return;
    const shouldShow = this.open && !this.isFullscreen();
    const isOpen = popup.matches(':popover-open');
    if (shouldShow && !isOpen) {
      const opts: AnchorPositionOptions = {
        placement: 'bottom-start',
        offset: 2, // spec: 2dp bar-to-results gap
        maxHeight: Math.round((window.innerHeight * 2) / 3), // spec: 2/3 screen max
      };
      popup.style.minWidth = `${Math.round(anchor.getBoundingClientRect().width)}px`;
      popup.showPopover();
      this.stopTracking = trackAnchored(popup, anchor, opts);
      // The bar widens on focus (--md-motion-spatial, 350ms); re-measure once
      // that settles so the popup matches the final geometry.
      window.setTimeout(() => {
        if (!this.open || !popup.matches(':popover-open')) return;
        popup.style.minWidth = `${Math.round(anchor.getBoundingClientRect().width)}px`;
        positionAnchored(popup, anchor, opts);
      }, 400);
    } else if (!shouldShow && isOpen) {
      popup.hidePopover();
      this.stopTracking?.();
      this.stopTracking = undefined;
    }
  }

  private close(refocus: boolean) {
    this.setOpen(false);
    if (refocus) this.inputEl?.focus();
    else this.inputEl?.blur();
  }

  // --- actions --------------------------------------------------------------------

  private submit() {
    this.materialSearchSubmit.emit({ query: this.value });
    this.setOpen(false);
    this.internals.form?.requestSubmit();
  }

  private pick(item: SearchItem) {
    if (item.disabled || this.disabled) return;
    const ev = this.materialSelect.emit({ item });
    if (ev.defaultPrevented) return;
    if (item.href) {
      this.setOpen(false);
      // Real light-DOM anchor so Unpoly's document-level delegation sees it.
      const a = document.createElement('a');
      a.href = item.href;
      if (this.upTarget) a.setAttribute('up-target', this.upTarget);
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }
    this.value = item.value ?? item.label;
    if (this.inputEl) this.inputEl.value = this.value;
    this.submit();
  }

  private clear = (e?: Event) => {
    e?.stopPropagation();
    if (!this.value) return;
    this.value = '';
    if (this.inputEl) this.inputEl.value = '';
    this.highlightedIndex = -1;
    this.materialSearchInput.emit({ query: '' });
    this.inputEl?.focus();
  };

  // --- input events -----------------------------------------------------------------

  private handleInput = (e: InputEvent) => {
    this.value = (e.target as HTMLInputElement).value;
    this.highlightedIndex = -1;
    this.scheduleSearch();
    this.setOpen(true);
    this.materialSearchInput.emit({ query: this.value });
  };

  private handleFocus = () => {
    this.setOpen(true);
  };

  private handleFocusOut = (e: FocusEvent) => {
    const next = e.relatedTarget as Node | null;
    if (next && this.el.shadowRoot?.contains(next)) return;
    if (next && this.el.contains(next)) return;
    // A focus transition can be dispatched while Stencil is reconciling the
    // view (for example when the leading affordance swaps). Defer the state
    // change out of that render pass to avoid a re-entrant render.
    requestAnimationFrame(() => this.setOpen(false));
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (this.disabled) return;
    const displayed = this.displayedItems();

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
          if (delta > 0) this.retry();
          return;
        }
        const from = this.highlightedIndex < 0 ? (delta > 0 ? -1 : 0) : this.highlightedIndex;
        this.highlightedIndex = (from + delta + displayed.length) % displayed.length;
        this.scrollHighlightedIntoView();
        return;
      }
      case 'Enter': {
        e.preventDefault();
        const item = this.open ? displayed[this.highlightedIndex] : undefined;
        if (item) this.pick(item);
        else this.submit();
        return;
      }
      case 'Escape': {
        if (this.open) {
          e.preventDefault();
          this.close(true);
        }
        return;
      }
      case 'Tab': {
        this.setOpen(false);
        return;
      }
    }
  };

  private retry() {
    if (this.failed) this.fetchRemote(this.value.trim());
  }

  private handleBarClick = () => {
    if (this.disabled) return;
    this.inputEl?.focus();
    if (this.open) this.retry();
    else this.setOpen(true);
  };

  private scrollHighlightedIntoView() {
    requestAnimationFrame(() => {
      this.listEl
        ?.querySelector(`#opt-${this.highlightedIndex}`)
        ?.scrollIntoView({ block: 'nearest' });
    });
  }

  // --- render ---------------------------------------------------------------------------

  private renderMatch(label: string) {
    const q = this.value.trim();
    if (!q) return label;
    const idx = label.toLowerCase().indexOf(q.toLowerCase());
    if (idx < 0) return label;
    return [
      label.slice(0, idx),
      <span class="match">{label.slice(idx, idx + q.length)}</span>,
      label.slice(idx + q.length),
    ];
  }

  private accessibleName(): string {
    return controlName(this) || this.placeholder || gettext('Search');
  }

  /** The line in place of the suggestions, or under them. */
  private statusText(): string {
    const q = this.value.trim();
    if (this.loading) return this.loadingLabel || gettext('Loading…');
    if (!q) return '';
    if (this.src && q.length < this.minChars) {
      return gettext('Type at least %s characters').replace('%s', String(this.minChars));
    }
    if (this.failed) return this.loadErrorLabel || gettext('The results could not be loaded');
    return this.displayedItems().length ? '' : this.noResultsLabel || gettext('No results');
  }

  private renderList() {
    const displayed = this.displayedItems();
    const status = this.statusText();

    let lastSection: string | undefined;

    return (
      <div
        class="list"
        role="listbox"
        id="listbox"
        aria-label={this.accessibleName()}
        ref={(el) => (this.listEl = el)}
      >
        {displayed.map((item, i) => {
          const header =
            item.section && item.section !== lastSection ? (
              <div class={'section' + (lastSection !== undefined ? ' gap' : '')} role="presentation">
                {item.section}
              </div>
            ) : null;
          lastSection = item.section ?? lastSection;
          return [
            header,
            <div
              class={[
                'row',
                i === this.highlightedIndex ? rowMark() : '',
                item.disabled ? 'disabled' : '',
              ].filter(Boolean).join(' ')}
              role="option"
              id={`opt-${i}`}
              aria-selected={i === this.highlightedIndex ? 'true' : 'false'}
              aria-posinset={i + 1}
              aria-setsize={displayed.length}
              aria-disabled={item.disabled ? 'true' : null}
              data-ripple
              onClick={() => this.pick(item)}
            >
              <Ripple />
              {item.avatar || item.avatarName ? (
                <material-avatar
                  src={item.avatar}
                  name={item.avatarName ?? item.label}
                  aria-hidden="true"
                />
              ) : (
                <span class="icon" aria-hidden="true">
                  {item.icon ?? 'search'}
                </span>
              )}
              <span class="text">
                <span class="label">{this.renderMatch(item.label)}</span>
                {item.supportingText && <span class="supporting-text">{item.supportingText}</span>}
              </span>
              {item.href && <span class="icon go" aria-hidden="true">north_west</span>}
            </div>,
          ];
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
    const fullscreen = this.isFullscreen();
    const viewOpen = this.open;
    const showClear = this.clearable && !!this.value && !this.disabled;
    const backLabel = this.backLabel || gettext('Close search');
    const clearLabel = this.clearLabel || gettext('Clear search');
    const stopBlur = (e: Event) => e.preventDefault();

    const bar = (
      <div
        class="bar"
        part="bar"
        data-ripple={viewOpen ? null : ''}
        ref={(el) => (this.barEl = el)}
        onClick={this.handleBarClick}
      >
        <Ripple />
        {viewOpen ? (
          <material-icon-button
            key="back"
            class="back"
            size="s"
            variant="standard"
            icon="arrow_back"
            aria-label={backLabel}
            onMouseDown={stopBlur as any}
            onClick={(e: Event) => { e.stopPropagation(); this.close(false); }}
          />
        ) : (
          <span key="lead" class="lead-icon" aria-hidden="true">search</span>
        )}
        <input
          ref={(el) => (this.inputEl = el)}
          class="input"
          type="search"
          role="combobox"
          autocomplete="off"
          spellcheck={false}
          value={this.value}
          placeholder={this.placeholder ?? gettext('Search')}
          disabled={this.disabled}
          aria-label={this.accessibleName()}
          aria-autocomplete="list"
          aria-haspopup="listbox"
          aria-expanded={this.open ? 'true' : 'false'}
          aria-controls={this.open ? 'listbox' : undefined}
          aria-activedescendant={this.open && this.highlightedIndex >= 0 ? `opt-${this.highlightedIndex}` : undefined}
          onInput={this.handleInput}
          onFocus={this.handleFocus}
          onKeyDown={this.handleKeyDown}
        />
        {showClear && (
          <material-icon-button
            class="clear"
            size="s"
            variant="standard"
            icon="close"
            aria-label={clearLabel}
            onMouseDown={stopBlur as any}
            onClick={this.clear}
          />
        )}
        <span class="trailing" onMouseDown={stopBlur as any}>
          <slot name="trailing" />
        </span>
      </div>
    );

    return (
      <Host
        class={{
          'view-open': viewOpen,
          'fullscreen': fullscreen && viewOpen,
          'disabled': this.disabled,
        }}
        onFocusout={this.handleFocusOut}
      >
        <div class="frame" role="search">
          {bar}
          {/* Fullscreen results render inline below the bar inside the fixed
              overlay; docked results live in the top-layer popover instead. */}
          {fullscreen && viewOpen && <div class="sheet" key="sheet" tabindex="-1">{this.renderList()}</div>}
        </div>

        <Live text={viewOpen ? this.statusText() || resultCount(this.displayedItems().length) : ''} />
        {/* What scrolls is a stop for Tab by itself; here the arrows do it */}
        <div
          class="popup md-popup"
          popover="manual"
          tabindex="-1"
          ref={(el) => (this.popupEl = el)}
          onMouseDown={(e: MouseEvent) => e.preventDefault()}
        >
          {!fullscreen && viewOpen && this.renderList()}
        </div>

        {/* Slotted material-options are data only — never displayed. */}
        <div class="option-source" hidden>
          <slot onSlotchange={this.handleSlotChange} />
        </div>
      </Host>
    );
  }
}
