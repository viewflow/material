# Accessibility and security rules

The components follow [WCAG 2.2](https://www.w3.org/TR/WCAG22/), levels A and AA. Most laws refer to
WCAG: EN 301 549 in the European Union, Section 508 and the ADA in the United States, GOST R 52872 in
Russia. A law looks at the finished page, so this document says what the components do by themselves
and what the page has to do.

## What the components do

- **Names.** A field is called by its `label`, its `aria-label` or a `<label for>` on the page. Buttons
  inside a component, for example "Clear" or "Open calendar", have names that you can
  [translate](i18n.md). An `aria-label` moves from the element to the control inside, so that a screen
  reader reads it once. In a selector write `[data-aria-label]`.
- **Keyboard.** Tab goes from one component to the next, arrows move inside one, Enter and Space press.
  Escape closes what has opened, and the focus goes back to where it was. The focus has a visible ring.
  Nothing needs dragging: the columns of a table, for example, also have a menu.
- **Messages.** A screen reader hears errors, snackbars, the number of suggestions and the result of a
  drop, though the focus is elsewhere. An error says which values are allowed and gives an example. A
  snackbar waits while the pointer or the focus is on it.
- **Size.** Texts and spaces are in `rem` and follow the font size of the browser. The components fit
  into a window 320 pixels wide, and a long text takes another line. The smallest target is 24 by 24
  pixels, most take 48.
- **Colors.** With the palettes in `theme.css`, text has a contrast of at least 4.5:1, and a mark such
  as a tick or the focus ring 3:1. The thin edges of fields and outlined buttons are as light as in
  Google's specification; the label inside shows where the control is. If the user asks the system for
  more contrast, `light` and `dark` take the colors of `light-high-contrast` and `dark-high-contrast`,
  and these edges get dark too. In the high contrast mode of Windows, the components take the user's
  colors. What is chosen or switched on differs in more than its color: it has a tick, a filled icon
  or another shape.
- **Motion.** With `prefers-reduced-motion`, nothing slides or bounces.
- **Direction.** Layout and arrow keys follow `dir="rtl"`.
- **Paper.** A page is printed in the light colors, also when its theme is dark. What the user has
  chosen can be seen on paper too, though browsers leave most backgrounds out.

You don't have to switch anything on.

## What the page does

- Set `<html lang>` and a `<title>`, and use headings and landmarks such as `<main>`.
- Give each field a `label`. An icon button needs an `aria-label`, or a `material-tooltip` around it.
- If the server refuses a form, call `focus()` on the first wrong field.
- Give a `material-tab` the id of the element that it shows as its `panel`.
- Give a table a `<caption>` or an `aria-label`. While a `material-data-table` scrolls, it is a stop for
  the Tab key and has this name too.
- Give pictures an `alt`. `material-avatar` takes the `name`, `material-carousel` an `aria-label`.
- Keep the texts short that have one line only: the label of a field, of a `material-split-button` and
  of an extended `material-fab`. The supporting text of a `material-list-item` ends after two lines, so
  let the item open the rest.
- If you mark a `material-list-item` as `selected`, put a checkbox, a radio button or an icon next to
  the text. The color alone doesn't tell enough.
- Put only so many buttons into a `material-toolbar` as fit into a narrow window, the rest into a
  `material-menu`.
- If you load your own palette, check its contrast.
- If your rules ask for dark edges for everybody, set the class `light-medium-contrast` on `<html>`
  instead of `light`.
- For a snackbar that the user must not miss, set `duration="0"` and `closable`.

## Strict Content Security Policy

The components work under a policy without `unsafe-inline` and `unsafe-eval`, and with trusted types:

```
default-src 'self'; require-trusted-types-for 'script'
```

They don't create inline scripts, inline styles or HTML from strings. `material-rich-text` removes
scripts from the text that you give it. Clean the text on the server as well: a browser can send
anything.

There is one exception. If you render components on the server with `advanced-material-web/hydrate`,
their styles are `<style>` elements in the page, and `style-src` needs a nonce for them.

## No other servers

The components ask only for the addresses that you give them, for example in `src` of
`material-autocomplete`. The icon font comes with the package: link `fonts/icons.css` and the browser
doesn't contact Google.

## Report a barrier

Open an [issue](https://github.com/viewflow/material/issues) or write to
support@viewflow.zohodesk.com. Name the component, the browser and the assistive technology. For
vulnerabilities, see [SECURITY.md](../SECURITY.md).
