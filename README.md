# advanced-material-web

[![npm](https://img.shields.io/npm/v/advanced-material-web)](https://www.npmjs.com/package/advanced-material-web)
[![license: AGPL-3.0 + exception](https://img.shields.io/badge/license-AGPL--3.0%20%2B%20exception-blue)](LICENSE_EXCEPTION)

Material 3 web components built with [Stencil](https://stenciljs.com/). More than
70 custom elements — buttons, text fields, dialogs, data tables — that style
themselves from CSS custom properties and run in any page, with or without a
framework.

Each component bundles its own CSS into its shadow root, so the only stylesheet
you need is a theme file of design tokens. A second, optional one
(`material.css`) covers what lives outside a shadow root: the two components
that enhance real server-rendered markup, plus the MD3 type scale and a form
grid as plain classes for pages with no build step. There is no runtime
stylesheet fetch, and Tailwind projects can pull the whole token set into their
own build instead.

## Install

```sh
npm install advanced-material-web
```

Or load it from a CDN with no install:

```html
<script type="module" src="https://unpkg.com/advanced-material-web@26.52"></script>
```

Versions are the year and the week of a release, and any of them can change the
look or remove attributes. Read the [changelog](CHANGELOG.md) before you update,
and pin the version to choose when. The number in the address above does that for
a page. In `package.json`, write `~` instead of npm's default `^`, which takes
every later version of the same year.

## Quick start

A page needs three things: the theme stylesheet, a theme class on `<html>`, and
the Material Symbols font.

```html
<html lang="en" class="light">
<head>
  <link rel="stylesheet" href="https://unpkg.com/advanced-material-web@26.52/css/theme.css">
  <link rel="stylesheet" href="https://unpkg.com/advanced-material-web@26.52/fonts/icons.css">
  <script type="module" src="https://unpkg.com/advanced-material-web@26.52"></script>
</head>
<body>
  <material-button variant="filled" label="It works" icon="check"></material-button>
</body>
</html>
```

- **`theme.css`** carries the `--md-sys-color-*` custom properties. They cascade
  into every shadow tree, so components render themed with no per-component setup.
- **The `<html>` class** picks the theme: `light`, `dark`, or one of the four
  contrast variants. No class means the light palette. The class also sets
  `color-scheme`, so the browser's own date icons, select lists and scrollbars
  turn dark with the theme.
- **`icons.css`** loads the Material Symbols font, which renders the `icon="..."`
  ligatures. Without it, icons show as their text names. The font is a file of the
  package (450 KB), so the page doesn't contact Google's servers.

Want the type scale and grid as ready-made classes, or using
`material-data-table` / `material-breadcrumbs`? Add
`advanced-material-web/material.css` next to `theme.css` — see
[Without Tailwind](#without-tailwind).

## Loading options

| Method | Source | Use it when |
|--------|--------|-------------|
| Single bundle | `unpkg.com/advanced-material-web@26.52` (~580 KB, all elements eager) | You want one file and use many components. |
| Lazy loader | `.../dist/material/material.esm.js` (small entry) | A page uses a few components; chunks load on demand. |

With a bundler:

```js
import { defineCustomElements } from 'advanced-material-web/loader';
import 'advanced-material-web/theme.css';
defineCustomElements();
```

Or import only the elements you use. Each one registers itself:

```js
import 'advanced-material-web/dist/components/material-button.js';
```

## Frameworks

The elements work in any framework as-is. The same install also carries typed props, real event
bindings, two-way binding and — for React — server rendering, as subpath imports:

```js
import { MaterialButton } from 'advanced-material-web/react';     // React 18+, Next.js / Remix SSR
import { MaterialButton } from 'advanced-material-web/vue';       // Vue 3.5+, v-model
import { MaterialButton } from 'advanced-material-web/angular';   // Angular 19+, standalone, reactive forms
import { MaterialButton } from 'advanced-material-web/svelte';    // Svelte 5, bind:value
```

There's no version to keep in lockstep — each subpath is generated from the same component sources on
every release. React needs one more package, `npm install @stencil/react-output-target`. See
[`docs/frameworks.md`](docs/frameworks.md).

The package also ships editor metadata — VS Code custom data, JetBrains web-types, and a Custom
Elements Manifest — so `<material-*>` tags autocomplete in plain HTML and server templates. Setup is
in [`docs/frameworks.md`](docs/frameworks.md#editor-and-tooling-metadata).

## What the components handle

- **Self-contained styles.** No stylesheet to fetch, no adopted-stylesheet
  wiring, no flash of unstyled content. A component renders correctly the moment
  it upgrades.
- **Form association.** Put a field in a `<form>` with a `name` and it posts its
  value, runs constraint validation (`required`, `checkValidity()`,
  `reportValidity()`), and resets with the form. No hidden inputs.
- **Server-first.** Components enhance server-rendered markup, such as a real
  `<table>` inside `material-data-table` or a real `<form>` post, instead of
  owning a client-side data model.
- **Plain events.** Every interaction is a `CustomEvent` you read with
  `addEventListener` (`valueChange`, `materialSort`, …).
- **RTL and i18n.** Set `dir="rtl"` on any subtree and layout, animation, and
  keyboard direction follow. Strings and formats come from your `gettext` and
  `Intl`, English by default.
- **Accessibility.** WCAG 2.2 AA: names and messages for screen readers, keyboard
  navigation, focus rings, 48dp touch targets, Windows High Contrast, and the
  user's settings for contrast and motion are built in. What is left for the page
  is in [`docs/accessibility.md`](docs/accessibility.md).
- **A strict Content Security Policy.** No inline scripts or styles, no HTML from
  strings, no requests to other servers.

## Components

| Group | Elements | Reference |
|-------|----------|-----------|
| Actions | button, icon-button, fab, fab-menu, split-button, button-group, chip, chip-set | [actions.md](skills/material-web/references/actions.md) |
| Text fields | textfield, textarea, number-field, masked-field, code-field, date-field, time-field, datetime-field, date-range-field, file-field, json-field | [fields.md](skills/material-web/references/fields.md) |
| Selection | checkbox, radio, switch, slider, select, autocomplete, dropzone | [forms.md](skills/material-web/references/forms.md) |
| Navigation | app-bar, toolbar, navigation-bar, navigation-rail, navigation-group, navigation-item, tabs, breadcrumbs, pagination, stepper, timeline | [navigation.md](skills/material-web/references/navigation.md) |
| Overlays | dialog, bottom-sheet, side-sheet, menu, tooltip, snackbar, command-palette | [overlays.md](skills/material-web/references/overlays.md) |
| Data & display | data-table, list, card, avatar, badge, divider, tree, transfer, calendar, carousel, rich-text, time-picker | [display.md](skills/material-web/references/display.md), [data-table.md](skills/material-web/references/data-table.md), [lists.md](skills/material-web/references/lists.md) |
| Progress | linear-progress, circular-progress, loading-indicator, skeleton | [progress.md](skills/material-web/references/progress.md) |
| Search | search, search-app-bar | [search.md](skills/material-web/references/search.md) |

Tags and attributes are kebab-case (`<material-date-field first-day-of-week="1">`).
A boolean attribute that is present means true; `="false"` switches off one that
is on by default (`<material-tree cascade="false">`).

One thing in the package is a function rather than an element — showing a
snackbar without putting a host in your markup:

```js
import { snackbar } from 'advanced-material-web';

snackbar({ message: 'Task deleted', actionLabel: 'Undo', onAction: undo });
```

It enqueues into the page's `<material-snackbar-host>`, creating one on
`document.body` if there is none — which is also the placement that survives a
`transform` or `contain` on an ancestor, since either makes that ancestor the
containing block for fixed positioning and traps a snackbar inside it. Add the
host yourself when you want to set `placement` or `live`; the call finds it.

## Theming

`theme.css` is two halves in one file:

| | Contents | Origin |
|---|---|---|
| **`tokens.css`** | type scale, motion, shape, elevation, focus ring, `color-scheme` of the six classes | ours, from the M3 spec |
| the palettes | `--md-sys-color-*`, six classes | [Material Theme Builder](https://material-foundation.github.io/material-theme-builder/) |

The six classes are `light`, `dark`, and a medium- and high-contrast variant of
each. Switch themes by changing the `<html>` class. Those class names are part of
the public contract — `tailwind.css` keys its `dark:` variant off them. When the
user asks the system for more contrast (`prefers-contrast: more`), `light` and
`dark` take the colors of the high-contrast variants by themselves.

With no class anywhere the light palette applies — it sits on `:root` as well —
so forgetting the class costs you the choice, not the colors. Load the elements
through the CDN bundle or `defineCustomElements()` and a startup check reports
the setup in the console too: a warning when no tokens are on the page at all, a
note when only the class is missing. It does not run behind the framework
wrappers, which import per-component modules that Stencil doesn't wire the
global script into — there, a forgotten `theme.css` still shows up as unstyled
components with a silent console.

### Your own palette

Build one at [Material Theme Builder](https://material-foundation.github.io/material-theme-builder/),
Export → Web → CSS, then load `tokens.css` and your export **instead of**
`theme.css`. No build step, nothing to rebuild:

```html
<link rel="stylesheet" href="https://unpkg.com/advanced-material-web@26.52/css/tokens.css">
<link rel="stylesheet" href="/static/my-theme.css">
```

Theme Builder exports colors and nothing else, which is why the split exists:
dropping an export in place of the whole of `theme.css` would take the type
scale, radii, shadows and motion curves with it. Component code never changes
either way — every element reads the same `--md-sys-color-*` names. See
[theming.md](skills/material-web/references/theming.md).

## Tailwind

Using Tailwind v4? Import the bridge and the utilities you already know are
Material-flavoured — `bg-primary`, `text-on-surface`, `rounded-lg`, `shadow-md`,
`ease-out` — with no new class names:

```css
@import "tailwindcss";
@import "advanced-material-web/tailwind.css";
```

```html
<div class="bg-surface-container text-on-surface rounded-lg shadow-md p-4">
  <h2 class="text-headline-small">Material type scale</h2>
</div>
```

It bridges the full MD3 token set into Tailwind's theme namespaces — colors
(including the `*-fixed` pairs), the type scale both as `text-xs … text-6xl` and
as MD3 roles (`text-body-large`, `text-display-small`), `--radius-*` from the
corner tokens, `--shadow-*` from the elevation levels plus explicit
`shadow-elevation-1 … 5`, and the easing and duration curves
(`ease-emphasized-decelerate`, `duration-medium2`).

Two things worth knowing:

- Every value is a `var()` reference, so a palette swap needs no rebuild — the
  utilities follow whatever theme class is on `<html>`.
- `dark:` is repointed at that class instead of `prefers-color-scheme`, so
  `dark:bg-surface` and the components can't disagree. Renamed the classes in
  your own theme? Redeclare `@custom-variant dark` after the import.

You still load `tokens.css` (or `theme.css`) in the page — the bridge only
declares utilities, it doesn't carry token values.

## Without Tailwind

Not every page has a build step. `material.css` carries the class-based half of
the design system for the ones that don't — the type scale and a form grid:

```html
<link rel="stylesheet" href="https://unpkg.com/advanced-material-web@26.52/css/theme.css">
<link rel="stylesheet" href="https://unpkg.com/advanced-material-web@26.52/css/material.css">
```

**Type scale** — one class per MD3 role, same names as `@material/web`:

```html
<h1 class="md-typescale-display-small">Invoices</h1>
<p class="md-typescale-body-medium">Body copy.</p>
<span class="md-typescale-label-small">CAPTION</span>
```

**Form grid** — the usual problem: most fields share a row, the occasional long
one takes the whole width, and nobody wants to count columns per breakpoint.

```html
<form class="md-grid">
  <material-textfield label="First name" style="--md-span: 3"></material-textfield>
  <material-textfield label="Last name"  style="--md-span: 3"></material-textfield>
  <material-textfield label="Address"    style="--md-span: 12"></material-textfield>
</form>
```

12 tracks by default; `--md-grid-columns` and `--md-grid-gap` change the
container, `--md-span` changes one child. Sizing is a **container** query, not a
media query — the same form stacks by itself inside a side sheet or a narrow
column, with no viewport breakpoints and no per-context overrides. Below 30rem
of container width every child takes its own row; above it each takes the span
it asks for, clamped to the tracks that exist. `md-grid-auto` is the other
shape: equal tracks that reflow on their own, sized by `--md-grid-min`, for
tiles where the count doesn't matter.

Both work the same in React (`style={{ '--md-span': 3 }}`) and Angular
(`[style.--md-span]="3"`) — they're classes, so there is nothing to import and
no wrapper component. Live examples:
[layout](https://material.viewflow.io/docs/demos/layout.html) and
[typography](https://material.viewflow.io/docs/demos/typography.html).

Everything in the file sits in a cascade layer, so your own unlayered CSS
overrides it without `!important`. On Tailwind? Skip all of this — `grid-cols-12`
with `@container` does the same job, and `tailwind.css` above already
Material-flavours it.

### Light-DOM components

The same file also styles the two components that enhance real server-rendered
markup — `material-data-table` (a `<table>`) and `material-breadcrumbs` (a
`<nav>`) — instead of owning a shadow root, so their CSS can't be bundled into a
JS chunk the way every other component's is. Skip `material.css` and the rest of
the library still works; only these two render unstyled. Any future component
built the same server-first way joins this file rather than getting its own.

## Documentation

Each area has a reference under `skills/material-web/references/`:

- [setup.md](skills/material-web/references/setup.md) — loading the library on a page
- [theming.md](skills/material-web/references/theming.md) — tokens and palettes
- [forms.md](skills/material-web/references/forms.md) / [fields.md](skills/material-web/references/fields.md) — form controls and validation
- [navigation.md](skills/material-web/references/navigation.md), [overlays.md](skills/material-web/references/overlays.md), [display.md](skills/material-web/references/display.md), [lists.md](skills/material-web/references/lists.md), [data-table.md](skills/material-web/references/data-table.md), [progress.md](skills/material-web/references/progress.md), [search.md](skills/material-web/references/search.md), [stepper.md](skills/material-web/references/stepper.md)
- [i18n.md](skills/material-web/references/i18n.md) — catalogs and formats
- [integrations.md](skills/material-web/references/integrations.md) — what you wire up (endpoints, persistence, file upload)

Framework packages and editor tooling: [docs/frameworks.md](docs/frameworks.md). Accessibility and
Content Security Policy: [docs/accessibility.md](docs/accessibility.md). Vulnerabilities:
[SECURITY.md](SECURITY.md).

## Development

Build from source and run the dev server:

```sh
git clone https://github.com/viewflow/material
cd material && npm install
npm start        # http://localhost:3333
```

`npm start` runs three watchers: theme bundling, Tailwind for the demo pages, and
Stencil's dev server. Every component has a demo page at
`src/demos/<component>.html`, which is where the look is checked; `npm test` checks
the behavior. Watch rebuilds skip the framework wrapper codegen (`MATERIAL_WRAPPERS=0`).

Build the package:

```sh
npm run build       # the css/ stylesheets + Stencil dist/ + hydrate/ + tooling JSON + CDN bundle
npm run build:all   # the above, then the four framework adapters under adapters/
```

`npm publish` runs `npm run build:all` first through `prepublishOnly`. The framework adapters are
subpath exports of this same package, not separate ones — see [docs/frameworks.md](docs/frameworks.md).

Add a component:

```sh
npx stencil generate material-card
```

Keep each component's styles in its own shadow root and read `var(--md-sys-color-*)`
directly — `src/global/material.css` is a Tailwind entry for the demo and
showcase pages, plus the source `npm run build:material:pkg` reads to produce
the published `css/material.css` (see [Light-DOM components](#light-dom-components)
above). A component's own shadow-DOM styles never depend on it; only the two
light-DOM components it `@import`s under `layer(components)` do.

The four published stylesheets under `css/` come from `src/theme/` and
`src/components/`, never from hand-editing `css/`:

| Published | Built from | By |
|---|---|---|
| `theme.css` | `src/theme/theme.css` — `tokens.css` + the six palettes | `build:theme:pkg` |
| `tokens.css` | `src/theme/tokens.css` — typography + system tokens | `build:tokens:pkg` |
| `tailwind.css` | `src/theme/tailwind.css`, copied uncompiled | `build:tailwind:pkg` |
| `material.css` | the `layer(components)` imports in `src/global/material.css` | `build:material:pkg` |

`tailwind.css` is the odd one: it must reach consumers as source, since their
Tailwind build is what turns its `@theme` directives into utilities. Nothing
compiles it here, so `scripts/build-tailwind-preset.mjs` type-checks it by hand
instead — it refuses to publish if the file grows an `@source`, switches to
`@theme inline`, hardcodes a value instead of a `var()`, references a token that
`src/theme/` doesn't define, or leaves an `--md-sys-color-*` without a matching
`--color-*` utility. Any of those would fail silently in someone else's app.
`src/global/material.css` imports the same file, so the demo pages exercise
exactly what ships.

## License

`advanced-material-web` is an Open Source project. It uses the AGPL license,
[The GNU Affero General Public License v3.0](http://www.gnu.org/licenses/agpl-3.0.html),
with the additional permissions in [LICENSE_EXCEPTION](./LICENSE_EXCEPTION).

The exception permits you to use this package in a project that has a license
which is not compatible with the AGPL. A proprietary project is included. Your
own code keeps your own license, and you do not release its source. The
condition is that you do not change the source code of this package — importing
the components, styling them through CSS custom properties, and shipping the
bundle as-is all stay within the exception.

If you do change this package, the AGPL applies to your modified version of it.

The code of others inside the package is listed in
[THIRD_PARTY_LICENSES.md](./THIRD_PARTY_LICENSES.md).

The license scheme is the same as the license scheme of the GCC Runtime Library.
The text above is a summary. Read [LICENSE_EXCEPTION](./LICENSE_EXCEPTION) for
the conditions.

### Every file carries the notice

The exception applies to a library that "bears a notice placed by the copyright
holder" naming the AGPL and the exception — so every source file carries that
notice in its header, and `npm run license:check` fails the build if one drifts.
`scripts/license-header.mjs` holds the text and stamps it; edit it there, never
file by file.

Minified artifacts (`cdn/material.min.js`, `css/material.css`) drop the per-file
copies and carry the notice once, in a banner at the top.

### Generating code from this package with an LLM

Passing these files to a model — as context, as a prompt, as training data —
copies them, and the copy is governed by the AGPL like any other. The copyright
holder therefore regards code produced that way as a derived work of this
package, whether or not the result is a literal copy.

This is a statement of the copyright holder's position, not an extra condition
bolted onto the AGPL: AGPLv3 section 7 lets a recipient remove added conditions
outside its own enumerated list, so adding one would achieve nothing except
making the license read as something other than AGPL to license scanners.

Rewriting the components with a model in order to avoid the copyleft is the case
this is about. If that is what you need,
[a commercial license](https://viewflow.io/pro.html) removes the copyleft
outright and is the cheaper path.
