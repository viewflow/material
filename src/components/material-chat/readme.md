# material-chat



<!-- Auto Generated Below -->


## Overview

A conversation: messages and the field under them. It fills its container, a
`material-side-sheet` for example. It does not talk to a server: you listen
to `materialPromptSubmit` and pass the answer to `update()`.

## Properties

| Property    | Attribute    | Description                             | Type                  | Default     |
| ----------- | ------------ | --------------------------------------- | --------------------- | ----------- |
| `ariaLabel` | `aria-label` | Names the messages for a screen reader. | `string \| undefined` | `undefined` |


## Methods

### `update(change: ChatUpdate) => Promise<boolean>`

Add a message, or change the one with the same `id`. Returns `false` for
what comes too late: an answer that is stopped, failed, or complete only
starts again with the status `pending`.

#### Parameters

| Name     | Type         | Description |
| -------- | ------------ | ----------- |
| `change` | `ChatUpdate` |             |

#### Returns

Type: `Promise<boolean>`




## Slots

| Slot       | Description                                    |
| ---------- | ---------------------------------------------- |
|            | `material-message` elements, the oldest first. |
| `"prompt"` | A `material-prompt`.                           |


## Dependencies

### Depends on

- [material-message](../material-message)
- [material-icon-button](../material-icon-button)

### Graph
```mermaid
graph TD;
  material-chat --> material-message
  material-chat --> material-icon-button
  material-message --> material-button
  style material-chat fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
