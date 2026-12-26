# material-side-sheet



<!-- Auto Generated Below -->


## Properties

| Property      | Attribute      | Description                                                        | Type                                  | Default     |
| ------------- | -------------- | ------------------------------------------------------------------ | ------------------------------------- | ----------- |
| `ariaLabel`   | `aria-label`   | Names it for a screen reader when there is no headline.            | `null \| string`                      | `null`      |
| `closeLabel`  | `close-label`  |                                                                    | `string`                              | `''`        |
| `dismissible` | `dismissible`  | Modal only: when false, Esc and scrim click do not close.          | `boolean`                             | `true`      |
| `headline`    | `headline`     | Headline text. Overridden by `slot="headline"` if provided.        | `string \| undefined`                 | `undefined` |
| `open`        | `open`         | Reflects open state.                                               | `boolean`                             | `false`     |
| `returnValue` | `return-value` | Mirrors the native dialog.returnValue after close (modal surface). | `string`                              | `''`        |
| `showClose`   | `show-close`   | Show the close icon button in the header.                          | `boolean`                             | `true`      |
| `variant`     | `variant`      |                                                                    | `"adaptive" \| "modal" \| "standard"` | `'modal'`   |


## Events

| Event                 | Description | Type                                    |
| --------------------- | ----------- | --------------------------------------- |
| `materialSheetCancel` |             | `CustomEvent<void>`                     |
| `materialSheetClose`  |             | `CustomEvent<{ returnValue: string; }>` |
| `materialSheetOpen`   |             | `CustomEvent<void>`                     |


## Methods

### `close(returnValue?: string) => Promise<void>`

Close the sheet, optionally setting the return value.

#### Parameters

| Name          | Type                  | Description |
| ------------- | --------------------- | ----------- |
| `returnValue` | `string \| undefined` |             |

#### Returns

Type: `Promise<void>`



### `show() => Promise<void>`

Open the sheet.

#### Returns

Type: `Promise<void>`




## Slots

| Slot         | Description      |
| ------------ | ---------------- |
|              | The default slot |
| `"actions"`  |                  |
| `"headline"` |                  |
| `"leading"`  |                  |


## Shadow Parts

| Part        | Description |
| ----------- | ----------- |
| `"actions"` |             |
| `"body"`    |             |
| `"header"`  |             |
| `"sheet"`   |             |


## Dependencies

### Depends on

- [material-icon-button](../material-icon-button)

### Graph
```mermaid
graph TD;
  material-side-sheet --> material-icon-button
  style material-side-sheet fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
