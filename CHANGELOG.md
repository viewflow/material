# Changelog

What to know when you update from 26.30 or later. For older versions, see the
[commits](https://github.com/viewflow/material/commits/main). Versions are the
year and the week of a release.

## 27.1.0 — 2027-01-01

- `material-code-field` takes a one-time code in cells, with one paste or from
  a message on a phone.
- `custom-values` on a multiple `material-autocomplete` makes it a field for
  tags: new values with Enter, a comma or from a pasted list.
- `max-items` on a multiple select or autocomplete limits the selection, and
  `max-chips` shows some of the chips with a "+N" button for the rest.
- `clearable` on the text, number, date, time and datetime field shows a button
  that empties the field.
- `material-chart` draws a table as bars or lines with Chart.js. It is an
  optional file, `cdn/material-chart.min.js`; the main bundle does not grow.
- `material-timeline` shows the history of a process: who did what and when,
  returns, skipped steps, who has to answer, and what is planned.
- `upload` on `material-dropzone` is for pages that send each file by itself:
  `materialFileUpload` starts an attempt, and the user can cancel or retry one
  file. The form posts only what has not been uploaded.
- `blocked` on the calendar and the date fields takes out weekdays and single
  dates, with the reason for the user.
- `presets` on `material-date-range-field` offers periods for one click.
- `layout` on `material-data-table` restores the order, the widths and the
  hidden columns that a user has chosen. A button with `data-table-columns`
  opens the list of columns, `materialLayoutChange` gives the layout to store.
- `data-filter` on a header of `material-data-table` opens a part of your GET
  form as a filter of that column, with Clear and Apply.
- `material-time-field` and `material-datetime-field` no longer drop typed
  seconds: they say that they take none. With seconds in `precision`, such as
  `00:00:01`, they show, take and post them.
- `strict-step` on `material-number-field` accepts only values that fit the
  step. Without it `step` is still for the arrows.
- `material-masked-field` no longer swaps characters that are typed very fast.
- `material-number-field` keeps every digit of a large decimal. It used to post
  `9007199254740994` for a typed `9007199254740993.01`.
- `material-textfield` checks `pattern`, `min`, `max`, `step` and `multiple`
  as a native input does. It used to ignore them.
- `material-proposal` shows what an assistant wants to do and lets the user
  approve or decline it. Your application carries it out and sets `status`.
- `material-chat`, `material-message`, and `material-prompt` make up a panel for
  an assistant. Pass the parts of an answer to `update()`. Answers can have
  numbered sources, and the user can stop them or try again. Your application
  talks to the model. See the side sheet demo.
- `material-search` drops the results of the previous query as soon as the text
  changes. When `src` fails, it says so instead of "No results"
  (`load-error-label`), and ArrowDown or a click on the bar tries again.
- The focus ring of an item in the navigation rail and bar follows the pill, and
  the labels of `material-switch` have the letter spacing of the typescale.
- In a `material-list` without selection, the link of a `material-list-item`
  with `href` takes the focus, not the item around it, so screen readers
  announce a link. `aria-current` of an `active` item is on the link too.
- `material-stepper` goes to the first step with an invalid control when the
  form is sent, shows all errors of a step at once, and removes the error of a
  step when it is fixed. In `linear` mode a click on a header ahead validates
  the steps before it.
- `checkValidity()` and `reportValidity()` in `material-transfer`,
  `material-json-field`, `material-switch`, `material-rich-text`,
  `material-file-field`, and `material-dropzone`.
- Selecting text and releasing the pointer on the backdrop no longer closes a
  dialog, a sheet, or the command palette.
- The close button of a side sheet and of a full-screen dialog emits
  `materialSheetCancel` or `materialDialogCancel`, so you can stop it.
- A standard `material-bottom-sheet` respects `dismissible`, and an open
  adaptive `material-side-sheet` no longer emits `materialSheetOpen` when the
  window changes its size.
- `material-tree` says when children could not be loaded, and opening the item
  again retries. A disabled item stays as it is when its parent is checked, and
  the parent is then partly checked. Closing a branch keeps the focus, and
  typing finds an item.
- In `material-transfer`, Shift+click selects a range, Enter moves all selected
  rows, Home and End work, and the search can be cleared with a button or
  Escape. Selected rows that the search hides are not moved, and moved rows are
  no longer selected on the other side.
- In `material-data-table`, Escape takes back what is being typed in a
  `.cell-edit` and Enter keeps it without sending the form. Cells that can be
  edited have a line under them. Shift+click on a row checkbox toggles all rows
  in between. In a `virtual` table the row with the focus stays while you scroll.

- `material-autocomplete` says when its `src` could not be loaded instead of “No
  results”, and ArrowDown tries again. Deleting the text clears a single value.
  Labels come from the `options` property too, the search looks at the
  supporting text, and a missing required value shows its message in the field.

- Number, masked, date, time and datetime fields no longer let a form go with a
  text that has an error, and Enter sends the value you have just typed. The
  error goes as soon as the text is right. A form reset brings back the first
  value. An `error` from the server does not stop the form.

- `material-date-range-field` opens with Enter, Space and ↓, and can be
  `required`.

- `material-json-field` undoes edits with Ctrl+Z, and an object or array gets
  its children back when you return to its type. Escape drops the text that is
  being typed, a rejected key or number says why, and a form takes the value
  that still has the focus. Choosing `false` no longer turns a boolean into text.

- `material-masked-field` keeps the caret where you edit, and a phone number
  that starts with the digit of the country code, as `+7 (701)`, can be typed
  and pasted. A complete value has the literals at the end of the mask.

- Date fields no longer read `31/12/26` as 2031 where the year comes first, and
  accept `31.12.2026` in every locale. Month names with a dot work, and formats
  can have `%y` and `%B`. OK keeps the picker open and says what is wrong if the
  date or the time is outside the range.

- `material-number-field` reads pasted numbers by their marks: `12,50` and
  `12.50` are 12.5 in every locale. It accepts all minus signs, `(5.00)` for a
  negative number, currency signs and its own `prefix-text` and `suffix`. Extra
  decimal places are now an error instead of being rounded.

- `material-split-button` fills the width you give it. The button with the label
  grows, the arrow keeps its size.

- `material-list-item` has an `action` slot for a button beside the row. The
  button is in the same list item, but not in the link of an item with `href`.

- A button in the footer of `material-data-table` no longer makes the table
  scroll by 4px and hold up the scrolling of the page.

- `material-checkbox` and `material-radio` stay in line and keep their 48px
  target when a long label wraps.

- Autocomplete results stay next to the field as the list shrinks or chips
  wrap. In a multi-select, press ↓ then Space to toggle a match. Space
  also accepts a single result when it cannot start another word.

- `material-textfield` hides Safari's Contacts button and preserves the
  field's `autocomplete` setting.

- Add a `<template data-row-detail>` to a table cell to show related
  information below its row. The same button reveals collapsed columns.

- Table columns accept `data-hide-below` in rem as well as pixels. Changing
  the threshold updates the table in place. Use the row chevron to see
  hidden values and follow their sort links.

- `material-diagram` opens a drawing in a full-screen dialog. Zoom with
  the toolbar, pinch or + and −. Use the arrow keys to pan and 0 to fit.

- Set `time-zone` on date and time pickers to enable Today and Now in that
  zone. Use `local` for the browser clock. Typed datetimes keep the hour
  entered even when the browser skips that hour for daylight saving time.
- Fields can display a link beside their help text through the `help-link` slot.
- `material-rich-text` accepts a space-separated `toolbar` to choose and order
  actions, including paragraphs, headings and block quotes. The link form can
  open a link in a new tab.
- `material-breadcrumbs` keeps separators outside the clickable and underlined
  part of each link.
- `material-transfer` stacks the lists in narrow forms, shows field labels,
  hints and validation errors, and emits native `input` and `change` events.
  Renaming a field in a formset now updates its submitted name.
- `material-autocomplete` loads more matches as you scroll or move down with
  the keyboard when the server returns `pagination.more`. Clearing a search
  restores the start of the list.
- `material-autocomplete` now sends native `input` and `change` events when
  users select or clear a value or remove a chip.
- `material-textarea` with `auto-resize` now grows and shrinks as text wraps
  when its container changes width.
- `material-slider` submits decimal steps without extra digits. With `step="any"`
  each arrow key moves 1% of the range. Editing a value clears its previous
  validation error so the form can be submitted again.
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
- Fixed: a `material-radio-group` that a script had put into the page with
  `innerHTML` didn't show its `value`.
- Fixed: with `jquery.init.js` of Django's admin on the page, which many form
  widgets bring along, the components lost their translations and date formats.
- Fixed: with server rendering, `material-pagination` and `material-breadcrumbs`
  kept their English names on a page in another language.
- Paper gets the light palette, also from a page with the class `dark`, and shows
  what is chosen in a radio button, a switch, a slider or a calendar.

### Accessibility and security

The components follow WCAG 2.2 AA, which the laws of many countries refer to, and
work under a strict Content Security Policy.
[docs/accessibility.md](docs/accessibility.md) says what they do by themselves and
what is left for the page.

| Before | Now |
| --- | --- |
| The icon font from Google's servers | It is in the package: link `fonts/icons.css`, or import `advanced-material-web/icons.css`. The link to Google works too. |
| `undo-label` of `material-file-field` | Removed. The button has one name and is pressed or not. |
| `open-label` of `material-select` | Removed. The select is one control now, not a text field with a button in it. |
| `material-icon-button[aria-label="Edit"]` in a selector | `material-icon-button[data-aria-label="Edit"]`. Components move `aria-label`, `aria-expanded` and `aria-haspopup` to the control inside, as Google's do. A screen reader got the name twice. `getAttribute()` and `setAttribute()` work as before. |

- **A strict Content Security Policy works**, without `unsafe-inline` for styles and
  with trusted types. Nine components, among them the date and number fields, had
  lost their styles.
- **More contrast on request.** If the user asks the system for it
  (`prefers-contrast: more`), `light` and `dark` take the high-contrast colors.
- **Names.** A control without a `label` takes its `aria-label` or the text of a
  `<label for>` on the page. A button without a name is called what its
  `material-tooltip` says, and a dialog or a sheet without a headline like the
  button that opened it. All names inside the components can be translated; see
  the new ones in [docs/i18n.md](docs/i18n.md).
- **Messages.** Date, time and number fields say which values are allowed and give
  an example. `material-dropzone` says why it doesn't take a file. A snackbar stays
  while the pointer or the focus is on it, and Escape closes it.
- **VoiceOver in Safari.** It reads the help text and the error text of a field, and
  no longer calls a required field wrong before the user has filled it in. A step
  of `material-stepper` says that it is completed or has an error, a number field
  says its new value after a press on "+", and a list of suggestions says how many
  there are.
- **Columns without dragging.** With `resizable` or `reorderable`, the edge of a
  header cell of `material-data-table` is a button. It opens a menu that makes the
  column wider or narrower and moves it.
- The rows and columns that a `material-data-table` has pinned don't cover what has
  the focus. The table is a stop for the Tab key only while it scrolls, and has the
  name of its caption then.
- `panel` of `material-tab` works: the element with this id is a tab panel for a
  screen reader, called like the tab.
- **More than a color.** A chosen option of `material-select`, a chosen row of
  `material-transfer` and a `selected` item of a `material-menu` have a tick; the
  one of `material-autocomplete` is in front of the text now. The icon of a toggle
  button is filled while the button is on, as Google asks for, so `favorite` needs
  no `selected-icon`. The `active` item of a `material-list` is the current one for
  a screen reader too.
- **The suggestion that Enter takes** has the focus ring when you go to it with the
  arrow keys: in `material-autocomplete`, `material-search` and
  `material-command-palette`. In high contrast mode, nothing showed it before in
  the last two. The pointer doesn't move it any more.
- **Focus.** It goes into a calendar that a key has opened, and back after a window
  or a side sheet has closed or a chip or a file has been removed. The items of a
  `material-carousel` come into view with the focus. `focus()` of a field or a
  button works, so a page can lead the user to a wrong field. Tab goes from an open
  `material-search` straight to the next control.
- A badge is read after the name of its button: "Inbox 8". A dot says "New
  notification", an `aria-label` on `material-badge` says it better.
- `material-app-bar` and `material-search-app-bar` are the banner of the page only
  if they aren't inside a `<main>` or another part of it.
- `material-textfield`, `material-textarea` and the fields made of them pass
  `autocomplete`, `inputmode`, `maxlength` and other attributes on to the native
  control.
- **Long texts take another line** instead of ending in "…": in lists, menus, trees,
  chips and tabs, in the options of `material-select` and `material-autocomplete`, in
  an expanded `material-navigation-rail` and in the title of a side sheet. In a
  window of 320 pixels, the labels of `material-tabs` ran into each other.
- In a narrow window, the buttons of a `material-button-group` get narrower, and
  `material-pagination` takes a second line.
- High contrast mode of Windows: menus, dialogs, sheets, cards and toolbars have an
  edge.
- `material-rich-text` removes scripts from its `value`. Clean the text on the
  server as well, because a browser can send anything.
- Fixed: the arrow keys did nothing in the menu of a `material-split-button`.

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
