# material-option



<!-- Auto Generated Below -->


## Properties

| Property         | Attribute         | Description | Type                  | Default     |
| ---------------- | ----------------- | ----------- | --------------------- | ----------- |
| `disabled`       | `disabled`        |             | `boolean`             | `false`     |
| `label`          | `label`           |             | `string \| undefined` | `undefined` |
| `leadingIcon`    | `leading-icon`    |             | `string \| undefined` | `undefined` |
| `multi`          | `multi`           |             | `boolean`             | `false`     |
| `selected`       | `selected`        |             | `boolean`             | `false`     |
| `supportingText` | `supporting-text` |             | `string \| undefined` | `undefined` |
| `trailingIcon`   | `trailing-icon`   |             | `string \| undefined` | `undefined` |
| `value`          | `value`           |             | `string`              | `''`        |


## Events

| Event                              | Description | Type                                                 |
| ---------------------------------- | ----------- | ---------------------------------------------------- |
| `materialOptionRequestDeselection` |             | `CustomEvent<{ value: string; }>`                    |
| `materialOptionRequestSelection`   |             | `CustomEvent<{ value: string; }>`                    |
| `materialOptionSelect`             |             | `CustomEvent<{ value: string; }>`                    |
| `materialOptionToggle`             |             | `CustomEvent<{ value: string; selected: boolean; }>` |


## Slots

| Slot                | Description      |
| ------------------- | ---------------- |
|                     | The default slot |
| `"leading"`         |                  |
| `"supporting-text"` |                  |
| `"trailing"`        |                  |


----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
