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
import { dispatchNativeEvents } from '../../utils/form-events';
import { gettext } from '../../utils/i18n';
import { trackAnchored } from '../../utils/anchor-position';
import { watchChildren } from '../../utils/light-dom';
import { ColumnFilters, DataTableFilterDetail } from './column-filter';
import { ColumnLayout, DataTableColumn, DataTableLayout, readLayout } from './column-layout';

// Data table as progressive enhancement over a server-rendered <table>.
//
// M3 never shipped a data-table spec (it stopped at M2); the rows here are the
// items of its segmented list, with several columns. See the .css file.
//
// The table itself stays in the light DOM and is rendered by the server
// (Django templates, Unpoly fragment swaps) or by any client framework —
// this component adds behavior around it and never touches its structure:
//
//   <material-data-table>
//     <table>
//       <thead><tr>
//         <th class="cell-select">
//           <material-checkbox data-select-all aria-label="Select all"></material-checkbox>
//         </th>
//         <th aria-sort="ascending"><a href="?o=number">Number</a></th>
//         <th class="numeric"><a href="?o=total">Total</a></th>
//       </tr></thead>
//       <tbody>
//         <tr data-row-link>
//           <td class="cell-select"><material-checkbox name="selected" value="42"></material-checkbox></td>
//           <td><a href="/orders/42/">PO-042</a></td>
//           <td class="numeric">$12,000</td>
//         </tr>
//       </tbody>
//     </table>
//     <footer>…pagination links…</footer>
//   </material-data-table>
//
// Sorting is server-driven: the server renders plain <a href="?o=…"> links
// inside <th> and marks the active column with aria-sort — Unpoly (or a full
// page load) handles the rest, no JS involved. For client-side data a <th
// data-sort="…"> with a <button> emits `materialSort` instead and the
// consumer re-renders the rows.
//
// Selection uses real form controls (material-checkbox is form-associated),
// so bulk actions are an ordinary form POST — Django's
// `request.POST.getlist('selected')` sees one entry per checked row. The
// select-all checkbox lives in the header with `data-select-all`; a row's
// checkbox is either marked `data-row-select` or found in the row's first
// cell. A MutationObserver re-syncs header/row state after Unpoly swaps the
// tbody (or any fragment) under this element.
//
// v2 additions, same server-first contract:
//   virtual          — windowed display of a large server-rendered tbody:
//                      off-screen rows go display:none, two spacer rows keep
//                      the scrollbar honest. Rows never leave the DOM, so
//                      selection/form state and fragment swaps keep working.
//                      Needs uniform row heights + a max-height on the host.
//   resizable        — drag a header cell's edge; widths freeze into
//                      table-layout:fixed, `materialColumnResize` lets the
//                      server persist them (re-render as inline styles).
//   reorderable      — drag a header cell sideways; every row's cells move,
//                      `materialColumnReorder` reports {column, from, to}.
//                      Colspan rows (group headers, empty state) are skipped.
//                      With both, a press on the edge of a header cell opens a
//                      menu that does the same without dragging.
//   sticky-start="N" — pin the first N columns during horizontal scroll.
//   tr.row-group     — server-rendered group header row (aggregates included);
//                      click/Enter folds its member rows (until the next
//                      group row). No client-side grouping math.
//   .cell-edit       — an ordinary <input>/<select> in a cell, styled to read
//                      as text until focused; posts with the page form
//                      (Django formsets). Changes are relayed as
//                      `materialCellEdit`.
//   th[data-hide-below="720"]
//                    — responsive columns: hidden while the HOST (container,
//                      not viewport) is narrower than the threshold (px or
//                      rem). While any column is hidden every row gets a
//                      button that folds out an inline detail row with the
//                      hidden fields (never one-column card stacking). Form
//                      controls in the detail copy are display-only — keep
//                      .cell-edit columns always visible.
//   th[data-filter="id"]
//                    — a button in the header opens that part of the page's
//                      GET form as a popover. Apply and Clear submit the form;
//                      nothing is filtered here.
//   layout           — the order, widths and hidden columns of the user, by
//                      data-column. A button with data-table-columns="table-id"
//                      anywhere on the page lets them choose the columns.
//   td > template[data-row-detail]
//                    — extra content for the same disclosure, even when all
//                      columns fit. The attribute can name the row's button.

export interface DataTableSelectionDetail {
  /** `value` of every checked row checkbox, in DOM order. */
  values: string[];
  count: number;
  allSelected: boolean;
}

export interface DataTableSortDetail {
  column: string;
  direction: 'ascending' | 'descending';
}

export interface DataTableColumnResizeDetail {
  /** th's data-column / data-sort, else its index as a string. */
  column: string;
  width: number;
}

export interface DataTableColumnReorderDetail {
  column: string;
  from: number;
  to: number;
}

export interface DataTableGroupToggleDetail {
  /** tr.row-group's data-group value. */
  group: string;
  collapsed: boolean;
}

export interface DataTableCellEditDetail {
  name: string;
  value: string;
}

interface CheckboxLike extends HTMLElement {
  checked: boolean;
  indeterminate: boolean;
  disabled: boolean;
  value: string;
}

/** Not in TypeScript's DOM yet. */
type Labelled = HTMLElement & { ariaLabelledByElements?: readonly Element[] | null };

const CHECKBOX_SELECTOR = 'material-checkbox, input[type="checkbox"]';

@Component({
  tag: 'material-data-table',
  shadow: true,
})
export class MaterialDataTable {
  @Element() el!: HTMLElement;

  /** Keep <thead> pinned while the body scrolls — pair with a max-height
   *  (class or style) on the host, which is the scroll container. */
  @Prop({ reflect: true, attribute: 'sticky-header' }) stickyHeader = false;

  /** Dim the body and ignore pointer input while a fragment loads. */
  @Prop({ reflect: true }) loading = false;

  /** Tighter rows (40dp in place of 56dp) for dense listings. */
  @Prop({ reflect: true }) dense = false;

  /** Allow at most one expanded row group. Initially keep the first open group. */
  @Prop({ reflect: true }) groupAccordion = false;

  /** Windowed display for large tbodies (thousands of rows): rows outside the
   *  viewport are display:none behind two spacer rows. Pair with a max-height
   *  on the host and uniform row heights. */
  @Prop({ reflect: true }) virtual = false;

