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

describe('material-toolbar', () => {
  it('a text button on a vibrant toolbar has the color of the content', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <style>
        :root { --md-sys-color-primary: #000001; --md-sys-color-on-primary-container: #000002; }
      </style>
      <material-toolbar><material-button variant="text" label="A"></material-button></material-toolbar>
      <material-toolbar color="vibrant"><material-button variant="text" label="B"></material-button></material-toolbar>
    `);
    const colors = await page.$$eval('material-button', (buttons) =>
      buttons.map((button) => getComputedStyle(button.shadowRoot!.querySelector('button')!).color),
    );
    expect(colors).toEqual(['rgb(0, 0, 1)', 'rgb(0, 0, 2)']);
  });
});
