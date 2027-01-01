# material-prompt



<!-- Auto Generated Below -->


## Overview

The field of a `material-chat`. Enter sends, Shift+Enter starts a new line.

## Properties

| Property      | Attribute     | Description                                                                                   | Type                  | Default     |
| ------------- | ------------- | --------------------------------------------------------------------------------------------- | --------------------- | ----------- |
| `ariaLabel`   | `aria-label`  |                                                                                               | `string \| undefined` | `undefined` |
| `busy`        | `busy`        | An answer is on its way: the button stops it, and the next message can be typed but not sent. | `boolean`             | `false`     |
| `disabled`    | `disabled`    |                                                                                               | `boolean`             | `false`     |
| `name`        | `name`        |                                                                                               | `string \| undefined` | `undefined` |
| `placeholder` | `placeholder` |                                                                                               | `string \| undefined` | `undefined` |
| `value`       | `value`       |                                                                                               | `string`              | `''`        |


## Events

| Event                  | Description                                                                                                                        | Type                              |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| `materialPromptStop`   |                                                                                                                                    | `CustomEvent<void>`               |
| `materialPromptSubmit` | The form around is sent after it, and the field is cleared. To keep the text and the form where they are, call `preventDefault()`. | `CustomEvent<{ value: string; }>` |


## Slots

| Slot            | Description                                             |
| --------------- | ------------------------------------------------------- |
| `"attachments"` | What goes with the message, above the text.             |
| `"leading"`     | A button before the text, to attach a file for example. |


## Dependencies

### Depends on

- [material-icon-button](../material-icon-button)

### Graph
```mermaid
graph TD;
  material-prompt --> material-icon-button
  style material-prompt fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
