# material-date-range-field



<!-- Auto Generated Below -->


## Properties

| Property      | Attribute      | Description                                                                                                                                                                                             | Type                                       | Default      |
| ------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | ------------ |
| `ariaLabel`   | `aria-label`   |                                                                                                                                                                                                         | `null \| string`                           | `null`       |
| `blocked`     | `blocked`      | Dates that can't be chosen: an object, or its JSON in the attribute, such as `{"weekdays": [0, 6], "dates": {"2027-01-01": "New Year"}}`. The range can go over them, it only can't start or end there. | `BlockedDates \| string \| undefined`      | `undefined`  |
| `cancelLabel` | `cancel-label` |                                                                                                                                                                                                         | `string`                                   | `''`         |
| `clearLabel`  | `clear-label`  |                                                                                                                                                                                                         | `string`                                   | `''`         |
| `clearable`   | `clearable`    |                                                                                                                                                                                                         | `boolean`                                  | `false`      |
| `disabled`    | `disabled`     |                                                                                                                                                                                                         | `boolean`                                  | `false`      |
| `endName`     | `end-name`     | Form name for the end date's hidden input (e.g. `date_to`).                                                                                                                                             | `string \| undefined`                      | `undefined`  |
| `endValue`    | `end-value`    | Range end, ISO `YYYY-MM-DD`.                                                                                                                                                                            | `string`                                   | `''`         |
| `error`       | `error`        |                                                                                                                                                                                                         | `boolean`                                  | `false`      |
| `errorText`   | `error-text`   |                                                                                                                                                                                                         | `string \| undefined`                      | `undefined`  |
| `format`      | `format`       | strftime-style display format, like material-date-field.                                                                                                                                                | `string`                                   | `''`         |
| `headline`    | `headline`     |                                                                                                                                                                                                         | `string`                                   | `''`         |
| `helpText`    | `help-text`    |                                                                                                                                                                                                         | `string \| undefined`                      | `undefined`  |
| `label`       | `label`        |                                                                                                                                                                                                         | `string \| undefined`                      | `undefined`  |
| `max`         | `max`          |                                                                                                                                                                                                         | `string`                                   | `''`         |
| `min`         | `min`          |                                                                                                                                                                                                         | `string`                                   | `''`         |
| `okLabel`     | `ok-label`     |                                                                                                                                                                                                         | `string`                                   | `''`         |
| `openLabel`   | `open-label`   |                                                                                                                                                                                                         | `string`                                   | `''`         |
| `placeholder` | `placeholder`  |                                                                                                                                                                                                         | `string \| undefined`                      | `undefined`  |
| `presets`     | `presets`      | Periods to choose with one click, such as the last quarter: a list of `{label, start, end}`, or its JSON in the attribute.                                                                              | `DateRangePreset[] \| string \| undefined` | `undefined`  |
| `readOnly`    | `readonly`     |                                                                                                                                                                                                         | `boolean`                                  | `false`      |
| `required`    | `required`     |                                                                                                                                                                                                         | `boolean`                                  | `false`      |
| `startName`   | `start-name`   | Form name for the start date's hidden input (e.g. `date_from`).                                                                                                                                         | `string \| undefined`                      | `undefined`  |
| `startValue`  | `start-value`  | Range start, ISO `YYYY-MM-DD`.                                                                                                                                                                          | `string`                                   | `''`         |
| `variant`     | `variant`      |                                                                                                                                                                                                         | `"filled" \| "outlined"`                   | `'outlined'` |


## Events

| Event         | Description | Type                                           |
| ------------- | ----------- | ---------------------------------------------- |
| `valueChange` |             | `CustomEvent<{ start: string; end: string; }>` |


## Slots

| Slot          | Description |
| ------------- | ----------- |
| `"help-link"` |             |


## Dependencies

### Depends on

- [material-textfield](../material-textfield)
- [material-icon-button](../material-icon-button)
- [material-dialog](../material-dialog)
- [material-button](../material-button)
- [material-calendar](../material-calendar)

### Graph
```mermaid
graph TD;
  material-date-range-field --> material-textfield
  material-date-range-field --> material-icon-button
  material-date-range-field --> material-dialog
  material-date-range-field --> material-button
  material-date-range-field --> material-calendar
  material-textfield --> material-icon-button
  material-dialog --> material-icon-button
  material-calendar --> material-icon-button
  style material-date-range-field fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