  /** Drag a header cell's edge to resize its column, or press it for a menu. */
  @Prop({ reflect: true }) resizable = false;

  /** Drag a header cell sideways to reorder columns, or press its edge for a menu. */
  @Prop({ reflect: true }) reorderable = false;

  /** Pin the first N columns while the table scrolls horizontally. */
  @Prop({ attribute: 'sticky-start' }) stickyStart = 0;

  /** The columns as the user has arranged them: an object, or its JSON in the
   *  attribute. Empty turns it on with nothing changed. Store what
   *  `materialLayoutChange` gives and render it here the next time. */
  @Prop({ mutable: true }) layout?: DataTableLayout | string;

  /** Emitted whenever the set of checked rows changes — user toggles, a
   *  select-all sweep, or a fragment swap replacing the rows. */
  @Event() materialSelectionChange!: EventEmitter<DataTableSelectionDetail>;

  /** Emitted on click inside `th[data-sort]` that contains no link (links
   *  mean server-driven sorting and are left to the browser/Unpoly). The
   *  consumer reorders its data and re-renders; this component never
   *  reorders rows itself. */
  @Event() materialSort!: EventEmitter<DataTableSortDetail>;

  /** Emitted after a column got another width. */
  @Event() materialColumnResize!: EventEmitter<DataTableColumnResizeDetail>;

  /** Emitted after a column got another place. */
  @Event() materialColumnReorder!: EventEmitter<DataTableColumnReorderDetail>;

  /** Emitted when a `tr.row-group` is folded/unfolded. */
  @Event() materialGroupToggle!: EventEmitter<DataTableGroupToggleDetail>;

  /** Relays `change` from a `.cell-edit` control. */
  @Event() materialCellEdit!: EventEmitter<DataTableCellEditDetail>;

  /** The user has hidden, moved or resized a column, or has reset them all. */
  @Event() materialLayoutChange!: EventEmitter<{ layout: DataTableLayout }>;

  /** Apply or Clear in the filter of a column. Afterwards its form is sent;
   *  `preventDefault()` keeps it here. */
  @Event({ cancelable: true }) materialFilter!: EventEmitter<DataTableFilterDetail>;

  private observer?: MutationObserver;
  private resizeObs?: ResizeObserver;
  private measured = new WeakSet<Element>();
  private columns = new ColumnLayout();
  private sized = '';
  private sizedRow?: Element;
  private chooser?: HTMLElement;
  private chooserWasOpen = false;
  private syncQueued = false;
  private filters = new ColumnFilters(
    this.el,
    (th) => this.colName(th),
    (detail) => !this.materialFilter.emit(detail).defaultPrevented,
  );
  private lastSelectionKey = '';
  private spacerTop?: HTMLTableRowElement;
  private spacerBottom?: HTMLTableRowElement;
  /** Between the window of virtual rows and the row with the focus. */
  private spacerGap?: HTMLTableRowElement;
  private editedFrom = new WeakMap<Element, string>();
  private withShift = false;
  private lastToggled?: CheckboxLike;
  private scrollRaf = 0;

  /** The table is larger than its place. */
  @State() private scrolls = false;

  connectedCallback() {
    this.observer = watchChildren(this.el, () => this.queueSync(), ['data-hide-below', 'data-filter', 'data-filter-summary']);
    this.el.addEventListener('scroll', this.onScroll, { passive: true });
    this.measured = new WeakSet();
    this.resizeObs = new ResizeObserver(() => this.queueSync());
    this.resizeObs.observe(this.el);
  }

  disconnectedCallback() {
    this.observer?.disconnect();
    this.filters.disconnect();
    this.resizeObs?.disconnect();
    this.el.removeEventListener('scroll', this.onScroll);
    cancelAnimationFrame(this.scrollRaf);
    this.scrollRaf = 0;
  }

  componentDidLoad() {
    // The server sends the table as it was written; the browser completes it.
    if (this.observer) this.sync(false);
  }

  @Watch('groupAccordion')
  @Watch('virtual')
  @Watch('resizable')
  @Watch('reorderable')
  @Watch('stickyHeader')
  @Watch('stickyStart')
  @Watch('layout')
  optionsChanged() {
    this.queueSync();
  }

  /** `value` of every checked row checkbox. */
  @Method()
  async getSelected(): Promise<string[]> {
    return this.selectedValues(this.rowCheckboxes());
  }

  /** Uncheck every row (and the header checkbox). */
  @Method()
  async clearSelection(): Promise<void> {
    for (const box of this.rowCheckboxes()) {
      box.checked = false;
      box.indeterminate = false;
    }
    this.syncSelection(true);
  }

  // material-checkbox bubbles `checkedChange` on user interaction only —
  // the programmatic writes in the sweep below stay silent, so no storms.
  @Listen('checkedChange')
  handleCheckedChange(e: CustomEvent) {
    this.handleToggle(e.target as HTMLElement);
  }

  // Same path for plain <input type="checkbox"> rows; `.cell-edit` controls
  // are relayed as cell edits instead of entering the selection protocol.
  @Listen('change')
  handleNativeChange(e: globalThis.Event) {
    const target = e.target as HTMLElement;
    const edit = target.closest?.('.cell-edit') as (HTMLInputElement | null);
    if (edit && this.el.contains(edit)) {
      this.editedFrom.set(edit, edit.value);
      this.materialCellEdit.emit({ name: edit.name ?? '', value: edit.value ?? '' });
      return;
    }
    if (target.matches?.('input[type="checkbox"]')) this.handleToggle(target);
  }

  @Listen('focusin')
  handleFocusIn(e: FocusEvent) {
    const edit = e.target as HTMLInputElement;
    if (edit.matches('.cell-edit')) this.editedFrom.set(edit, edit.value);
  }

  // Enter and Escape are about the cell, not about the form or the dialog
  // around the table. The focus stays, so that Tab goes on from here.
  @Listen('keydown')
  handleCellKey(e: KeyboardEvent) {
    const edit = e.target as HTMLInputElement;
    if (!edit.matches('input.cell-edit, textarea.cell-edit') || e.isComposing || e.defaultPrevented) return;
    if (edit.type === 'checkbox' || edit.type === 'radio') return;
    const before = this.editedFrom.get(edit);
    const edited = before !== undefined && edit.value !== before;
    if (e.key === 'Escape' && edited) {
      e.preventDefault();
      e.stopPropagation();
      edit.value = before;
      dispatchNativeEvents(edit, { input: true });
    } else if (e.key === 'Enter' && edit.localName === 'input') {
      e.preventDefault();
      if (!edited) return;
      edit.blur(); // the browser tells about the change
      edit.focus({ preventScroll: true });
    }
  }

