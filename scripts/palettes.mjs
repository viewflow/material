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

// Two things that the palettes do by themselves. CSS can't say them without a
// second copy of the colors, so the build adds them to the files in the
// arguments:
// - The user has asked the system for more contrast: `light` and `dark` take
//   the colors of `light-high-contrast` and `dark-high-contrast`.
// - On paper every page is light, also one with the class `dark`.
import { readFileSync, writeFileSync } from 'node:fs';

for (const file of process.argv.slice(2)) {
  const css = readFileSync(file, 'utf8').trimEnd();
  const rules = ['light', 'dark'].map((name) => {
    const colors = css.match(new RegExp(`\\.${name}-high-contrast\\{(--md-sys-color[^}]+)\\}`))?.[1];
    if (!colors) throw new Error(`${file}: no palette .${name}-high-contrast`);
    return `.${name}{${colors}}`;
  });
  const all = `${css}@media (prefers-contrast:more){${rules.join('')}}\n`;
  writeFileSync(file, all.replace(/\.dark\b[^{}]*\{[^}]*\}/g, '@media not print{$&}'));
}
