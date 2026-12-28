# material-time-picker



<!-- Auto Generated Below -->


## Overview

Google's modal time picker: a dial and a keyboard input to switch between.
With `hide-actions` it comes without the container, for a place that has
one.

## Properties

| Property      | Attribute      | Description                                                                                                                                                                                                            | Type                  | Default     |
| ------------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- | ----------- |
| `cancelLabel` | `cancel-label` |                                                                                                                                                                                                                        | `string`              | `''`        |
| `hideActions` | `hide-actions` | Leave out Cancel, OK and the container around the picker, for a form or a dialog that has its own. The button that switches the view stays, and so does the dial in a low window, where otherwise only the fields fit. | `boolean`             | `false`     |
| `locale`      | `locale`       | Override locale for default-mode resolution.                                                                                                                                                                           | `string`              | `''`        |
| `maximum`     | `maximum`      | Latest selectable time as `HH:MM`. Empty = no upper bound.                                                                                                                                                             | `string`              | `''`        |
| `minimum`     | `minimum`      | Earliest selectable time as `HH:MM`. Empty = no lower bound.                                                                                                                                                           | `string`              | `''`        |
| `mode`        | `mode`         | `'12'` (AM/PM) or `'24'`. Anything else picks what the locale prefers.                                                                                                                                                 | `"12" \| "24"`        | `'24'`      |
| `okLabel`     | `ok-label`     |                                                                                                                                                                                                                        | `string`              | `''`        |
| `precision`   | `precision`    | Granularity of selectable times as `HH:MM`. Default `00:01` allows any minute. `00:15` snaps to quarters; `01:00` only allows on-the-hour.                                                                             | `string`              | `'00:01'`   |
| `timeZone`    | `time-zone`    | Enable current time shortcuts in this IANA zone, UTC offset or "local" browser time.                                                                                                                                   | `string \| undefined` | `undefined` |
| `value`       | `value`        | Selected time as ISO 24h `HH:MM`. Starts at the current time when empty, and moves to the nearest one that `precision` and the limits allow.                                                                           | `string`              | `''`        |
| `view`        | `view`         | Active view inside the picker. Toggled by the keyboard/clock icon.                                                                                                                                                     | `"dial" \| "input"`   | `'dial'`    |


## Events

| Event          | Description | Type                                             |
| -------------- | ----------- | ------------------------------------------------ |
| `pickerCancel` |             | `CustomEvent<void>`                              |
| `pickerOk`     |             | `CustomEvent<{ value: string; }>`                |
| `valueChange`  |             | `CustomEvent<{ value: string; }>`                |
| `viewChange`   |             | `CustomEvent<{ view: MaterialTimePickerView; }>` |


## Methods

### `setFocus() => Promise<void>`

Start over from the hour, and focus it.

#### Returns

Type: `Promise<void>`




## Shadow Parts

| Part        | Description |
| ----------- | ----------- |
| `"actions"` |             |


## Dependencies

### Used by

 - [material-datetime-field](../material-datetime-field)
 - [material-time-field](../material-time-field)

### Depends on

- [material-icon-button](../material-icon-button)
- [material-button](../material-button)

### Graph
```mermaid
graph TD;
  material-time-picker --> material-icon-button
  material-time-picker --> material-button
  material-datetime-field --> material-time-picker
  material-time-field --> material-time-picker
  style material-time-picker fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