  // With Shift it would select the text between the rows.
  @Listen('mousedown', { passive: false })
  handleMouseDown(e: MouseEvent) {
    const row = (e.target as HTMLElement).closest('tr');
    if (e.shiftKey && row && this.rowCheckbox(row)?.contains(e.target as Node)) e.preventDefault();
  }

  // material-checkbox tells about its change before the click comes here.
  @Listen('click', { capture: true })
  noteShift(e: MouseEvent) {
    this.withShift = e.shiftKey;
  }

  @Listen('click')
  handleClick(e: MouseEvent) {
    const target = e.target as HTMLElement;

    const more = target.closest?.('button.row-more') as HTMLElement | null;
    if (more && this.el.contains(more)) {
      this.toggleRowDetail(more, more.closest('tr') as HTMLTableRowElement);
      return;
    }

    const grip = target.closest?.('.col-resize') as HTMLButtonElement | null;
    if (grip && this.el.contains(grip)) {
      // While its menu is open, the browser closes it
      if (!grip.popoverTargetElement) this.openColumnMenu(grip);
      return;
    }

    if (target.closest?.('.col-filter')) return; // the browser opens its popover

    const group = target.closest?.('tr.row-group');
    if (group && this.el.contains(group)) {
      this.toggleGroup(group as HTMLTableRowElement);
      return;
    }

    const sortHeader = target.closest?.('th[data-sort]');
    if (sortHeader && this.el.contains(sortHeader) && !sortHeader.querySelector('a[href]')) {
      const current = sortHeader.getAttribute('aria-sort');
      this.materialSort.emit({
        column: (sortHeader as HTMLElement).dataset.sort!,
        direction: current === 'ascending' ? 'descending' : 'ascending',
      });
      return;
    }

    this.handleRowLink(e, target);
  }

  @Listen('pointerdown')
  handlePointerDown(e: PointerEvent) {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    const grip = target.closest?.('.col-resize') as HTMLElement | null;
    if (grip && this.resizable && this.el.contains(grip)) {
      this.startResize(e, grip);
      return;
    }
    if (this.reorderable) {
      const th = target.closest?.('thead th') as HTMLTableCellElement | null;
      if (th && this.el.contains(th) &&
          !th.classList.contains('cell-select') && !th.classList.contains('cell-more')) {
        this.startReorder(e, th);
      }
    }
  }

  // --- selection ---------------------------------------------------------

  private selectAllBox(): CheckboxLike | null {
    return this.el.querySelector<CheckboxLike>('thead [data-select-all]');
  }

  /** A row's selection checkbox: explicit `data-row-select`, else the first
   *  checkbox in the row's first cell. Checkboxes elsewhere in a row are
   *  ordinary cell content and stay out of the selection protocol. */
  private rowCheckbox(tr: HTMLTableRowElement): CheckboxLike | null {
    if (tr.closest('tr.detail-row')) return null;
    const explicit = tr.querySelector<CheckboxLike>('[data-row-select]');
    if (explicit) return explicit;
    return tr.cells[0]?.querySelector<CheckboxLike>(CHECKBOX_SELECTOR) ?? null;
  }

  private rowCheckboxes(): CheckboxLike[] {
    const rows = Array.from(this.el.querySelectorAll<HTMLTableRowElement>('tbody tr'));
    return rows.map((tr) => this.rowCheckbox(tr)).filter((box): box is CheckboxLike => !!box);
  }

  private selectedValues(boxes: CheckboxLike[]): string[] {
    return boxes.filter((b) => b.checked && !b.indeterminate).map((b) => b.value ?? '');
  }

  private handleToggle(target: HTMLElement) {
    if (target.matches('[data-select-all]')) {
      const on = (target as unknown as CheckboxLike).checked;
      for (const box of this.rowCheckboxes()) {
        if (box.disabled) continue;
        box.checked = on;
        box.indeterminate = false;
      }
      this.syncSelection(true);
      return;
    }

    const tr = target.closest('tr');
    const box = tr && this.rowCheckbox(tr as HTMLTableRowElement);
    if (!box || box !== target) return;
    if (this.withShift) this.toggleRange(box);
    this.withShift = false;
    this.lastToggled = box;
    this.syncSelection(true);
  }

  /** From the last toggled row to `box`, all as `box`. */
  private toggleRange(box: CheckboxLike) {
    const boxes = this.rowCheckboxes().filter((b) => !b.closest('tr')!.hidden);
    const from = this.lastToggled ? boxes.indexOf(this.lastToggled) : -1;
    const to = boxes.indexOf(box);
    if (from < 0) return;
    for (const b of boxes.slice(Math.min(from, to), Math.max(from, to) + 1)) {
      if (b.disabled) continue;
      b.checked = box.checked;
      b.indeterminate = false;
    }
  }

  /** Recompute row highlight classes + header checkbox state; emit when the
   *  selection actually changed. Runs after user toggles and after any DOM
   *  swap (Unpoly fragment updates) via the MutationObserver. */
  private syncSelection(emit: boolean) {
    const boxes = this.rowCheckboxes();
    for (const box of boxes) {
      box.closest('tr')?.classList.toggle('selected', box.checked && !box.indeterminate);
    }

    const values = this.selectedValues(boxes);
    const enabled = boxes.filter((b) => !b.disabled);
    const allSelected = enabled.length > 0 && enabled.every((b) => b.checked && !b.indeterminate);

    const selectAll = this.selectAllBox();
    if (selectAll) {
      selectAll.checked = allSelected;
      selectAll.indeterminate = values.length > 0 && !allSelected;
      selectAll.disabled = enabled.length === 0;
    }

    const key = values.join('\x1f');
    if (emit && key !== this.lastSelectionKey) {
      this.materialSelectionChange.emit({ values, count: values.length, allSelected });
    }
    this.lastSelectionKey = key;
  }

