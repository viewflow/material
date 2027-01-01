# material-button



<!-- Auto Generated Below -->


## Properties

| Property              | Attribute             | Description                                                                                                                                                                                                                                                                                                   | Type                                                        | Default     |
| --------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ----------- |
| `ariaExpanded`        | `aria-expanded`       |                                                                                                                                                                                                                                                                                                               | `string \| undefined`                                       | `undefined` |
| `ariaHasPopup`        | `aria-haspopup`       | What the button opens, and whether it is open. A popover named in `popovertarget` says it by itself.                                                                                                                                                                                                          | `string \| undefined`                                       | `undefined` |
| `ariaLabel`           | `aria-label`          |                                                                                                                                                                                                                                                                                                               | `string \| undefined`                                       | `undefined` |
| `disabled`            | `disabled`            |                                                                                                                                                                                                                                                                                                               | `boolean`                                                   | `false`     |
| `download`            | `download`            |                                                                                                                                                                                                                                                                                                               | `string \| undefined`                                       | `undefined` |
| `form`                | `form`                | Native `<button form="id">` parity: submit or reset the form with that id instead of the enclosing one — the dialog layout, where the button sits in the actions slot beside the form rather than inside it. The `form` content attribute is not honoured for custom elements, so this prop stands in for it. | `string \| undefined`                                       | `undefined` |
| `href`                | `href`                |                                                                                                                                                                                                                                                                                                               | `string \| undefined`                                       | `undefined` |
| `icon`                | `icon`                |                                                                                                                                                                                                                                                                                                               | `string \| undefined`                                       | `undefined` |
| `label`               | `label`               |                                                                                                                                                                                                                                                                                                               | `string \| undefined`                                       | `undefined` |
| `name`                | `name`                |                                                                                                                                                                                                                                                                                                               | `string \| undefined`                                       | `undefined` |
| `popoverTarget`       | `popovertarget`       |                                                                                                                                                                                                                                                                                                               | `string \| undefined`                                       | `undefined` |
| `popoverTargetAction` | `popovertargetaction` |                                                                                                                                                                                                                                                                                                               | `"hide" \| "show" \| "toggle" \| undefined`                 | `undefined` |
| `rel`                 | `rel`                 |                                                                                                                                                                                                                                                                                                               | `string \| undefined`                                       | `undefined` |
| `selected`            | `selected`            |                                                                                                                                                                                                                                                                                                               | `boolean`                                                   | `false`     |
| `shape`               | `shape`               | Resting corner shape. `round` is the pill default; `square` uses the small rounded-rect resting radius (parity with icon-button's `shape`). A press tightens the corners of either.                                                                                                                           | `"round" \| "square"`                                       | `'round'`   |
| `size`                | `size`                |                                                                                                                                                                                                                                                                                                               | `"l" \| "m" \| "s" \| "xl" \| "xs"`                         | `'s'`       |
| `softDisabled`        | `soft-disabled`       | Disabled but still focusable/reachable by keyboard and AT, per https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/#kbd_disabled_controls. Visually identical to `disabled`; the click handler blocks activation instead of the element leaving the tab order.                                       | `boolean`                                                   | `false`     |
| `target`              | `target`              |                                                                                                                                                                                                                                                                                                               | `"_blank" \| "_parent" \| "_self" \| "_top" \| undefined`   | `undefined` |
| `toggle`              | `toggle`              | Toggle (selectable) button — exposes `aria-pressed`, a selected color treatment and a shape morph. Enables label-button selection inside `material-button-group`.                                                                                                                                             | `boolean`                                                   | `false`     |
| `trailingIcon`        | `trailing-icon`       |                                                                                                                                                                                                                                                                                                               | `string \| undefined`                                       | `undefined` |
| `type`                | `type`                | Native `<button>` parity: defaults to `submit` (like a plain `<button>` in a form), not `button`. Set `type="button"` explicitly to opt out.                                                                                                                                                                  | `"button" \| "reset" \| "submit"`                           | `'submit'`  |
| `value`               | `value`               |                                                                                                                                                                                                                                                                                                               | `string \| undefined`                                       | `undefined` |
| `variant`             | `variant`             |                                                                                                                                                                                                                                                                                                               | `"elevated" \| "filled" \| "outlined" \| "text" \| "tonal"` | `'filled'`  |


## Events

| Event            | Description | Type                                  |
| ---------------- | ----------- | ------------------------------------- |
| `selectedChange` |             | `CustomEvent<{ selected: boolean; }>` |


## Slots

| Slot | Description      |
| ---- | ---------------- |
|      | The default slot |


## Shadow Parts

| Part       | Description |
| ---------- | ----------- |
| `"button"` |             |


## Dependencies

### Used by

 - [material-data-table](../material-data-table)
 - [material-date-field](../material-date-field)
 - [material-date-range-field](../material-date-range-field)
 - [material-datetime-field](../material-datetime-field)
 - [material-message](../material-message)
 - [material-proposal](../material-proposal)
 - [material-time-picker](../material-time-picker)
 - [material-timeline](../material-timeline)

### Graph
```mermaid
graph TD;
  material-data-table --> material-button
  material-date-field --> material-button
  material-date-range-field --> material-button
  material-datetime-field --> material-button
  material-message --> material-button
  material-proposal --> material-button
  material-time-picker --> material-button
  material-timeline --> material-button
  style material-button fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
