# material-diagram



<!-- Auto Generated Below -->


## Overview

A preview and a full-screen view of the same drawing. Supply an image,
SVG or canvas with intrinsic dimensions and a text alternative nearby.

## Properties

| Property             | Attribute | Description                                                         | Type     | Default     |
| -------------------- | --------- | ------------------------------------------------------------------- | -------- | ----------- |
| `label` _(required)_ | `label`   | Accessible name of the preview and title of the full-screen dialog. | `string` | `undefined` |


## Slots

| Slot        | Description                                                |
| ----------- | ---------------------------------------------------------- |
|             | The drawing, including any rendering supplied by the host. |
| `"actions"` | Optional dialog actions, for example a download button.    |


## Dependencies

### Depends on

- [material-dialog](../material-dialog)
- [material-toolbar](../material-toolbar)
- [material-icon-button](../material-icon-button)

### Graph
```mermaid
graph TD;
  material-diagram --> material-dialog
  material-diagram --> material-toolbar
  material-diagram --> material-icon-button
  material-dialog --> material-icon-button
  style material-diagram fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
