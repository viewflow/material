# material-file-field



<!-- Auto Generated Below -->


## Properties

| Property            | Attribute        | Description                                                              | Type                     | Default      |
| ------------------- | ---------------- | ------------------------------------------------------------------------ | ------------------------ | ------------ |
| `accept`            | `accept`         |                                                                          | `string \| undefined`    | `undefined`  |
| `ariaLabel`         | `aria-label`     |                                                                          | `string \| undefined`    | `undefined`  |
| `changeLabel`       | `change-label`   | Names of the buttons (defaults resolve through gettext / Django jsi18n). | `string`                 | `''`         |
| `clearLabel`        | `clear-label`    | Pressed while the file is going to be removed.                           | `string`                 | `''`         |
| `currentName`       | `current-name`   |                                                                          | `string \| undefined`    | `undefined`  |
| `currentUrl`        | `current-url`    |                                                                          | `string \| undefined`    | `undefined`  |
| `disabled`          | `disabled`       |                                                                          | `boolean`                | `false`      |
| `downloadLabel`     | `download-label` |                                                                          | `string`                 | `''`         |
| `error`             | `error`          |                                                                          | `boolean`                | `false`      |
| `errorText`         | `error-text`     |                                                                          | `string \| undefined`    | `undefined`  |
| `helpText`          | `help-text`      |                                                                          | `string \| undefined`    | `undefined`  |
| `label`             | `label`          |                                                                          | `string \| undefined`    | `undefined`  |
| `multiple`          | `multiple`       |                                                                          | `boolean`                | `false`      |
| `name` _(required)_ | `name`           |                                                                          | `string`                 | `undefined`  |
| `required`          | `required`       |                                                                          | `boolean`                | `false`      |
| `variant`           | `variant`        |                                                                          | `"filled" \| "outlined"` | `'outlined'` |


## Events

| Event        | Description | Type                                                                    |
| ------------ | ----------- | ----------------------------------------------------------------------- |
| `fileChange` |             | `CustomEvent<{ file: File \| null; files: File[]; cleared: boolean; }>` |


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


## Dependencies

### Depends on

- [material-textfield](../material-textfield)
- [material-icon-button](../material-icon-button)

### Graph
```mermaid
graph TD;
  material-file-field --> material-textfield
  material-file-field --> material-icon-button
  material-textfield --> material-icon-button
  style material-file-field fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
