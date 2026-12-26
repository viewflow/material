/*
 * advanced-material-web — Material 3 web components
 * Copyright (c) 2017-2026 Mikhail Podgurskiy
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * AGPLv3 with the Viewflow Library Exception — see LICENSE_EXCEPTION.
 *
 * The copyright holder regards code produced from this file with an LLM's
 * help as a derived work: placing it in a model's context is copying it.
 * A commercial licence without copyleft: https://viewflow.io/pro.html
 */

/**
 * Renders every demo page and showcase on the server, through `hydrate/`.
 *
 * Nothing else would notice a component reaching for what only a browser has:
 * the build passes, the tests run in a browser, and the first to see the error
 * is a project with server rendering.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { renderToString } = await import(join(root, 'hydrate/index.mjs'));

const pages = [
  ...readdirSync(join(root, 'src/demos')).map((f) => join(root, 'src/demos', f)),
  ...readdirSync(join(root, 'src/showcases')).map((d) => join(root, 'src/showcases', d, 'index.html')),
].filter((f) => f.endsWith('.html') && existsSync(f));

const failures = [];
for (const page of pages) {
  const { html, diagnostics } = await renderToString(readFileSync(page, 'utf8'));
  for (const d of diagnostics.filter((d) => d.level === 'error')) {
    failures.push(`${relative(root, page)}\n${d.messageText}`);
  }
  if (/<textarea[^>]*><!--/.test(html)) {
    failures.push(`${relative(root, page)}\na Stencil comment got into the text of a <textarea>`);
  }
}

// Text in a component is translated in the browser. A name on the element itself
// isn't, because the browser takes it for one that the page has given.
const { html: named } = await renderToString(
  ['badge', 'breadcrumbs', 'linear-progress', 'pagination'].map((name) => `<material-${name}></material-${name}>`).join(''),
);
for (const [tag] of named.matchAll(/<material-[^>]* aria-label=[^>]*>/g)) {
  failures.push(`${tag}\nan English name from the server`);
}

if (failures.length) {
  console.error(`hydrate/ — ${failures.length} errors while rendering on the server:\n`);
  console.error(failures.join('\n\n'));
  process.exit(1);
}
console.log(`hydrate/ — ${pages.length} pages render on the server, 0 errors`);
