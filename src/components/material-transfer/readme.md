# material-transfer



<!-- Auto Generated Below -->


## Properties

| Property         | Attribute         | Description                                                          | Type                            | Default     |
| ---------------- | ----------------- | -------------------------------------------------------------------- | ------------------------------- | ----------- |
| `ariaLabel`      | `aria-label`      | Accessible name of the whole control. A `<label for>` gives one too. | `string \| undefined`           | `undefined` |
| `availableLabel` | `available-label` |                                                                      | `string`                        | `''`        |
| `chosenLabel`    | `chosen-label`    |                                                                      | `string`                        | `''`        |
| `disabled`       | `disabled`        |                                                                      | `boolean`                       | `false`     |
| `error`          | `error`           |                                                                      | `boolean`                       | `false`     |
| `errorText`      | `error-text`      |                                                                      | `string \| undefined`           | `undefined` |
| `filter`         | `filter`          | Per-side search boxes.                                               | `boolean`                       | `true`      |
| `helpText`       | `help-text`       |                                                                      | `string \| undefined`           | `undefined` |
| `label`          | `label`           |                                                                      | `string \| undefined`           | `undefined` |
| `name`           | `name`            |                                                                      | `string \| undefined`           | `undefined` |
| `options`        | --                | Options provided from JS instead of slotted material-options.        | `TransferOption[] \| undefined` | `undefined` |
| `required`       | `required`        |                                                                      | `boolean`                       | `false`     |
| `size`           | `size`            | Visible rows per panel (sets the panel height).                      | `number`                        | `8`         |
| `values`         | --                | Chosen values — source of truth.                                     | `string[]`                      | `[]`        |


## Events

| Event         | Description | Type                                 |
| ------------- | ----------- | ------------------------------------ |
| `valueChange` |             | `CustomEvent<{ values: string[]; }>` |


## Methods

### `checkValidity() => Promise<boolean>`

Constraint validation, like a native input.

#### Returns

Type: `Promise<boolean>`



### `getValues() => Promise<string[]>`



#### Returns

Type: `Promise<string[]>`



### `reportValidity() => Promise<boolean>`

Constraint validation that also shows what is wrong.

#### Returns

Type: `Promise<boolean>`




## Slots

| Slot | Description      |
| ---- | ---------------- |
|      | The default slot |


## Shadow Parts

| Part      | Description |
| --------- | ----------- |
| `"label"` |             |


## Dependencies

### Depends on

- [material-icon-button](../material-icon-button)

### Graph
```mermaid
graph TD;
  material-transfer --> material-icon-button
  style material-transfer fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