  // Coalesce MutationObserver bursts (a fragment swap mutates many nodes).
  // Only childList is observed; the sweep's own childList mutations (grip /
  // spacer injection) are idempotent, so the observer settles after one
  // extra pass instead of looping.
  private queueSync() {
    if (this.syncQueued) return;
    this.syncQueued = true;
    queueMicrotask(() => {
      this.syncQueued = false;
      if (this.el.isConnected) this.sync(true);
    });
  }

  /** Full enhancement sweep — after load, any DOM swap, size or option change. */
  private sync(emit: boolean) {
    this.arrangeColumns();
    this.syncSelection(emit);
    this.updateGroups();
    this.applyResponsive();
    this.applyWidths();
    this.filters.sync(this.headerCells());
    this.syncGrips();
    this.applySticky();
    this.virtualize();
    this.syncScroller();
  }

  /** A place to scroll is there for the keyboard too, called like its table. */
  private syncScroller() {
    const el: Labelled = this.el;
    const table = el.querySelector<HTMLTableElement & Labelled>('table');
    this.scrolls = el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
    if (el.matches('[aria-label], [aria-labelledby]:not([aria-labelledby=""])')) return;
    const title = table?.ariaLabel ? table : table?.caption;
    el.ariaLabelledByElements = this.scrolls ? table?.ariaLabelledByElements ?? (title ? [title] : null) : null;
  }

  /** Data columns exclude the injected disclosure column. */
  private headerCells(): HTMLTableCellElement[] {
    return Array.from(this.el.querySelector('table')?.tHead?.rows[0]?.cells ?? [])
      .filter((th) => !th.classList.contains('cell-more'));
  }

  /** A row carrying one cell per column (skips colspan rows: group headers,
   *  empty state, spacers, detail rows). */
  private isFullRow(row: HTMLTableRowElement): boolean {
    return !this.columns.isSpanned(row) && row.cells.length === this.headerCells().length + (this.moreActive ? 1 : 0);
  }

  private colName(th: HTMLTableCellElement): string {
    return th.dataset.column || th.dataset.sort || String(th.cellIndex);
  }

  // --- layout ---------------------------------------------------------------

  private arrangeColumns() {
    const layout = readLayout(this.layout);
    const table = this.el.querySelector('table');
    if (layout && table) this.columns.arrange(table, this.headerCells(), layout);
  }

  private savedColumn(th: HTMLTableCellElement, layout = readLayout(this.layout)): DataTableColumn | undefined {
    const key = this.columns.keyOf(th);
    return layout?.columns.find((column) => column.key === key);
  }

  /** Always shown: it has no key, or the page says so. */
  private isLocked(th: HTMLTableCellElement): boolean {
    return !this.columns.keyOf(th) || th.hasAttribute('data-column-required');
  }

  /** The layout as it is now, with a change. */
  private changeLayout(changed?: HTMLTableCellElement, change?: Partial<DataTableColumn>) {
    const old = readLayout(this.layout);
    if (!old) return;
    const columns: DataTableColumn[] = [];
    for (const th of this.headerCells()) {
      const key = this.columns.keyOf(th);
      if (!key) continue;
      const { hidden, width } = { ...this.savedColumn(th, old), ...(th === changed && change) };
      columns.push({ key, ...(hidden && { hidden }), ...(width && { width }) });
    }
    this.setLayout({ columns });
  }

  private setLayout(layout: DataTableLayout) {
    this.layout = layout;
    this.columns.touch();
    this.sync(false);
    this.materialLayoutChange.emit({ layout });
  }

  /** The saved widths. The other columns take what they need. */
  private applyWidths() {
    const table = this.el.querySelector('table');
    const layout = readLayout(this.layout);
    if (!layout || !table?.tHead) return;
    const ths = this.headerCells();
    const widths = ths.map((th) => Number(this.savedColumn(th, layout)?.width) || 0);
    const key = widths.join();
    const row = table.tHead.rows[0];
    if (key === this.sized && row === this.sizedRow) return;
    const before = this.sized;
    this.sized = key;
    this.sizedRow = row;
    if (!widths.some(Boolean)) {
      if (!/[1-9]/.test(before)) return;
      table.style.tableLayout = table.style.width = '';
      ths.forEach((th) => { th.style.width = ''; });
      return;
    }
    this.freezeColumns();
    ths.forEach((th, i) => {
      if (widths[i]) th.style.width = `${Math.max(48, widths[i])}px`;
    });
    this.fitFrozen(table, ths);
  }

  /** Frozen columns: the table is as wide as those that are shown. */
  private fitFrozen(table: HTMLTableElement, ths: HTMLTableCellElement[]) {
    if (table.style.tableLayout !== 'fixed') return;
    const visible = ths.filter((th) => !th.classList.contains('col-hidden'));
    const fresh = visible.filter((th) => !th.style.width);
    if (fresh.length) {
      // It was hidden when the others got their widths.
      table.style.tableLayout = table.style.width = '';
      const widths = fresh.map((th) => th.offsetWidth);
      fresh.forEach((th, i) => { th.style.width = `${widths[i]}px`; });
      table.style.tableLayout = 'fixed';
    }
    const more = table.querySelector<HTMLElement>('thead .cell-more');
    const sum = visible.reduce((a, th) => a + (parseFloat(th.style.width) || th.offsetWidth), 0);
    table.style.width = `${sum + (more?.offsetWidth ?? 0)}px`;
  }

  // The browser closes the open list on the press, and the click comes after it.
  @Listen('pointerdown', { target: 'document', capture: true, passive: true })
  noteChooser() {
    this.chooserWasOpen = !!this.chooser?.matches(':popover-open');
  }

  @Listen('click', { target: 'document' })
  handleColumnsButton(e: MouseEvent) {
    const button = (e.target as HTMLElement).closest?.<HTMLElement>('[data-table-columns]');
    if (!button || button.dataset.tableColumns !== this.el.id || !readLayout(this.layout)) return;
    if (!this.chooserWasOpen) this.openChooser(button);
    this.chooserWasOpen = false;
  }

