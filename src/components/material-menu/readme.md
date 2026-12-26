# material-menu



<!-- Auto Generated Below -->


## Properties

| Property    | Attribute    | Description                                                                                                                                                                                                 | Type                                                                                            | Default          |
| ----------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ---------------- |
| `anchor`    | `anchor`     | CSS selector or element id (without #) of the anchor. If omitted, the popover invoker (set by the browser when opened via popovertarget) is used.                                                           | `string \| undefined`                                                                           | `undefined`      |
| `maxHeight` | `max-height` | Hard cap on menu height in px; viewport room is the other ceiling.                                                                                                                                          | `number \| undefined`                                                                           | `undefined`      |
| `menuRole`  | `menu-role`  | ARIA role for the popup container. `menu` for a real command menu (the default); `listbox` when hosting selectable options (e.g. material-select), where `option` children are only valid inside a listbox. | `"listbox" \| "menu"`                                                                           | `'menu'`         |
| `offset`    | `offset`     |                                                                                                                                                                                                             | `number`                                                                                        | `4`              |
| `open`      | `open`       | Reflects open state. Toggling this prop drives the popover.                                                                                                                                                 | `boolean`                                                                                       | `false`          |
| `placement` | `placement`  |                                                                                                                                                                                                             | `"bottom-center" \| "bottom-end" \| "bottom-start" \| "top-center" \| "top-end" \| "top-start"` | `'bottom-start'` |


## Events

| Event               | Description | Type                |
| ------------------- | ----------- | ------------------- |
| `materialMenuClose` |             | `CustomEvent<void>` |
| `materialMenuOpen`  |             | `CustomEvent<void>` |


## Methods

### `hide() => Promise<void>`



#### Returns

Type: `Promise<void>`



### `show(anchorEl?: AnchorLike) => Promise<void>`

Open the menu. Resolves the anchor from `el` arg, the `anchor` prop, or the
popover invoker. The argument only has to report a rect, so a pointer
position works as well as an element:

    row.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      menu.show({ getBoundingClientRect: () =>
        new DOMRect(e.clientX, e.clientY, 0, 0) });
    });

#### Parameters

| Name       | Type                      | Description |
| ---------- | ------------------------- | ----------- |
| `anchorEl` | `AnchorLike \| undefined` |             |

#### Returns

Type: `Promise<void>`




## Slots

| Slot | Description      |
| ---- | ---------------- |
|      | The default slot |


## Dependencies

### Used by

 - [material-data-table](../material-data-table)
 - [material-select](../material-select)
 - [material-split-button](../material-split-button)

### Graph
```mermaid
graph TD;
  material-data-table --> material-menu
  material-select --> material-menu
  material-split-button --> material-menu
  style material-menu fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
