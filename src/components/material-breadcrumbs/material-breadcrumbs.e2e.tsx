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

import { newE2EPage } from '@stencil/core/testing';

describe('material-breadcrumbs', () => {
  it('keeps the separator between the links in both reading directions', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <material-breadcrumbs dir="ltr"><a href="/">All</a><a href="/year">1960</a></material-breadcrumbs>
      <material-breadcrumbs dir="rtl"><a href="/">الكل</a><a href="/year">1960</a></material-breadcrumbs>
    `);
    await page.addStyleTag({ path: 'src/components/material-breadcrumbs/material-breadcrumbs.css' });
    await page.waitForChanges();
    const gaps = await page.$$eval('material-breadcrumbs', paths => paths.map(path => {
      const [first, second] = Array.from(path.children, link => link.getBoundingClientRect());
      return path.dir === 'rtl' ? first.left - second.right : second.left - first.right;
    }));
    expect(gaps[0]).toBeGreaterThan(0);
    expect(gaps[1]).toBe(gaps[0]);
  });
});
