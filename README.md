# ![Advanced Material Web](https://raw.githubusercontent.com/viewflow/material/main/assets/advanced-material-web.svg)

[![npm](https://img.shields.io/npm/v/advanced-material-web?style=flat-square&color=d6e3ff&labelColor=0b1f3f)](https://www.npmjs.com/package/advanced-material-web)
[![Material 3 Expressive](https://img.shields.io/badge/Material_3-Expressive-d6e3ff?style=flat-square&labelColor=0b1f3f)](https://m3.material.io/)
[![80 components](https://img.shields.io/badge/components-80-d6e3ff?style=flat-square&labelColor=0b1f3f)](https://material.viewflow.io/docs/)
[![AGPLv3 with exception](https://img.shields.io/badge/AGPLv3-with_exception-ffd58a?style=flat-square&labelColor=0b1f3f)](https://github.com/viewflow/material/blob/main/LICENSE_EXCEPTION)

**Material 3 web components for business apps.** Data tables, date ranges,
autocomplete, file uploads, charts and approval histories come in the same
package as the buttons. There is no paid tier to unlock them.

They work in the HTML your server already renders: one script tag, and your
forms post as before. No React or build step needed.

[![A purchasing screen with charts, filters and a data table](https://raw.githubusercontent.com/viewflow/material/main/assets/erp.png)](https://material.viewflow.io/docs/showcases/erp/index.html)

**[Try this screen](https://material.viewflow.io/docs/showcases/erp/index.html)** ·
[All components](https://material.viewflow.io/docs/) ·
[Changelog](CHANGELOG.md)

## Quick start

Save this as an HTML file and open it:

```html
<!DOCTYPE html>
<html lang="en" class="light">
<head>
  <link rel="stylesheet" href="https://unpkg.com/advanced-material-web@26.52/css/theme.css">
  <link rel="stylesheet" href="https://unpkg.com/advanced-material-web@26.52/css/material.css">
  <link rel="stylesheet" href="https://unpkg.com/advanced-material-web@26.52/fonts/icons.css">
  <script type="module" src="https://unpkg.com/advanced-material-web@26.52"></script>
</head>
<body style="margin: 2rem; font-family: system-ui">
  <form method="get" class="md-grid">
    <material-autocomplete name="vendor" label="Vendor" required style="--md-span: 6">
      <material-option value="1">Acme Corp</material-option>
      <material-option value="2">Globex Ltd</material-option>
    </material-autocomplete>
    <material-date-range-field start-name="from" end-name="to" label="Delivery" style="--md-span: 6"></material-date-range-field>
    <material-button type="submit" label="Save" icon="check" style="--md-span: 3"></material-button>
  </form>
</body>
</html>
```

The form sends `vendor=1&from=…&to=…`, like any HTML form. Your Django, Rails,
Laravel or htmx code does not change.

## Why this one

- **The hard parts are in.** A [data table](https://material.viewflow.io/docs/demos/material-data-table.html)
  with sorting, filters, inline editing and virtual scrolling. Date and time
  ranges, a rich-text and a JSON editor, a tree, a stepper, a timeline, a chat
  panel for your assistant.
- **Your HTML stays in charge.** The table enhances a real `<table>`. Fields
  post, validate and reset with their `<form>`.
- **Made for coding agents too.** The skill below gives an agent the
  attributes and events, so it does not have to guess.
- **Accessible from the start.** Built to WCAG 2.2 AA: keyboard, screen reader
  names, high contrast, reduced motion, right-to-left. It runs under a
  [strict Content Security Policy](docs/accessibility.md).
- **Your colors.** Six light and dark themes, or an export from
  [Material Theme Builder](https://material-foundation.github.io/material-theme-builder/).
  [Tailwind v4](docs/styling.md#tailwind) utilities are included.

## Install

```sh
npm install advanced-material-web
```

```js
import { defineCustomElements } from 'advanced-material-web/loader';
import 'advanced-material-web/theme.css';
import 'advanced-material-web/icons.css';
defineCustomElements();
```

Teach your coding agent the library:

```sh
npx skills add viewflow/material
```

Versions are the year and the week of a release, and any of them can change the
look or remove attributes. Pin the version, with `~` in `package.json`, and read
the [changelog](CHANGELOG.md) before you update.

## Frameworks

The elements work in any framework as they are. Typed wrappers come in the same
package:

```js
import { MaterialButton } from 'advanced-material-web/react';   // 18+, server rendering
import { MaterialButton } from 'advanced-material-web/vue';     // 3.5+, v-model
import { MaterialButton } from 'advanced-material-web/angular'; // 19+, reactive forms
import { MaterialButton } from 'advanced-material-web/svelte';  // 5, bind:value
```

React also needs `npm install @stencil/react-output-target`. Setup and editor
autocompletion are in [docs/frameworks.md](docs/frameworks.md).

## Documentation

| | |
|---|---|
| Start | [setup](skills/material-web/references/setup.md), [styling and Tailwind](docs/styling.md), [frameworks](docs/frameworks.md), [translations](skills/material-web/references/i18n.md), [accessibility](docs/accessibility.md) |
| Forms | [form controls](skills/material-web/references/forms.md), [dates, numbers, files](skills/material-web/references/fields.md), [buttons and chips](skills/material-web/references/actions.md) |
| Data | [data table and charts](skills/material-web/references/data-table.md), [lists and trees](skills/material-web/references/lists.md), [cards and display](skills/material-web/references/display.md), [search](skills/material-web/references/search.md) |
| Screens | [navigation](skills/material-web/references/navigation.md), [dialogs, sheets, chat](skills/material-web/references/overlays.md), [stepper and timeline](skills/material-web/references/stepper.md), [progress](skills/material-web/references/progress.md) |
| Project | [development](docs/development.md), [security](SECURITY.md) |

## License

Use it in a product you sell, and keep your own code closed: the
[GNU AGPL v3 or later](LICENSE) comes with the
[Viewflow Library Exception](LICENSE_EXCEPTION). The condition is that you do not
change the source of this package. If you need to change it and keep the changes
private, there is a [commercial license](https://viewflow.io/pro.html).

The code of others inside the package is listed in
[THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).
