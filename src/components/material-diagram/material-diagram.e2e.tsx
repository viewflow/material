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

describe('material-diagram', () => {
  it('fits the actual canvas, zooms and pans, resizes and returns focus after Escape', async () => {
    const page = await newE2EPage();
    await page.setContent(`<material-diagram label="Supply routes">
      <canvas width="2400" height="1600"></canvas>
      <button slot="actions">Export</button>
    </material-diagram>`);
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    const trigger = await page.find('material-diagram >>> .preview');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(await page.evaluate(() => document.querySelector('canvas')!.offsetHeight <= window.innerHeight)).toBe(true);
    const open = async () => {
      await trigger.click();
      await page.waitForChanges();
      await page.waitForFunction(() => document.querySelector('material-diagram')!
        .shadowRoot!.querySelector<HTMLElement>('.drawing')!.style.transform !== '');
    };
    const size = () => page.evaluate(() => {
      const host = document.querySelector('material-diagram')!;
      const view = host.shadowRoot!.querySelector('.viewport')!;
      const canvas = host.querySelector('canvas')!.getBoundingClientRect();
      return { width: canvas.width, height: canvas.height, left: view.scrollLeft,
        fit: view.clientWidth === view.scrollWidth && view.clientHeight === view.scrollHeight };
    });
    await open();
    const initial = await size();
    expect(initial.width).toBeGreaterThan(300);
    expect(initial.fit).toBe(true);
    expect(initial.width / initial.height).toBeCloseTo(1.5);
    await page.keyboard.press('=');
    expect((await size()).width).toBeGreaterThan(initial.width);
    await page.keyboard.press('=');
    const before = await size();
    await page.mouse.move(360, 260);
    await page.mouse.down();
    await page.mouse.move(245, 260, { steps: 4 });
    await page.mouse.up();
    expect((await size()).left).toBeGreaterThan(before.left);
    await page.keyboard.press('0');
    expect((await size()).fit).toBe(true);
    await (await page.find('material-diagram >>> material-toolbar > material-icon-button:last-child')).click();
    expect((await size()).fit).toBe(false);
    await page.setViewport({ width: 390, height: 700 });
    await page.waitForChanges();
    expect((await size()).fit).toBe(true);
    await page.keyboard.press('Escape');
    await page.waitForChanges();
    expect(await page.evaluate(() => document.querySelector('material-diagram')!
      .shadowRoot!.activeElement?.className)).toBe('preview');
    await open();
    expect((await size()).fit).toBe(true);
    expect(await page.evaluate(() => document.querySelector('material-diagram button')!.getBoundingClientRect().width)).toBeGreaterThan(0);
    const client = await (page as any).target().createCDPSession();
    const touch = (type: string, xs: number[]) => client.send('Input.dispatchTouchEvent', {
      type, touchPoints: xs.map((x, id) => ({ x, y: 330, id })),
    });
    await touch('touchStart', [150, 240]);
    await touch('touchMove', [90, 300]);
    await touch('touchEnd', []);
    expect((await size()).width).toBeGreaterThan(600);
    await client.detach();
    await page.evaluate(() => document.querySelector('material-diagram')!.remove());
    await page.setViewport({ width: 640, height: 480 });
    await page.waitForChanges();
    expect(await page.evaluate(() => document.querySelector(':modal'))).toBeNull();
  });
});
