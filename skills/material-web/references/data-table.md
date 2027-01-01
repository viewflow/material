# Data table — material-data-table

Wraps a **real, server-rendered `<table>`** and adds behavior: sorting affordances, row selection, virtual scroll, column resize/reorder, pinned columns, group folding, inline editing, and responsive column hiding. It never owns the data — you render the `<table>` (rows, cells, aggregates, form controls) on the server; the component enhances what's there. Everything degrades to a plain table if the script never loads.

```html
<material-data-table>
  <table>
    <thead><tr><th>…</th></tr></thead>
    <tbody><tr><td>…</td></tr></tbody>
  </table>
</material-data-table>
```

Attributes (all boolean unless noted): `sticky-header`, `dense`, `loading`, `virtual`, `resizable`, `reorderable`, `sticky-start="N"` (number). `sticky-header` and `virtual` require a `max-height` on the host (it is the scroll container — set via class or style).

## Look

Every row is a filled container, like an item of a segmented `material-list`; the first column is the row's label (16px, its link in the color of the text). The table brings its own rounded pane in `surface-container`: don't wrap it in a card and don't add borders. On a page that has this color itself, let the rows lie on the page: `material-data-table { border: 0; border-radius: 0; background: none; }`.

## Column alignment

Add `class="numeric"` to a `<th>`/`<td>` to right-align numbers. That's the only cell class the layout needs; the rest below are behavioral contracts.

## Sorting

Sorting itself is server-driven — make each sortable header's label a link or button, and reflect the current sort with `aria-sort` on the `<th>`. The component emits an event when a header is activated so you can update the query.

```html
<th aria-sort="ascending"><a href="?o=number">PO #</a></th>
<th data-sort="stock" class="numeric"><button type="button">In stock</button></th>
```

- `data-sort="<key>"` names the column in the event (falls back to `data-column`, then index).
- Event: `materialSort` → `{column, direction}` (`direction` is `'ascending'` | `'descending'`). Handle it by reloading/re-querying sorted data (or sort client-side yourself).

## Column filters

`data-filter="<id>"` on a `<th>` gives it a button that opens a part of your page as a popover. Keep those parts in one GET form beside the table, never inside the form around it, so that every filter is sent together with the others and with the sort order.

```html
<form method="get">
  <input type="hidden" name="o" value="number">
  <div id="f-customer" popover>
    <material-textfield name="customer" label="Customer contains" value="acme"></material-textfield>
  </div>
  <div id="f-state" popover>
    <material-checkbox name="state" value="open" label="Open" checked></material-checkbox>
    <material-checkbox name="state" value="paid" label="Paid"></material-checkbox>
  </div>
</form>
<material-data-table><table><thead><tr>
  <th data-column="customer" data-filter="f-customer"><a href="?o=customer&customer=acme">Customer</a></th>
  <th data-column="state" data-filter="f-state" data-hide-below="600">Status</th>
</tr></thead>…</table></material-data-table>
```

- The table adds Clear and Apply. Both, and Enter, submit the form: filter the whole query on the server and render the controls with their values. Escape or a click outside takes the changes back.
- The button is highlighted and named with the values ("Filter: Status, Open"). `data-filter-summary` on the `<th>` replaces that text; an empty one means that nothing is filtered.
- Event: `materialFilter` → `{column, values}` before the form is sent. `preventDefault()` keeps the form here, for a client that loads the rows itself.
- While the column is hidden on a narrow screen, its button is in the details of each row.
- Give every filter its own id, also across two tables.

## Row selection

Put a checkbox in a `<td class="cell-select">` per row and a select-all checkbox (marked `data-select-all`) in the header cell. Checkboxes may be `material-checkbox` or native `<input type=checkbox>`. Give each row checkbox a `name` + `value` so selections post with a surrounding form.

```html
<thead><tr>
  <th class="cell-select"><material-checkbox data-select-all aria-label="Select all rows"></material-checkbox></th>
  <th>PO #</th>
</tr></thead>
<tbody><tr>
  <td class="cell-select"><material-checkbox name="selected" value="142" aria-label="Select PO-2026-0142"></material-checkbox></td>
  <td>PO-2026-0142</td>
</tr></tbody>
```

- The component wires select-all ↔ per-row state (including the indeterminate middle state).
- Event: `materialSelectionChange` → `{values, count, allSelected}` (`values` = checked row values in DOM order).
- Methods: `getSelected()`, `clearSelection()`.

## Virtual scroll

For thousands of server-rendered rows: `virtual` display:none's off-screen rows behind two spacer rows so scrolling stays cheap. Requires a `max-height` on the host **and uniform row heights** (don't mix row heights, or positions drift).

```html
<material-data-table virtual class="block max-h-[70vh]">
  <table> … thousands of <tr> … </table>
</material-data-table>
```

## Resize & reorder columns

- `resizable` — drag a header cell's trailing edge to resize, or press it for a menu that does the same without dragging. Event: `materialColumnResize` → `{column, width}`.
- `reorderable` — drag a header cell sideways to reorder, or use the menu at its trailing edge. Event: `materialColumnReorder` → `{column, from, to}`.
- `column` is the `<th>`'s `data-column` / `data-sort`, else its index as a string. Persist width/order server-side from these events; the component moves the DOM but doesn't remember across loads.