  private async openChooser(button: HTMLElement) {
    const panel = document.createElement('div');
    panel.popover = 'auto';
    panel.className = 'md-column-filter md-column-chooser';
    panel.setAttribute('role', 'dialog');
    panel.ariaLabel = gettext('Columns');

    const list = document.createElement('div');
    const boxes = this.headerCells().map((th) => {
      const label = th.ariaLabel || th.textContent!.trim();
      if (!label || th.classList.contains('cell-select')) return undefined;
      const box = document.createElement('material-checkbox');
      Object.assign(box, { label, value: this.columns.keyOf(th) ?? '' });
      if (this.isLocked(th)) box.helpText = gettext('Always shown');
      box.addEventListener('checkedChange', () => {
        this.changeLayout(th, { hidden: !box.checked });
        update();
      });
      list.append(box);
      return [th, box] as const;
    }).filter((entry): entry is readonly [HTMLTableCellElement, HTMLMaterialCheckboxElement] => !!entry);
    const update = () => {
      const shown = boxes.filter(([th]) => !th.classList.contains('col-off'));
      for (const [th, box] of boxes) {
        box.checked = !th.classList.contains('col-off');
        // Something has to stay
        box.disabled = this.isLocked(th) || (shown.length === 1 && box.checked);
      }
    };
    update();

    const actions = document.createElement('div');
    actions.className = 'md-column-filter-actions';
    const reset = Object.assign(document.createElement('material-button'), { variant: 'text', type: 'button', label: gettext('Reset') });
    reset.addEventListener('click', () => {
      this.setLayout({ columns: [] });
      update();
    });
    actions.append(reset);
    panel.append(list, actions);

    let stop: (() => void) | undefined;
    panel.addEventListener('toggle', (e) => {
      if ((e as ToggleEvent).newState === 'open') {
        (boxes.find(([, box]) => !box.disabled)?.[1] ?? reset).focus();
      } else {
        stop?.();
        panel.remove();
      }
    });
    this.chooser = panel;
    this.el.append(panel);
    // Before they are drawn they cannot take the focus.
    await Promise.all(boxes.map(([, box]) => box.componentOnReady?.()));
    if (!panel.isConnected) return;
    panel.showPopover();
    stop = trackAnchored(panel, button, { placement: 'bottom-end' });
  }

  // --- column widths (shared by resize + virtual) --------------------------

  /** Pin the current auto-layout widths as explicit ones, so row changes
   *  (virtual window) or a drag can't reflow the other columns. min-width:100%
   *  in the CSS keeps a narrow frozen table filling its container. */
  private freezeColumns() {
    const table = this.el.querySelector('table');
    if (!table || table.style.tableLayout === 'fixed') return;
    const ths = Array.from(this.el.querySelectorAll<HTMLTableCellElement>('thead tr:first-child > th'))
      .filter((th) => !th.classList.contains('col-hidden'));
    if (!ths.length) return;
    const widths = ths.map((th) => th.offsetWidth);
    ths.forEach((th, i) => (th.style.width = `${widths[i]}px`));
    table.style.tableLayout = 'fixed';
    table.style.width = `${widths.reduce((a, b) => a + b, 0)}px`;
  }

  // --- column grips ---------------------------------------------------------

  /** A button at the edge of every header cell. */
  private syncGrips() {
    if (!this.resizable && !this.reorderable) {
      this.el.querySelectorAll('.col-resize').forEach((g) => g.remove());
      return;
    }
    for (const th of this.headerCells()) {
      if (th.classList.contains('cell-select') || th.querySelector(':scope > .col-resize')) continue;
      const name = th.ariaLabel || th.textContent!.trim();
      const grip = document.createElement('button');
      grip.type = 'button';
      grip.className = 'col-resize';
      grip.ariaHasPopup = 'menu';
      grip.ariaLabel = [name, gettext('More options')].filter(Boolean).join(': ');
      // The header is read out with every cell, its button isn't a part of that
      if (name) th.ariaLabel = name;
      th.appendChild(grip);
    }
  }

  /** The same as with dragging, in steps. */
  private openColumnMenu(grip: HTMLButtonElement) {
    const th = grip.closest('th') as HTMLTableCellElement;
    const menu = document.createElement('material-menu');
    const add = (label: string, onSelect: () => void, options: { keepOpen?: boolean; disabled?: boolean }) => {
      const item = Object.assign(document.createElement('material-menu-item'), { label, ...options });
      item.addEventListener('materialMenuSelect', onSelect);
      menu.append(item);
    };
    if (this.resizable) {
      const resize = (by: number) => () => {
        this.widener(th)(by);
        this.resized(th);
      };
      add(gettext('Narrower'), resize(-48), { keepOpen: true });
      add(gettext('Wider'), resize(48), { keepOpen: true });
    }
    if (this.reorderable) {
      const ths = this.headerCells().filter((cell) => !cell.matches('.cell-select, .col-hidden')
        && (this.layout === undefined || this.columns.keyOf(cell)));
      if (getComputedStyle(this.el).direction === 'rtl') ths.reverse();
      const at = ths.indexOf(th);
      const move = (label: string, to?: HTMLTableCellElement) =>
        add(label, () => this.moveColumn(th.cellIndex, to!.cellIndex), { disabled: !to });
      move(gettext('Move left'), at < 0 ? undefined : ths[at - 1]);
      move(gettext('Move right'), at < 0 ? undefined : ths[at + 1]);
    }
    // From then on a press on the grip closes it, the browser does that
    menu.addEventListener('materialMenuOpen', () => { grip.popoverTargetElement = menu; });
    menu.addEventListener('materialMenuClose', () => menu.remove());
    this.el.append(menu);
    menu.show(grip);
  }

  /** The click that comes after a drag is not one for a sort link or a grip. */
  private skipClick() {
    const skip = (e: MouseEvent) => { e.preventDefault(); e.stopPropagation(); };
    window.addEventListener('click', skip, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('click', skip, { capture: true }));
  }

  // --- column resize --------------------------------------------------------

  /** Makes a column wider than it is now, or narrower. */
  private widener(th: HTMLTableCellElement) {
    this.freezeColumns();
    const table = this.el.querySelector('table')!;
    const w0 = th.offsetWidth;
    const tw0 = table.offsetWidth;
    return (by: number) => {
      const w = Math.max(48, w0 + by);
      th.style.width = `${w}px`;
      table.style.width = `${tw0 + (w - w0)}px`;
    };
  }

  private resized(th: HTMLTableCellElement) {
    this.applySticky();
    this.syncScroller();
    this.materialColumnResize.emit({ column: this.colName(th), width: th.offsetWidth });
    this.changeLayout(th, { width: th.offsetWidth });
  }

