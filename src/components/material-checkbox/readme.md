# material-checkbox



<!-- Auto Generated Below -->


## Properties

| Property        | Attribute       | Description                                                                                                                                                                                                                                                                 | Type                  | Default     |
| --------------- | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- | ----------- |
| `ariaLabel`     | `aria-label`    |                                                                                                                                                                                                                                                                             | `string \| undefined` | `undefined` |
| `checked`       | `checked`       |                                                                                                                                                                                                                                                                             | `boolean`             | `false`     |
| `disabled`      | `disabled`      |                                                                                                                                                                                                                                                                             | `boolean`             | `false`     |
| `error`         | `error`         |                                                                                                                                                                                                                                                                             | `boolean`             | `false`     |
| `errorText`     | `error-text`    |                                                                                                                                                                                                                                                                             | `string \| undefined` | `undefined` |
| `helpText`      | `help-text`     |                                                                                                                                                                                                                                                                             | `string \| undefined` | `undefined` |
| `indeterminate` | `indeterminate` |                                                                                                                                                                                                                                                                             | `boolean`             | `false`     |
| `label`         | `label`         |                                                                                                                                                                                                                                                                             | `string \| undefined` | `undefined` |
| `name`          | `name`          |                                                                                                                                                                                                                                                                             | `string \| undefined` | `undefined` |
| `nested`        | `nested`        | Visual-only mode for composed widgets (a selectable list row): the inner button leaves the tab order — the enclosing widget drives the state and carries the semantics (aria-selected on the option). Still posts with the form. Set by material-list-item, rarely by hand. | `boolean`             | `false`     |
| `required`      | `required`      |                                                                                                                                                                                                                                                                             | `boolean`             | `false`     |
| `value`         | `value`         |                                                                                                                                                                                                                                                                             | `string`              | `'on'`      |


## Events

| Event           | Description | Type                                                         |
| --------------- | ----------- | ------------------------------------------------------------ |
| `checkedChange` |             | `CustomEvent<{ checked: boolean; indeterminate: boolean; }>` |


## Methods

### `checkValidity() => Promise<boolean>`

Constraint validation, like a native checkbox.

#### Returns

Type: `Promise<boolean>`



### `reportValidity() => Promise<boolean>`

Constraint validation. An invalid result renders the MD3 inline error
instead of the native bubble — see the `invalid` listener below.

#### Returns

Type: `Promise<boolean>`



### `setCustomValidity(message: string) => Promise<void>`

Sets a custom validity message, like a native checkbox's
`setCustomValidity()`. See material-textfield for the contract.

#### Parameters

| Name      | Type     | Description |
| --------- | -------- | ----------- |
| `message` | `string` |             |

#### Returns

Type: `Promise<void>`



### `toggle() => Promise<void>`

Programmatically toggle the checkbox as if a user clicked it.
Mirrors a real interaction: respects `disabled`, clears `indeterminate`
on first toggle, and emits `checkedChange`. Use this when another
component (e.g. a list-item handling Space) needs to drive the
checkbox without faking shadow-DOM clicks.

#### Returns

Type: `Promise<void>`




## Slots

| Slot          | Description |
| ------------- | ----------- |
| `"help-link"` |             |


## Dependencies

### Used by

 - [material-data-table](../material-data-table)
 - [material-rich-text](../material-rich-text)
 - [material-tree-item](../material-tree)

### Graph
```mermaid
graph TD;
  material-data-table --> material-checkbox
  material-rich-text --> material-checkbox
  material-tree-item --> material-checkbox
  style material-checkbox fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
