# material-code-field



<!-- Auto Generated Below -->


## Overview

A field for a one-time code, such as the six digits of a second factor.

## Properties

| Property    | Attribute    | Description                                             | Type                          | Default     |
| ----------- | ------------ | ------------------------------------------------------- | ----------------------------- | ----------- |
| `ariaLabel` | `aria-label` |                                                         | `string \| undefined`         | `undefined` |
| `disabled`  | `disabled`   |                                                         | `boolean`                     | `false`     |
| `error`     | `error`      |                                                         | `boolean`                     | `false`     |
| `errorText` | `error-text` |                                                         | `string \| undefined`         | `undefined` |
| `helpText`  | `help-text`  |                                                         | `string \| undefined`         | `undefined` |
| `label`     | `label`      |                                                         | `string \| undefined`         | `undefined` |
| `length`    | `length`     | How many characters the code has.                       | `number`                      | `6`         |
| `name`      | `name`       |                                                         | `string \| undefined`         | `undefined` |
| `readOnly`  | `readonly`   |                                                         | `boolean`                     | `false`     |
| `required`  | `required`   |                                                         | `boolean`                     | `false`     |
| `type`      | `type`       | `numeric` takes digits, `alphanumeric` letters as well. | `"alphanumeric" \| "numeric"` | `'numeric'` |
| `value`     | `value`      | A string: zeros at the start stay.                      | `string`                      | `''`        |


## Events

| Event                  | Description                                     | Type                              |
| ---------------------- | ----------------------------------------------- | --------------------------------- |
| `materialCodeComplete` | All characters are there. The form is not sent. | `CustomEvent<{ value: string; }>` |
| `valueChange`          |                                                 | `CustomEvent<{ value: string; }>` |
| `valueInput`           |                                                 | `CustomEvent<{ value: string; }>` |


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

| Slot          | Description                 |
| ------------- | --------------------------- |
| `"help-link"` | A link after the help text. |


----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
