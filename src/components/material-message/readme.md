# material-message



<!-- Auto Generated Below -->


## Overview

One message of a `material-chat`. `text` is shown as it is, never as HTML;
`[1]` in it links to the first of `sources`.

## Properties

| Property    | Attribute    | Description                                              | Type                                                              | Default       |
| ----------- | ------------ | -------------------------------------------------------- | ----------------------------------------------------------------- | ------------- |
| `errorText` | `error-text` | Shown when `status` is `failed`.                         | `string`                                                          | `''`          |
| `from`      | `from`       |                                                          | `"assistant" \| "user"`                                           | `'assistant'` |
| `messageId` | `message-id` | Identifies the message in `update()` of `material-chat`. | `string \| undefined`                                             | `undefined`   |
| `sources`   | --           |                                                          | `MessageSource[]`                                                 | `[]`          |
| `status`    | `status`     |                                                          | `"complete" \| "failed" \| "pending" \| "stopped" \| "streaming"` | `'complete'`  |
| `text`      | `text`       |                                                          | `string`                                                          | `''`          |


## Events

| Event                  | Description                                | Type                                         |
| ---------------------- | ------------------------------------------ | -------------------------------------------- |
| `materialMessageRetry` | "Try again" on a stopped or failed answer. | `CustomEvent<{ id?: string \| undefined; }>` |


## Slots

| Slot        | Description                                                                                                        |
| ----------- | ------------------------------------------------------------------------------------------------------------------ |
|             | What follows the text, such as a `material-proposal`, or the whole content as HTML that your server has made safe. |
| `"actions"` | Buttons under the message.                                                                                         |


## Dependencies

### Used by

 - [material-chat](../material-chat)

### Depends on

- [material-button](../material-button)

### Graph
```mermaid
graph TD;
  material-message --> material-button
  material-chat --> material-message
  style material-message fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
