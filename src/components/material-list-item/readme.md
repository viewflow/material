# material-list-item



<!-- Auto Generated Below -->


## Properties

| Property         | Attribute         | Description                                                                                                                                                                                                                                                                                                       | Type                          | Default     |
| ---------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- | ----------- |
| `active`         | `active`          | Master-detail "currently open / focused" highlight, distinct from `selected`. In `selection-trigger="control"` mode the parent list manages this automatically: the most recently activated item is `active`, others are not. Visually subtler than `selected` so checked rows still stand out from the open one. | `boolean`                     | `false`     |
| `disabled`       | `disabled`        |                                                                                                                                                                                                                                                                                                                   | `boolean`                     | `false`     |
| `divider`        | `divider`         |                                                                                                                                                                                                                                                                                                                   | `"bottom" \| "none" \| "top"` | `'none'`    |
| `href`           | `href`            |                                                                                                                                                                                                                                                                                                                   | `string \| undefined`         | `undefined` |
| `label`          | `label`           |                                                                                                                                                                                                                                                                                                                   | `string \| undefined`         | `undefined` |
| `leadingIcon`    | `leading-icon`    |                                                                                                                                                                                                                                                                                                                   | `string \| undefined`         | `undefined` |
| `overline`       | `overline`        |                                                                                                                                                                                                                                                                                                                   | `string \| undefined`         | `undefined` |
| `selected`       | `selected`        |                                                                                                                                                                                                                                                                                                                   | `boolean`                     | `false`     |
| `supportingText` | `supporting-text` |                                                                                                                                                                                                                                                                                                                   | `string \| undefined`         | `undefined` |
| `tabbable`       | `tabbable`        | Internal — set by the parent list for roving tabindex.                                                                                                                                                                                                                                                            | `boolean`                     | `false`     |
| `trailingIcon`   | `trailing-icon`   |                                                                                                                                                                                                                                                                                                                   | `string \| undefined`         | `undefined` |
| `trailingText`   | `trailing-text`   |                                                                                                                                                                                                                                                                                                                   | `string \| undefined`         | `undefined` |
| `value`          | `value`           |                                                                                                                                                                                                                                                                                                                   | `string \| undefined`         | `undefined` |


## Events

| Event                      | Description                                              | Type                                                                            |
| -------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `materialListItemActivate` | Internal: tells the parent list this item was activated. | `CustomEvent<{ value?: string \| undefined; checked?: boolean \| undefined; }>` |


## Slots

| Slot         | Description                                                                      |
| ------------ | -------------------------------------------------------------------------------- |
|              | The label, instead of the `label` property.                                      |
| `"action"`   | A button beside the row, outside its link. Not for a list with `selection`.      |
| `"leading"`  | An icon, an avatar or a checkbox before the text.                                |
| `"trailing"` | Text, an icon or a control after the text. With `href` it is a part of the link. |


----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
