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

export interface DataTableColumn {
  /** th's data-column. */
  key: string;
  hidden?: boolean;
  /** In px. */
  width?: number;
}

/** What the user has changed: the columns in their order. */
export interface DataTableLayout {
  columns: DataTableColumn[];
}

/** The `layout` property: an object, or JSON from the attribute. Nothing that
 *  was stored can break the table. undefined = the feature is off. */
export function readLayout(value: DataTableLayout | string | null | undefined): DataTableLayout | undefined {
  if (value === undefined || value === null) return undefined;
  let layout: unknown = value;
  if (typeof value === 'string') {
    try { layout = JSON.parse(value || '{}'); } catch { layout = {}; }
  }
  const columns = (layout as DataTableLayout | null)?.columns;
  const seen = new Set<string>();
  return {
    columns: (Array.isArray(columns) ? columns : []).filter((column) => {
      if (typeof column?.key !== 'string' || seen.has(column.key)) return false;
      seen.add(column.key);
      return true;
    }),
  };
}

type Row = HTMLTableRowElement;
type Cell = HTMLTableCellElement;

/** Puts the cells of a table in the order of a layout. The server always sends
 *  them in its own order, also when it sends only the rows again. */
export class ColumnLayout {
  /** What column a cell is of, wherever it stands. */
  private ids = new WeakMap<Element, string>();
  /** The order of the server. */
  private natural: string[] = [];
  /** Rows with a cell across columns, as the server has sent them. */
  private spanned = new WeakMap<Row, { cell: Cell; id?: string }[]>();
  private done = new WeakMap<Row, string>();

  isSpanned(row: Row): boolean {
    return this.spanned.has(row);
  }

  /** The key of a header. None if it has no name of its own: such a column
   *  keeps its place and is always shown. */
  keyOf(th: Cell): string | undefined {
    const id = this.ids.get(th);
    return id?.startsWith('=') ? id.slice(1) : undefined;
  }

  /** Cells were moved by hand. */
  touch() {
    this.done = new WeakMap();
  }

  arrange(table: HTMLTableElement, headers: Cell[], layout: DataTableLayout) {
    if (headers.some((th) => !this.ids.has(th))) {
      const keys = headers.map((th) => th.dataset.column);
      this.natural = keys.map((key, i) => (key && keys.indexOf(key) === keys.lastIndexOf(key) ? `=${key}` : `#${i}`));
      headers.forEach((th, i) => this.ids.set(th, this.natural[i]));
    }
    const order = this.order(layout);
    const stamp = order.join('\n');
    for (const row of Array.from(table.rows)) {
      if (row.matches('.detail-row, .v-spacer') || this.done.get(row) === stamp || this.isSpanned(row)) continue;
      const cells = Array.from(row.cells).filter((cell) => !cell.classList.contains('cell-more'));
      if (cells.some((cell) => cell.colSpan > 1)) {
        this.noteSpans(row, cells);
        continue;
      }
      if (cells.length !== order.length) continue;
      if (!this.ids.has(cells[0])) cells.forEach((cell, i) => this.ids.set(cell, this.natural[i]));
      const byId = new Map(cells.map((cell) => [this.ids.get(cell), cell]));
      const sorted = order.map((id) => byId.get(id));
      if (sorted.every((cell): cell is Cell => !!cell)) this.place(row, sorted);
      this.done.set(row, stamp);
    }
  }

  /** The cells of a row in a new order. The one with the focus isn't moved, the
   *  others go around it. */
  private place(row: Row, cells: Cell[]) {
    if (cells.every((cell, i) => row.cells[i] === cell)) return;
    const active = cells.findIndex((cell) => cell.contains(document.activeElement));
    const more = row.querySelector(':scope > .cell-more');
    cells.forEach((cell, i) => {
      if (i !== active) row.insertBefore(cell, i < active ? cells[active] : more);
    });
  }

  private order(layout: DataTableLayout): string[] {
    const named = this.natural.filter((id) => id[0] === '=');
    const order = layout.columns.map(({ key }) => `=${key}`).filter((id) => named.includes(id));
    named.forEach((id, i) => {
      // A new column comes after the one that the server has before it.
      if (!order.includes(id)) order.splice(i ? order.indexOf(named[i - 1]) + 1 : 0, 0, id);
    });
    return this.natural.map((id) => (id[0] === '=' ? order.shift()! : id));
  }

  // --- cells across columns -----------------------------------------------------

  private noteSpans(row: Row, cells: Cell[]) {
    let at = 0;
    const spans = cells.map((cell) => {
      const id = cell.colSpan > 1 ? undefined : this.natural[at];
      at += cell.colSpan;
      return { cell, id };
    });
    // Another sum says nothing about the columns, except in a row of one cell.
    if (cells.length === 1 || at === this.natural.length) this.spanned.set(row, spans);
  }

  /** The total of a column stays under it, and the label fills what is left. */
  fitSpans(table: HTMLTableElement, visible: Cell[], more: boolean) {
    const ids = visible.map((th) => this.ids.get(th)!);
    const stamp = [...ids, more].join('\n');
    for (const row of Array.from(table.rows)) {
      const spans = this.spanned.get(row);
      if (!spans || this.done.get(row) === stamp) continue;
      this.done.set(row, stamp);
      row.querySelectorAll(':scope > .col-filler').forEach((cell) => cell.remove());
      if (spans.length === 1) {
        spans[0].cell.colSpan = Math.max(1, ids.length + (more ? 1 : 0));
        continue;
      }
      const wide = spans.filter(({ id }) => !id).map(({ cell }) => cell);
      const label = !spans[0].id;
      const shown: Cell[] = [];
      let run = 0;
      const fill = () => {
        if (!run) return;
        const cell = wide.shift() ?? Object.assign(document.createElement('td'), { className: 'col-filler' });
        cell.colSpan = run;
        shown.push(cell);
        run = 0;
      };
      ids.forEach((id, i) => {
        const own = spans.find((span) => span.id === id);
        // The label comes first, even in the place of a total.
        if (!own || (label && !i)) {
          run++;
        } else {
          fill();
          shown.push(own.cell);
        }
      });
      fill();
      const hidden = spans.map(({ cell }) => cell).filter((cell) => !shown.includes(cell));
      shown.forEach((cell) => cell.classList.remove('col-hidden'));
      hidden.forEach((cell) => cell.classList.add('col-hidden'));
      this.place(row, [...shown, ...hidden]);
    }
  }
}
