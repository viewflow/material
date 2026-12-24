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
 * Brings the docs in step with the version in package.json. Versions are the
 * year and the week, so any of them can change the look: the CDN links hold a
 * page on one, fixes included. The "Unreleased" part of CHANGELOG.md gets the
 * version and the date.
 *
 *   npm version <version>              raises the version and runs this file
 *   node scripts/release.mjs --check   verify only; `npm publish` runs it first
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const check = process.argv.includes('--check');
const read = (file) => readFileSync(join(root, file), 'utf8');

const { version } = JSON.parse(read('package.json'));
const [year, week] = version.split('.');
const today = new Date().toLocaleDateString('sv'); // 2026-12-24, by the local clock

const links = (text) =>
  text.replace(/(unpkg\.com\/advanced-material-web)(@[\d.]+)?/g, `$1@${year}.${week}`);
const heading = (text) => text.replace('\n## Unreleased\n', `\n## ${version} — ${today}\n`);

const stale = Object.entries({
  'README.md': links,
  'skills/material-web/references/setup.md': links,
  'CHANGELOG.md': heading,
}).filter(([file, edit]) => {
  const before = read(file);
  const after = edit(before);
  if (after !== before && !check) writeFileSync(join(root, file), after);
  return after !== before;
}).map(([file]) => file);

if (check && stale.length) {
  console.error(`Not up to date with ${version}: ${stale.join(', ')}. Run \`npm run version\`.`);
  process.exit(1);
}
