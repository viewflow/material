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

const overlays = {
  dialog: '<material-dialog quick headline="Hi"><input></material-dialog>',
  'side-sheet': '<material-side-sheet headline="Hi"><input></material-side-sheet>',
  'bottom-sheet': '<material-bottom-sheet><input></material-bottom-sheet>',
  'command-palette': '<material-command-palette></material-command-palette>',
};

describe('the backdrop of an overlay', () => {
  it.each(Object.keys(overlays))('closes the %s by a click that also starts there', async (name) => {
    const page = await newE2EPage();
    await page.setViewport({ width: 1000, height: 700 });
    await page.setContent(overlays[name as keyof typeof overlays]);
    const el = await page.find(`material-${name}`);
    const open = () => page.$eval(`material-${name}`, (el) => el.shadowRoot!.querySelector('dialog')!.open);
    await el.callMethod('show');
    await page.waitForChanges();
    await new Promise((done) => setTimeout(done, 700)); // the sheets slide in
    const input = await page.evaluate((name) => {
      const el = document.querySelector(`material-${name}`)!;
      const box = (el.querySelector('input') ?? el.shadowRoot!.querySelector('input')!).getBoundingClientRect();
      return [box.x + 5, box.y + box.height / 2];
    }, name);
    await page.mouse.move(input[0], input[1]);
    await page.mouse.down();
    await page.mouse.move(20, 20, { steps: 3 });
    await page.mouse.up();
    await page.waitForChanges();
    expect(await open()).toBe(true);
    await page.mouse.click(20, 20);
    await page.waitForChanges();
    expect(await open()).toBe(false);
  });

  it.each([
    ['<material-dialog variant="full-screen" headline="Hi"></material-dialog>', 'materialDialogCancel'],
    ['<material-side-sheet headline="Hi"></material-side-sheet>', 'materialSheetCancel'],
    ['<material-side-sheet variant="standard" headline="Hi"></material-side-sheet>', 'materialSheetCancel'],
  ])('the X can be stopped: %s', async (html, event) => {
    const page = await newE2EPage();
    await page.setContent(html);
    const el = await page.find('body > *');
    await el.callMethod('show');
    await page.waitForChanges();
    const closed = () => page.evaluate(async (event) => {
      const el = document.body.firstElementChild as any;
      const stop = (e: any) => e.preventDefault();
      const x = el.shadowRoot.querySelector('material-icon-button');
      el.addEventListener(event, stop);
      x.click();
      const before = el.open;
      el.removeEventListener(event, stop);
      x.click();
      await new Promise((done) => setTimeout(done, 50)); // `close` comes later
      return [before, el.open];
    }, event);
    expect(await closed()).toEqual([true, false]);
  });
});
