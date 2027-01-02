# material-data-table

Progressive enhancement over a server-rendered `<table>` — built for Django +
Unpoly fragment swaps, but the markup contract works from any framework. The
component never renders or reorders rows; it wires behavior around the light
DOM and re-syncs via MutationObserver when a fragment replaces the rows.
Styles live in the document stylesheet (`material.css`), not in a shadow root.

```html
<material-data-table sticky-header class="max-h-[70vh]">
  <table>
    <thead><tr>
      <th class="cell-select">
        <material-checkbox data-select-all aria-label="Select all"></material-checkbox>
      </th>
      <!-- server-driven sort: plain links + aria-sort on the active column -->
      <th aria-sort="ascending"><a href="?o=number">Number</a></th>
      <!-- client-driven sort: a button instead of a link emits materialSort -->
      <th data-sort="total" class="numeric"><button type="button">Total</button></th>
    </tr></thead>
    <tbody>
      <tr data-row-link>
        <td class="cell-select">
          <material-checkbox name="selected" value="42" aria-label="Select PO-042"></material-checkbox>
        </td>
        <td><a href="/orders/42/">PO-042</a></td>
        <td class="numeric">$12,000</td>
      </tr>
      <!-- empty queryset: <tr><td class="empty" colspan="3">No results</td></tr> -->
    </tbody>
  </table>
  <footer>…pagination…</footer>
</material-data-table>
```

Markup contract:

- `material-checkbox[data-select-all]` in `<thead>` — select-all with
  indeterminate state; a row's checkbox is `[data-row-select]` or the first
  checkbox in the row's first cell. Checkboxes are form-associated, so bulk
  actions are a plain form POST (`request.POST.getlist('selected')`).
- `th a` — server-driven sorting; mark the active column with `aria-sort`.
  `th[data-sort]` with a `<button>` (no link) emits `materialSort` instead.
- `tr[data-row-link]` — clicks on row dead space proxy to the row's first
  `<a href>` (Unpoly attributes on it keep working); clicks on interactive
  elements are left alone.
- Cell modifiers: `numeric` (end-aligned, tabular digits), `cell-select`,
  `td.empty` (centered empty state).

The rows look like the items of a segmented `material-list`, and the first
column is the label of the row. The table brings its own pane, so don't put it
into a card. When the page itself has the color of the pane, `surface-container`,
the rows can lie on the page:

```css
material-data-table { border: 0; border-radius: 0; background: none; }
```

<!-- Auto Generated Below -->


## Properties

| Property         | Attribute         | Description                                                                                                                                                                                           | Type                                     | Default     |
| ---------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ----------- |
| `dense`          | `dense`           | Tighter rows (40dp in place of 56dp) for dense listings.                                                                                                                                              | `boolean`                                | `false`     |
| `groupAccordion` | `group-accordion` | Allow at most one expanded row group. Initially keep the first open group.                                                                                                                            | `boolean`                                | `false`     |
| `layout`         | `layout`          | The columns as the user has arranged them: an object, or its JSON in the attribute. Empty turns it on with nothing changed. Store what `materialLayoutChange` gives and render it here the next time. | `DataTableLayout \| string \| undefined` | `undefined` |
| `loading`        | `loading`         | Dim the body and ignore pointer input while a fragment loads.                                                                                                                                         | `boolean`                                | `false`     |
| `reorderable`    | `reorderable`     | Drag a header cell sideways to reorder columns, or press its edge for a menu.                                                                                                                         | `boolean`                                | `false`     |
| `resizable`      | `resizable`       | Drag a header cell's edge to resize its column, or press it for a menu.                                                                                                                               | `boolean`                                | `false`     |
| `stickyHeader`   | `sticky-header`   | Keep <thead> pinned while the body scrolls — pair with a max-height (class or style) on the host, which is the scroll container.                                                                      | `boolean`                                | `false`     |
| `stickyStart`    | `sticky-start`    | Pin the first N columns while the table scrolls horizontally.                                                                                                                                         | `number`                                 | `0`         |
| `virtual`        | `virtual`         | Windowed display for large tbodies (thousands of rows): rows outside the viewport are display:none behind two spacer rows. Pair with a max-height on the host and uniform row heights.                | `boolean`                                | `false`     |


## Events

| Event                     | Description                                                                                                                                                                                                                    | Type                                        |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------- |
| `materialCellEdit`        | Relays `change` from a `.cell-edit` control.                                                                                                                                                                                   | `CustomEvent<DataTableCellEditDetail>`      |
| `materialColumnReorder`   | Emitted after a column got another place.                                                                                                                                                                                      | `CustomEvent<DataTableColumnReorderDetail>` |
| `materialColumnResize`    | Emitted after a column got another width.                                                                                                                                                                                      | `CustomEvent<DataTableColumnResizeDetail>`  |
| `materialFilter`          | Apply or Clear in the filter of a column. Afterwards its form is sent; `preventDefault()` keeps it here.                                                                                                                       | `CustomEvent<DataTableFilterDetail>`        |
| `materialGroupToggle`     | Emitted when a `tr.row-group` is folded/unfolded.                                                                                                                                                                              | `CustomEvent<DataTableGroupToggleDetail>`   |
| `materialLayoutChange`    | The user has hidden, moved or resized a column, or has reset them all.                                                                                                                                                         | `CustomEvent<{ layout: DataTableLayout; }>` |
| `materialSelectionChange` | Emitted whenever the set of checked rows changes — user toggles, a select-all sweep, or a fragment swap replacing the rows.                                                                                                    | `CustomEvent<DataTableSelectionDetail>`     |
| `materialSort`            | Emitted on click inside `th[data-sort]` that contains no link (links mean server-driven sorting and are left to the browser/Unpoly). The consumer reorders its data and re-renders; this component never reorders rows itself. | `CustomEvent<DataTableSortDetail>`          |


## Methods

### `clearSelection() => Promise<void>`

Uncheck every row (and the header checkbox).

#### Returns

Type: `Promise<void>`



### `getSelected() => Promise<string[]>`

`value` of every checked row checkbox.

#### Returns

Type: `Promise<string[]>`




## Slots

| Slot | Description      |
| ---- | ---------------- |
|      | The default slot |


## Dependencies

### Depends on

- [material-checkbox](../material-checkbox)
- [material-button](../material-button)
- [material-menu](../material-menu)
- [material-menu-item](../material-menu-item)

### Graph
```mermaid
graph TD;
  material-data-table --> material-checkbox
  material-data-table --> material-button
  material-data-table --> material-menu
  material-data-table --> material-menu-item
  style material-data-table fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
