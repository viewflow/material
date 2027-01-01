# Styling

`theme.css` is the only stylesheet that every page needs. The rest of this page is
for your own palette, for Tailwind, and for pages without a build step. See also
[theming.md](../skills/material-web/references/theming.md).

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
[theming.md](../skills/material-web/references/theming.md).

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
