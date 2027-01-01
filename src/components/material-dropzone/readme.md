# material-dropzone



<!-- Auto Generated Below -->


## Properties

| Property            | Attribute      | Description                                                                                                                                     | Type                  | Default     |
| ------------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- | ----------- |
| `accept`            | `accept`       | Same syntax as the native attribute: "image/*,.pdf,application/zip".                                                                            | `string \| undefined` | `undefined` |
| `ariaLabel`         | `aria-label`   | What the files are for; read before the text of the area.                                                                                       | `string \| undefined` | `undefined` |
| `browseLabel`       | `browse-label` |                                                                                                                                                 | `string`              | `''`        |
| `disabled`          | `disabled`     |                                                                                                                                                 | `boolean`             | `false`     |
| `dropLabel`         | `drop-label`   | Localized copy (defaults resolve through gettext / Django jsi18n).                                                                              | `string`              | `''`        |
| `error`             | `error`        |                                                                                                                                                 | `boolean`             | `false`     |
| `errorText`         | `error-text`   |                                                                                                                                                 | `string \| undefined` | `undefined` |
| `helpText`          | `help-text`    |                                                                                                                                                 | `string \| undefined` | `undefined` |
| `maxFiles`          | `max-files`    | Total file count cap.                                                                                                                           | `number \| undefined` | `undefined` |
| `maxSize`           | `max-size`     | Per-file size cap, bytes.                                                                                                                       | `number \| undefined` | `undefined` |
| `multiple`          | `multiple`     |                                                                                                                                                 | `boolean`             | `true`      |
| `name` _(required)_ | `name`         |                                                                                                                                                 | `string`              | `undefined` |
| `removeLabel`       | `remove-label` |                                                                                                                                                 | `string`              | `''`        |
| `required`          | `required`     |                                                                                                                                                 | `boolean`             | `false`     |
| `upload`            | `upload`       | The page sends each file by itself, on `materialFileUpload`. The rows get Cancel and Retry, and the form posts only what has not been uploaded. | `boolean`             | `false`     |


## Events

| Event                | Description                                                                                                                 | Type                                                                 |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `fileChange`         |                                                                                                                             | `CustomEvent<{ files: File[]; added: File[]; removed: File[]; }>`    |
| `materialFileAdd`    |                                                                                                                             | `CustomEvent<{ file: File; }>`                                       |
| `materialFileReject` |                                                                                                                             | `CustomEvent<{ file: File; reason: DropRejectReason; }>`             |
| `materialFileUpload` | With `upload`: send this file. `signal` aborts when the user cancels or removes it; pass `attempt` back to `setProgress()`. | `CustomEvent<{ file: File; attempt: number; signal: AbortSignal; }>` |


## Methods

### `checkValidity() => Promise<boolean>`

Constraint validation, like a native input.

#### Returns

Type: `Promise<boolean>`



### `clear() => Promise<void>`



#### Returns

Type: `Promise<void>`



### `getFiles() => Promise<File[]>`



#### Returns

Type: `Promise<File[]>`



### `reportValidity() => Promise<boolean>`

Constraint validation that also shows what is wrong.

#### Returns

Type: `Promise<boolean>`



### `setProgress(file: File, progress: number | "done" | "error", message?: string, attempt?: number) => Promise<void>`

Drive the per-file progress UI: 0..100, 'done', or 'error' (+ message).
With `attempt`, a report from an earlier attempt is ignored.

#### Parameters

| Name       | Type                          | Description |
| ---------- | ----------------------------- | ----------- |
| `file`     | `File`                        |             |
| `progress` | `number \| "error" \| "done"` |             |
| `message`  | `string \| undefined`         |             |
| `attempt`  | `number \| undefined`         |             |

#### Returns

Type: `Promise<void>`




## Slots

| Slot          | Description |
| ------------- | ----------- |
| `"help-link"` |             |


## Dependencies

### Depends on

- [material-linear-progress](../material-linear-progress)
- [material-icon-button](../material-icon-button)

### Graph
```mermaid
graph TD;
  material-dropzone --> material-linear-progress
  material-dropzone --> material-icon-button
  style material-dropzone fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
