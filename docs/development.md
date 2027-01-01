# Development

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
subpath exports of this same package, not separate ones — see [frameworks.md](frameworks.md).

Add a component:

```sh
npx stencil generate material-card
```

Keep each component's styles in its own shadow root and read `var(--md-sys-color-*)`
directly — `src/global/material.css` is a Tailwind entry for the demo and
showcase pages, plus the source `npm run build:material:pkg` reads to produce
the published `css/material.css` (see [Light-DOM components](styling.md#light-dom-components)). A component's own shadow-DOM styles never depend on it; only the two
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

## Every file carries the notice

The exception applies to a library that "bears a notice placed by the copyright
holder" naming the AGPL and the exception — so every source file carries that
notice in its header, and `npm run license:check` fails the build if one drifts.
`scripts/license-header.mjs` holds the text and stamps it; edit it there, never
file by file.

Minified artifacts (`cdn/material.min.js`, `css/material.css`) drop the per-file
copies and carry the notice once, in a banner at the top.

## Generating code from this package with an LLM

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
