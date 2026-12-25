# material-search-app-bar



<!-- Auto Generated Below -->


## Properties

| Property       | Attribute       | Description                                                     | Type                  | Default     |
| -------------- | --------------- | --------------------------------------------------------------- | --------------------- | ----------- |
| `ariaLabel`    | `aria-label`    |                                                                 | `string \| undefined` | `undefined` |
| `disabled`     | `disabled`      |                                                                 | `boolean`             | `false`     |
| `name`         | `name`          |                                                                 | `string \| undefined` | `undefined` |
| `placeholder`  | `placeholder`   |                                                                 | `string`              | `'Search'`  |
| `scrollTarget` | `scroll-target` |                                                                 | `string \| undefined` | `undefined` |
| `scrolled`     | `scrolled`      |                                                                 | `boolean`             | `false`     |
| `searchIcon`   | `search-icon`   | Show a search icon at the leading edge of the search container. | `boolean`             | `true`      |
| `value`        | `value`         |                                                                 | `string`              | `''`        |


## Events

| Event                  | Description | Type                              |
| ---------------------- | ----------- | --------------------------------- |
| `materialSearchInput`  |             | `CustomEvent<{ value: string; }>` |
| `materialSearchSubmit` |             | `CustomEvent<{ value: string; }>` |


## Slots

| Slot                | Description |
| ------------------- | ----------- |
| `"inside-trailing"` |             |
| `"leading"`         |             |
| `"search"`          |             |
| `"trailing"`        |             |


## Shadow Parts

| Part       | Description |
| ---------- | ----------- |
| `"bar"`    |             |
| `"search"` |             |


----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