## Column chooser and saved layout

`layout` lets the user hide columns and keeps the whole arrangement: order, widths, hidden columns. Start with an empty value, store what the event gives, and render it into the attribute the next time. Give every column that can change a `data-column`.

```html
<material-button icon="view_column" label="Columns" aria-haspopup="dialog" data-table-columns="orders"></material-button>
<material-data-table id="orders" resizable reorderable layout='{"columns":[{"key":"total"},{"key":"city","hidden":true}]}'>
  <table><thead><tr>
    <th data-column="number" data-column-required>PO #</th>
    <th data-column="city">City</th>
    <th data-column="total" class="numeric">Total</th>
  </tr></thead>…</table>
</material-data-table>
```

- Any button with `data-table-columns="<table id>"` opens the list of columns, with Reset.
- Event: `materialLayoutChange` → `{layout}` = `{columns: [{key, hidden?, width?}]}` in the order on the screen, after hide, move, resize and reset. Store it per user as JSON.
- Always render the table in its own order, never in the saved one: the component arranges it, also the rows of a later fragment swap, group rows and the empty row.
- `data-column-required` keeps a column on the screen. A header without `data-column`, or with one that is used twice, keeps its place and is always shown.
- Unknown keys are ignored. A new column appears after the one that stands before it in your table.
- A column that the user has hidden is not in the row details of a narrow table, unlike one under `data-hide-below`. Its form controls are still sent.

## Pinned columns

`sticky-start="N"` keeps the first N columns fixed while the table scrolls horizontally. RTL-correct (pins the leading columns). An edge shadow appears once the body is horizontally scrolled.

```html
<material-data-table sticky-start="2" class="block overflow-x-auto"> … </material-data-table>
```

## Row grouping (server-computed aggregates)

Render group-header rows as `<tr class="row-group" data-group="<key>">` with aggregate cells; the component injects a fold/unfold toggle button and hides/shows the member rows below it.

```html
<tr class="row-group" data-group="west">
  <td colspan="2">West region · 2 orders</td>
  <td class="numeric">$15,580.50</td>
</tr>
<tr><td>…</td><td>…</td><td class="numeric">…</td></tr>   <!-- member rows follow -->
```

- Event: `materialGroupToggle` → `{group, collapsed}`.

## Inline editing

Give a plain form control `class="cell-edit"`; it reads as text until focused, then behaves as an input, and posts with the form. Emits a change event you can relay to the server.

```html
<td class="numeric">
  <input class="cell-edit" name="qty-1" type="number" value="14" aria-label="Quantity for SKU-001">
</td>
```

- Event: `materialCellEdit` → `{name, value}`.

## Responsive columns

Mark lower-priority headers `data-hide-below="<px>"`; the column hides when the **host** (container, not viewport) is narrower than that width. When any column is hidden, the component adds a trailing "…" cell per row that folds out the hidden fields inline — no card stacking, no horizontal scroll needed.

```html
<th>PO #</th>
<th data-hide-below="620">Vendor</th>
<th data-hide-below="480">Date</th>
```

Combine with `sticky-header`, `dense`, and selection freely — the sweep is idempotent, so server-side re-renders (fragment reloads) re-enhance cleanly.

## material-chart — a table as a chart

Bars or lines from a plain `<table>`, drawn with Chart.js. It is a file of its own, about 70 KB gzipped, and no part of the main bundle. Load it on the pages that need it:

```html
<script type="module" src="{% static 'material/js/material-chart.min.js' %}"></script>

<material-chart type="bar">
  <table>
    <caption>Orders by status</caption>
    <thead><tr><th>Status</th><th data-key="orders">Orders</th></tr></thead>
    <tbody>
      <tr data-key="draft"><th>Draft</th><td data-value="1200"><a href="/orders/?status=draft">1,200</a></td></tr>
      <tr data-key="lost"><th>Lost</th><td></td></tr>
    </tbody>
  </table>
</material-chart>
```

With a bundler: `import 'advanced-material-web/chart'`.

- The first column holds the categories, every other one is a series. An empty cell is a missing value, and a line breaks there; `0` is zero. Put the plain number into `data-value` when the text has separators or a currency.
- `type` — `bar` (default) | `line`. `summary` replaces the sentence with the highest and the lowest value. `loading`, and `error="…"` with your message, stand in for the chart.
- The user opens the table under the chart. It is printed, and it is what shows if the file does not load.
- A click on a bar or a point follows the link in its cell, or the one in the first cell of the row. Both the chart and the table send `materialChartSelect` (`{key, series, value}`) first; `preventDefault()` stops the link. For the keyboard, a value needs a link or a button in the table.
- Change the table, for example with htmx, and the chart follows.
- Colours: `--md-chart-1` … `--md-chart-4`, height: `--md-chart-height`, and `--md-chart-surface` if the chart is not on `surface`. Up to four series differ in texture, dash and marker too. One scale only: make two charts for two units.