  private startResize(e: PointerEvent, grip: HTMLElement) {
    const th = grip.closest('th') as HTMLTableCellElement;
    const dir = getComputedStyle(this.el).direction === 'rtl' ? -1 : 1;
    let widen: ((by: number) => void) | undefined;
    grip.classList.add('active');
    // Capture keeps the drag alive outside the host; the listeners live on
    // window, so the drag still works when capture is unavailable (synthetic
    // pointers throw here).
    try { grip.setPointerCapture(e.pointerId); } catch { /* noop */ }
    const move = (ev: PointerEvent) => {
      const by = (ev.clientX - e.clientX) * dir;
      // A hand that shakes a little still presses
      if (!widen && Math.abs(by) < 3) return;
      widen ??= this.widener(th);
      widen(by);
    };
    const up = () => {
      grip.classList.remove('active');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (!widen) return;
      this.skipClick();
      this.resized(th);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  // --- column reorder -------------------------------------------------------

  /** A plain click must stay a click (sort links live in the header), so the
   *  drag only engages after a deliberate mostly-horizontal 6px move. */
  private startReorder(e: PointerEvent, th: HTMLTableCellElement) {
    const x0 = e.clientX;
    const y0 = e.clientY;
    const from = th.cellIndex;
    const rtl = getComputedStyle(this.el).direction === 'rtl';
    let engaged = false;
    let target: HTMLTableCellElement | null = null;
    let before = false; // insert at the target's reading-start side

    const move = (ev: PointerEvent) => {
      if (!engaged) {
        const dx = Math.abs(ev.clientX - x0);
        if (dx < 6 || dx < Math.abs(ev.clientY - y0)) return;
        engaged = true;
        try { th.setPointerCapture(e.pointerId); } catch { /* noop */ }
        th.classList.add('drag-col');
        this.el.setAttribute('data-reordering', '');
      }
      target = null;
      for (const cell of this.headerCells()) {
        if (cell === th || cell.classList.contains('cell-select')) continue;
        const r = cell.getBoundingClientRect();
        if (ev.clientX >= r.left && ev.clientX < r.right) {
          target = cell;
          const startHalf = ev.clientX < r.left + r.width / 2;
          before = rtl ? !startHalf : startHalf;
          break;
        }
      }
      for (const cell of this.headerCells()) {
        cell.classList.toggle('drop-before', cell === target && before);
        cell.classList.toggle('drop-after', cell === target && !before);
      }
    };

    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (!engaged) return;
      th.classList.remove('drag-col');
      this.el.removeAttribute('data-reordering');
      this.headerCells().forEach((c) => c.classList.remove('drop-before', 'drop-after'));
      this.skipClick();
      if (!target) return;
      let to = target.cellIndex + (before ? 0 : 1);
      if (from < to) to -= 1;
      if (to !== from) this.moveColumn(from, to);
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  private moveColumn(from: number, to: number) {
    const table = this.el.querySelector('table');
    if (!table) return;
    for (const row of Array.from(table.rows)) {
      if (!this.isFullRow(row)) continue; // colspan rows: groups, empty, spacers
      row.insertBefore(row.cells[from], row.cells[from < to ? to + 1 : to] ?? null);
    }
    this.applySticky();
    this.materialColumnReorder.emit({ column: this.colName(this.headerCells()[to]), from, to });
    this.changeLayout();
  }

  // --- sticky columns -------------------------------------------------------

  /** Pin the first `sticky-start` cells of every full-width row: sticky
   *  position via CSS, cumulative inline offsets measured off the header. */
  private applySticky() {
    const table = this.el.querySelector('table');
    if (!table) return;
    table.querySelectorAll('.pinned').forEach((c) => {
      c.classList.remove('pinned', 'pinned-last');
      (c as HTMLElement).style.insetInlineStart = '';
    });
    const offsets: number[] = [];
    let width = 0;
    for (const th of this.headerCells().slice(0, this.stickyStart)) {
      offsets.push(width);
      width += th.offsetWidth;
      // the widths can change later, for example when the icon font arrives
      if (!this.measured.has(th)) {
        this.measured.add(th);
        this.resizeObs?.observe(th);
      }
    }
    // What gets the focus comes out from under the pinned cells. Sideways the
    // browser is content with a visible pixel, so 24 more
    this.el.style.scrollPaddingInlineStart = width ? `${width + 24}px` : '';
    this.el.style.scrollPaddingTop = this.stickyHeader && table.tHead ? `${table.tHead.offsetHeight}px` : '';
    if (!width) return;
    const last = this.headerCells().slice(0, offsets.length).map((th) => !!th.offsetWidth).lastIndexOf(true);
    for (const row of Array.from(table.rows)) {
      if (!this.isFullRow(row)) continue;
      offsets.forEach((offset, i) => {
        const cell = row.cells[i];
        cell.classList.add('pinned');
        cell.classList.toggle('pinned-last', i === last);
        cell.style.insetInlineStart = `${offset}px`;
      });
    }
  }

  // --- responsive columns ---------------------------------------------------

  private moreActive = false;
  private hiddenKey = '';

  /** Hide every column whose th[data-hide-below] exceeds the host width —
   *  container-based, so a table in a split pane collapses independently of
   *  the viewport. While anything is hidden, rows carry a detail toggle. */
  private applyResponsive() {
    const table = this.el.querySelector('table');
    if (!table) return;
    const ths = this.headerCells();
    const w = this.el.clientWidth;
    const rem = ths.some((th) => th.dataset.hideBelow?.endsWith('rem'))
      ? parseFloat(getComputedStyle(document.documentElement).fontSize) : 1;
    const layout = readLayout(this.layout);
    // Hidden by the user: there is no trace of it in the details of a row.
    const off = ths.map((th) => !!layout && !this.isLocked(th) && !!this.savedColumn(th, layout)?.hidden);
    const narrow = ths.map((th, i) => {
      const size = th.dataset.hideBelow ?? '';
      const below = parseFloat(size) * (size.endsWith('rem') ? rem : 1);
      return !off[i] && !Number.isNaN(below) && w > 0 && w < below;
    });
    const hidden = ths.map((_, i) => off[i] || narrow[i]);
    const key = [hidden, off].join();
    // Resizing can remove the focused disclosure or a link in its detail row.
    const focused = key !== this.hiddenKey && table.matches(':focus-within')
      ? table.querySelector('tr.detail-row:focus-within, .row-more:focus') : null;
    const owner = focused?.matches('tr') ? focused.previousElementSibling : focused?.closest('tr');
    this.syncMoreCells(table, narrow.some(Boolean));
    // the hidden set changed → open fold-outs are stale, close them
    if (key !== this.hiddenKey) {
      this.hiddenKey = key;
      table.querySelectorAll('tr.detail-row').forEach((r) => r.remove());
      table.querySelectorAll('.row-more[aria-expanded="true"]')
        .forEach((b) => b.setAttribute('aria-expanded', 'false'));
    }
    for (const row of Array.from(table.rows)) {
      if (row.classList.contains('detail-row') || !this.isFullRow(row)) continue;
      hidden.forEach((hide, i) => {
        row.cells[i].classList.toggle('col-hidden', hide);
        row.cells[i].classList.toggle('col-off', off[i]);
      });
    }
    if (layout) this.columns.fitSpans(table, ths.filter((_, i) => !hidden[i]), this.moreActive);
    if (owner && !focused?.isConnected) {
      const target = owner.querySelector<HTMLElement>('.row-more') ??
        owner.querySelector<HTMLElement>('a[href], .cell-edit') ??
        owner.querySelector<HTMLElement>('button, input:not([type=hidden]), material-checkbox');
      target?.focus({ preventScroll: true });
    }
    // frozen widths: keep the explicit table width in step with visibility
    this.fitFrozen(table, ths);
  }

  /** Add/remove the disclosure column (idempotent, swept by the observer). */
  private syncMoreCells(table: HTMLTableElement, hasHidden: boolean) {
    this.moreActive = hasHidden || !!table.querySelector(':scope > tbody > tr > td > template[data-row-detail]');
    if (!this.moreActive) {
      table.querySelectorAll('.cell-more').forEach((c) => c.remove());
      table.querySelectorAll('tr.detail-row').forEach((r) => r.remove());
      return;
    }
    const headRow = table.tHead?.rows[0];
    if (headRow && !headRow.querySelector(':scope > .cell-more')) {
      const th = document.createElement('th');
      th.className = 'cell-more';
      th.setAttribute('aria-hidden', 'true');
      headRow.appendChild(th);
    }
    const count = this.headerCells().length;
    for (const row of Array.from(table.tBodies[0]?.rows ?? [])) {
      if (row.matches('.detail-row, .row-group, .v-spacer') || row.cells[0]?.colSpan > 1) continue;
      let td = row.cells[count];
      if (!td && row.cells.length === count) {
        td = row.insertCell();
        td.className = 'cell-more';
      }
      if (!td?.classList.contains('cell-more')) continue;

      const template = row.querySelector<HTMLElement>(':scope > td > template[data-row-detail]');
      if (!hasHidden && !template) {
        // Keep the column aligned, but offer no button for an empty detail.
        if (td.firstChild) td.replaceChildren();
        if (row.nextElementSibling?.matches('.detail-row')) row.nextElementSibling.remove();
        continue;
      }
      if (td.firstChild) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'row-more';
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute('aria-label', template?.dataset.rowDetail || gettext('More fields'));
      btn.textContent = 'expand_more';
      td.appendChild(btn);
    }
  }

  /** Show any hidden fields and the row's own detail template. The field
   *  copies are display-only: name/id are stripped so hidden form controls
   *  (which still post while display:none) aren't duplicated. */
  private toggleRowDetail(btn: HTMLElement, tr: HTMLTableRowElement) {
    const existing = tr.nextElementSibling;
    if (existing?.classList.contains('detail-row')) {
      existing.remove();
      btn.setAttribute('aria-expanded', 'false');
      return;
    }
    const ths = this.headerCells();
    const dl = document.createElement('dl');
    ths.forEach((th, i) => {
      if (!th.classList.contains('col-hidden') || th.classList.contains('col-off')) return;
      const dt = document.createElement('dt');
      const sort = th.querySelector('a[href]');
      if (sort) dt.append(sort.cloneNode(true));
      else dt.textContent = th.textContent?.trim() ?? '';
      const filter = th.querySelector(':scope > .col-filter');
      if (filter) dt.append(filter.cloneNode(true));
      const dd = document.createElement('dd');
      dd.append(...Array.from(tr.cells[i].cloneNode(true).childNodes));
      dd.querySelector('template[data-row-detail]')?.remove();
      dl.append(dt, dd);
    });
    dl.querySelectorAll('[name], [id]').forEach((n) => {
      n.removeAttribute('name');
      n.removeAttribute('id');
    });
    const detail = document.createElement('tr');
    detail.className = 'detail-row';
    // Let the selection cell set the inset, even with a custom checkbox.
    if (ths[0].matches('.cell-select:not(.col-hidden)')) {
      const inset = detail.insertCell();
      inset.className = 'cell-select';
      inset.setAttribute('aria-hidden', 'true');
    }
    const td = detail.insertCell();
    td.colSpan = ths.filter((th) => !th.classList.contains('col-hidden')).length + 1 - td.cellIndex;
    if (dl.childElementCount) td.appendChild(dl);
    const template = tr.querySelector<HTMLTemplateElement>(':scope > td > template[data-row-detail]');
    if (template) td.appendChild(document.importNode(template.content, true));
    tr.after(detail);
    btn.setAttribute('aria-expanded', 'true');
  }

  // --- row grouping ---------------------------------------------------------

  private toggleGroup(tr: HTMLTableRowElement) {
    const collapsed = tr.classList.toggle('collapsed');
    const closed = this.updateGroups(tr);
    this.virtualize();
    for (const row of closed) {
      this.materialGroupToggle.emit({ group: row.dataset.group ?? '', collapsed: true });
    }
    this.materialGroupToggle.emit({ group: tr.dataset.group ?? '', collapsed });
  }

  /** Fold the member rows of every collapsed `tr.row-group` — the rows that
   *  follow it up to the next group row. Groups and their aggregate cells are
   *  server-rendered; this injects only the toggle button (a tr may not carry
   *  aria-expanded/tabindex itself outside a treegrid) and shows/hides. */
  private updateGroups(toggled?: HTMLTableRowElement) {
    const closed: HTMLTableRowElement[] = [];
    let expanded = toggled?.classList.contains('collapsed') ? undefined : toggled;
    let anyGroup = false;
    let collapsed = false;
    for (const row of Array.from(this.el.querySelectorAll<HTMLTableRowElement>('tbody tr'))) {
      if (row.classList.contains('v-spacer')) continue;
      if (row.classList.contains('row-group')) {
        anyGroup = true;
        if (this.groupAccordion && !row.classList.contains('collapsed')) {
          if (expanded && expanded !== row) {
            row.classList.add('collapsed');
            closed.push(row);
          } else {
            expanded = row;
          }
        }
        collapsed = row.classList.contains('collapsed');
        const cell = row.cells[0];
        let btn = cell?.querySelector<HTMLButtonElement>(':scope > .group-toggle') ?? null;
        if (!btn && cell) {
          btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'group-toggle';
          btn.setAttribute('aria-label', cell.textContent!.trim() || gettext('Toggle group'));
          btn.textContent = 'keyboard_arrow_down';
          cell.prepend(btn);
        }
        btn?.setAttribute('aria-expanded', String(!collapsed));
      } else if (anyGroup) {
        row.hidden = collapsed;
      }
    }
    return closed;
  }

  // --- virtual rows ---------------------------------------------------------

  private onScroll = () => {
    if (this.scrollRaf) return;
    this.scrollRaf = requestAnimationFrame(() => {
      this.scrollRaf = 0;
      this.el.toggleAttribute('data-inline-scrolled', Math.abs(this.el.scrollLeft) > 1);
      if (this.virtual) this.virtualize();
    });
  };

  private makeSpacer(): HTMLTableRowElement {
    const tr = document.createElement('tr');
    tr.className = 'v-spacer';
    tr.setAttribute('aria-hidden', 'true');
    // one cell: a wider one would add columns, and they take the free width
    tr.appendChild(document.createElement('td'));
    return tr;
  }

  /** Windowed display: rows outside the viewport (± overscan) go
   *  display:none while two spacer rows preserve the scroll height. Rows stay
   *  in the DOM, so form/selection state and fragment swaps are untouched.
   *  Assumes uniform rows (measured from two visible neighbours). The row with
   *  the focus stays in its place: hidden, it would lose the focus and what is
   *  being typed. */
  private virtualize() {
    const tbody = this.el.querySelector('tbody');
    if (!tbody) return;

    if (!this.virtual) {
      if (this.spacerTop?.isConnected) {
        this.spacerTop.remove();
        this.spacerBottom?.remove();
        this.spacerGap?.remove();
        for (const row of Array.from(tbody.rows)) row.style.display = '';
      }
      return;
    }

    this.freezeColumns();
    if (!this.spacerTop || !this.spacerBottom) {
      this.spacerTop = this.makeSpacer();
      this.spacerBottom = this.makeSpacer();
      this.spacerGap = this.makeSpacer();
    }
    const gap = this.spacerGap!;
    if (tbody.firstElementChild !== this.spacerTop) tbody.prepend(this.spacerTop);
    if (tbody.lastElementChild !== this.spacerBottom) tbody.append(this.spacerBottom);

    // group-folded rows (hidden attr) are out of the geometry entirely
    const rows = Array.from(tbody.rows).filter(
      (r) => !r.classList.contains('v-spacer') && !r.hidden,
    );
    // from row to row, with the gap between them
    const plain = (r?: HTMLElement) =>
      !!r && r.style.display !== 'none' && !r.matches('.detail-row, .row-group');
    const one = rows.findIndex((r, i) => plain(r) && plain(rows[i + 1]) && r.nextElementSibling === rows[i + 1]);
    const top = (i: number) => rows[i].getBoundingClientRect().top;
    const rowH = (one >= 0 && top(one + 1) - top(one)) || (this.dense ? 42 : 58);

    // tbody's start inside the scroll content. The top spacer replaces the
    // folded-away rows 1:1, so row i always occupies contentTop + i*rowH.
    const contentTop =
      tbody.getBoundingClientRect().top - this.el.getBoundingClientRect().top + this.el.scrollTop;

    const overscan = 10;
    const start = Math.max(0, Math.floor((this.el.scrollTop - contentTop) / rowH) - overscan);
    const end = Math.min(
      rows.length,
      Math.ceil((this.el.scrollTop + this.el.clientHeight - contentTop) / rowH) + overscan,
    );

    const active = rows.findIndex((r) => r.contains(document.activeElement));
    const kept = active < start || active >= end ? active : -1;
    rows.forEach((row, i) => {
      const show = (i >= start && i < end) || i === kept;
      if ((row.style.display === 'none') === show) row.style.display = show ? '' : 'none';
    });
    const fold = (spacer: HTMLTableRowElement, count: number) => {
      spacer.style.display = count ? '' : 'none';
      // it has a gap of its own
      spacer.cells[0].style.height = `calc(${count * rowH}px - 0.125rem)`;
    };
    const above = kept >= 0 && kept < start;
    const below = kept >= end;
    if (above && gap.previousElementSibling !== rows[kept]) rows[kept].after(gap);
    if (below && gap.nextElementSibling !== rows[kept]) rows[kept].before(gap);
    if (!above && !below) gap.remove();
    fold(this.spacerTop, above ? kept : start);
    fold(this.spacerBottom, rows.length - (below ? kept + 1 : end));
    fold(gap, above ? start - kept - 1 : below ? kept - end : 0);
  }

  // --- row link -----------------------------------------------------------

  /** On `tr[data-row-link]`, a click anywhere in the row's dead space proxies
   *  to the row's first <a href> — a real anchor click, so Unpoly attributes
   *  (up-follow, up-layer, up-target) keep working. Clicks on interactive
   *  elements (native or any custom element) are left alone. */
  private handleRowLink(e: MouseEvent, target: HTMLElement) {
    const tr = target.closest?.('tr[data-row-link]');
    if (!tr || !this.el.contains(tr)) return;

    const interactive = target.closest('a, button, input, select, textarea, label, [data-no-row-link]');
    if (interactive && tr.contains(interactive)) return;
    for (let node: HTMLElement | null = target; node && node !== tr; node = node.parentElement) {
      if (node.tagName.includes('-')) return;
    }

    const link = tr.querySelector<HTMLAnchorElement>('a[href]');
    if (link) {
      e.preventDefault();
      link.click();
    }
  }

  render() {
    return (
      <Host
        role={this.scrolls ? 'group' : undefined}
        tabindex={this.scrolls ? '0' : undefined}
        aria-busy={this.loading ? 'true' : undefined}
      >
        <slot />
      </Host>
    );
  }
}
