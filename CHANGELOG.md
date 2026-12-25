# Changelog

What to know when you update from 26.30 or later. For older versions, see the
[commits](https://github.com/viewflow/material/commits/main). Versions are the
year and the week of a release.

## Unreleased

- **`material-data-table` has a new look.** Its rows are separate containers, like
  the items of a segmented `material-list`, on a rounded pane that belongs to the
  table. The outline and the lines between the rows are gone. A row answers to
  the pointer with its corners, and the first column is the label of the row: 16px,
  its link in the color of the text. Rows are 56dp high instead of 52dp, dense
  ones 40dp as before. If your table was in a card, remove the card.
- `material-data-table`: a numeric header ends where the numbers end, its arrow
  stands before the label. A `virtual` table fills its container after the window
  got wider, and pinned columns stay side by side when their widths change after
  the page has loaded.
- New parts, for pages whose background isn't `surface`: `bar` of
  `material-app-bar` and `material-search-app-bar`, `search` of
  `material-search-app-bar`, `toggle` and `sheet` of `material-navigation-rail`.
- Fixed: text buttons on a vibrant `material-toolbar` had the color for a neutral
  background.
- Fixed: the focus ring of `material-checkbox` and `material-radio` stood 4px
  farther out than Google's.
- Fixed: a collapsed `material-navigation-rail` cut a label off when one of its
  words was wider than the rail. Now the word goes on in the next line.
- In an expanded `material-navigation-rail`, the mark of the active item can fill
  the rail: set `--material-rail-indicator-width: 100%`. By default it is as wide
  as the icon and the label.
- Fixed: with `modality="auto"`, an expanded rail opened over the page when the
  window got narrow, for example when a phone was turned. Now it closes, and it
  expands again in a wide window.
- Fixed: when a rail with section headers opened or closed, the items jumped, and
  a header of two words took two lines at first. Now the items move with the
  rail. A header that comes first stands in the 40dp above the items.
- Fixed: menus, also those of `material-select` and `material-split-button`, could
  show for a moment when a page loaded or when a script put them into it.
- Fixed: with the CDN file and the framework wrappers, the active tab and the
  items and the title of an expanded rail changed to their look only after the
  page had loaded. Now they start with it.
- Fixed: the label of an extended `material-fab` was visible in a hidden part of
  the page (`visibility: hidden`).

## 26.52.0 — 2026-12-24

The library has one look now: M3 Expressive, which Google recommends for new
work. Shapes, sizes, colors and motion follow the current token tables on
[m3.material.io](https://m3.material.io). The former look is gone, so your pages
will look different after the update. To keep them as they are, stay on 26.30:
`npm install advanced-material-web@~26.30.1`.

### Change in your code

| Before | Now |
| --- | --- |
| `variant` of `material-list` | Removed. `segmented` gives every item a container of its own. |
| `shape-morph` of `material-button` | Removed. Every button changes its shape when pressed. |
| `wide-trailing` of `material-textfield` and `material-textarea` | Removed. The field makes room for what is in its `trailing` slot. |
| `headline` of `material-time-field` and `material-time-picker` | Removed. The picker shows no title. |
| `part="stop"` of `material-slider` | Removed. |
| `prefix` of `material-number-field` | `prefix-text` (`prefixText`) |
| `ariaLabel` property of `material-breadcrumbs` and `material-pagination` | `navigationLabel`. An `aria-label` attribute in HTML still works. |

- **React needs one more package.** Run
  `npm install @stencil/react-output-target`. It came with the library before,
  also into projects without React.
- **Update the stylesheets together with the components.** `theme.css` and
  `tokens.css` have new motion variables. With an older stylesheet, many
  transitions don't run.
- **Load the icon font with its fill axis**, `FILL` 0..1, because the icon of an
  active item is filled now. The link is in the
  [quick start](README.md#quick-start).
- **A FAB with a label follows `size`**, and the default, `medium`, is 80px
  high. For the former 56px, set `size="small"`.

### Other changes

- A theme class also sets `color-scheme`. With a dark theme, the browser's own
  scrollbars, select lists and date icons are dark too.
- A dialog keeps 24px from the sides of a phone's screen.
- With Vue, the server writes the tags with their attributes and content, and
  the components draw themselves in the browser. The former HTML showed some
  texts twice.
- `material-time-picker` has `ok-label` and `cancel-label`.

### Fixed

- Server rendering, through `advanced-material-web/hydrate` and in React. Text
  fields came out empty, buttons in the actions of a card or a dialog were
  missing, and many components reported errors.
- Values of fields in React, Vue and Svelte reach the form. The wrappers passed
  `name` in a way that browsers don't look at.
- Properties that a framework sets right after it creates an element count from
  the first render.
- An input chip can be removed in the framework wrappers and with the CDN file.
- `material-select` keeps the options marked `selected` with the CDN file, and
  `material-autocomplete` returns to them when the form is reset.
- Disabled controls have Google's neutral colors. Text buttons and selected
  chips looked enabled before.
- Dialogs, sheets, navigation, the carousel, rich text and ripples keep working
  after they move within the document.
- In high contrast mode, you can see the selected day, the current page, the
  active tab and badges.
- A page reset such as Tailwind's no longer strips tabs, skeletons, menus and
  the snackbar host.
