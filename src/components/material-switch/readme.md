# material-switch



<!-- Auto Generated Below -->


## Properties

| Property        | Attribute        | Description | Type                  | Default     |
| --------------- | ---------------- | ----------- | --------------------- | ----------- |
| `ariaLabel`     | `aria-label`     |             | `string \| undefined` | `undefined` |
| `checked`       | `checked`        |             | `boolean`             | `false`     |
| `disabled`      | `disabled`       |             | `boolean`             | `false`     |
| `error`         | `error`          |             | `boolean`             | `false`     |
| `errorText`     | `error-text`     |             | `string \| undefined` | `undefined` |
| `helpText`      | `help-text`      |             | `string \| undefined` | `undefined` |
| `icon`          | `icon`           |             | `string \| undefined` | `undefined` |
| `iconUnchecked` | `icon-unchecked` |             | `string \| undefined` | `undefined` |
| `label`         | `label`          |             | `string \| undefined` | `undefined` |
| `name`          | `name`           |             | `string \| undefined` | `undefined` |
| `readonly`      | `readonly`       |             | `boolean`             | `false`     |
| `required`      | `required`       |             | `boolean`             | `false`     |
| `value`         | `value`          |             | `string`              | `'on'`      |


## Events

| Event           | Description | Type                                 |
| --------------- | ----------- | ------------------------------------ |
| `checkedChange` |             | `CustomEvent<{ checked: boolean; }>` |


## Methods

### `checkValidity() => Promise<boolean>`

Constraint validation, like a native input.

#### Returns

Type: `Promise<boolean>`



### `reportValidity() => Promise<boolean>`

Constraint validation that also shows what is wrong.

#### Returns

Type: `Promise<boolean>`




## Slots

| Slot          | Description |
| ------------- | ----------- |
| `"help-link"` |             |


## Shadow Parts

| Part       | Description |
| ---------- | ----------- |
| `"label"`  |             |
| `"switch"` |             |


----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
