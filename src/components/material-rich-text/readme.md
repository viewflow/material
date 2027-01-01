# material-rich-text



<!-- Auto Generated Below -->


## Properties

| Property      | Attribute     | Description                                                                                                              | Type                  | Default                                                            |
| ------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------ | --------------------- | ------------------------------------------------------------------ |
| `ariaLabel`   | `aria-label`  |                                                                                                                          | `string \| undefined` | `undefined`                                                        |
| `disabled`    | `disabled`    |                                                                                                                          | `boolean`             | `false`                                                            |
| `error`       | `error`       |                                                                                                                          | `boolean`             | `false`                                                            |
| `errorText`   | `error-text`  |                                                                                                                          | `string \| undefined` | `undefined`                                                        |
| `helpText`    | `help-text`   |                                                                                                                          | `string \| undefined` | `undefined`                                                        |
| `label`       | `label`       |                                                                                                                          | `string \| undefined` | `undefined`                                                        |
| `name`        | `name`        |                                                                                                                          | `string \| undefined` | `undefined`                                                        |
| `placeholder` | `placeholder` |                                                                                                                          | `string \| undefined` | `undefined`                                                        |
| `readOnly`    | `readonly`    |                                                                                                                          | `boolean`             | `false`                                                            |
| `required`    | `required`    |                                                                                                                          | `boolean`             | `false`                                                            |
| `toolbar`     | `toolbar`     | Space-separated actions in display order. Add p, h1, h2, h3 or blockquote for blocks. An empty string hides the toolbar. | `string`              | `'bold italic underline strike ul ol link unlink clear undo redo'` |
| `value`       | `value`       | HTML string. Server-rendered initial content goes here.                                                                  | `string`              | `''`                                                               |


## Events

| Event         | Description | Type                              |
| ------------- | ----------- | --------------------------------- |
| `valueChange` |             | `CustomEvent<{ value: string; }>` |
| `valueInput`  |             | `CustomEvent<{ value: string; }>` |


## Methods

### `checkValidity() => Promise<boolean>`

Constraint validation, like a native input.

#### Returns

Type: `Promise<boolean>`



### `reportValidity() => Promise<boolean>`

Constraint validation that also shows what is wrong.

#### Returns

Type: `Promise<boolean>`




## Dependencies

### Depends on

- [material-checkbox](../material-checkbox)

### Graph
```mermaid
graph TD;
  material-rich-text --> material-checkbox
  style material-rich-text fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
