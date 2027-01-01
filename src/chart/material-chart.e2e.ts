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

import { resolve } from 'path';
import { E2EPage, newE2EPage } from '@stencil/core/testing';

// The element is no Stencil component: this tests the file that is published.
const FILE = resolve('cdn/material-chart.min.js');

const TABLE = `<table>
  <caption>Orders</caption>
  <thead><tr><th>Status</th><th data-key="n">Orders</th><th>Returns</th></tr></thead>
  <tbody>
    <tr data-key="draft"><th>Draft</th><td data-value="1200"><a href="#draft">1,200</a></td><td>3</td></tr>
    <tr data-key="lost"><th>Lost</th><td></td><td>0</td></tr>
    <tr data-key="done"><th><a href="#done">Done</a></th><td>40</td><td>5</td></tr>
  </tbody>
</table>`;

const open = async (html: string, load = true) => {
  const page = await newE2EPage();
  const errors: string[] = [];
  page.on('pageerror', (e: Error) => errors.push(e.message));
  await page.setContent(`<html lang="en"><style>body { --md-sys-color-primary: #415f91; --md-sys-color-surface: #fff; --md-sys-color-on-surface: #000; }</style>${html}</html>`);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  if (load) await page.addScriptTag({ path: FILE, type: 'module' });
  await settle(page);
  return { page, errors };
};
const settle = (page: E2EPage) => page.evaluate(() => new Promise<void>((r) => setTimeout(r, 120)));
const state = (page: E2EPage) => page.evaluate(() => {
  const root = document.querySelector('material-chart')!.shadowRoot!;
  const canvas = root.querySelector('canvas')!;
  const visible = (s: string) => !!root.querySelector<HTMLElement>(s)!.getClientRects().length;
  return {
    plot: visible('.plot'),
    details: visible('details'),
    message: visible('.message') ? root.querySelector('.message')!.textContent : '',
    summary: root.querySelector('#summary')!.textContent,
    picture: canvas.width ? canvas.toDataURL() : '',
  };
});

describe('material-chart', () => {
  it('draws the table, and tells no value from zero', async () => {
    const { page, errors } = await open(`<material-chart>${TABLE}</material-chart>`);
    const s = await state(page);
    expect(s.plot).toBe(true);
    expect(s.summary).toBe('Orders: highest 1,200 (Draft), lowest 40 (Done). Returns: highest 5 (Done), lowest 0 (Lost)');
    expect(errors).toEqual([]);
  });

  it('without the file, and on paper, the table is there', async () => {
    const shown = (page: E2EPage) => page.evaluate(() => document.querySelector('td')!.getBoundingClientRect().height > 0);
    const plain = await open(`<material-chart>${TABLE}</material-chart>`, false);
    expect(await shown(plain.page)).toBe(true);
    const { page } = await open(`<material-chart>${TABLE}</material-chart>`);
    await page.emulateMediaType('print');
    expect(await page.evaluate(() => document.querySelector('td')!.checkVisibility({ contentVisibilityAuto: true } as never))).toBe(true);
  });

  it('follows new data, a new theme and another type', async () => {
    const { page, errors } = await open(`<material-chart>${TABLE}</material-chart>`);
    const pictures = [(await state(page)).picture];
    for (const change of [
      () => { document.querySelector('td')!.dataset.value = '20'; },
      () => { document.body.style.setProperty('--md-sys-color-primary', '#aa0000'); },
      () => document.querySelector('material-chart')!.setAttribute('type', 'line'),
      () => { document.querySelector('tbody')!.innerHTML = '<tr><th>Only</th><td>7</td><td>8</td></tr>'; },
    ]) {
      await page.evaluate(change);
      await settle(page);
      const { picture } = await state(page);
      expect(pictures).not.toContain(picture);
      pictures.push(picture);
    }
    expect((await state(page)).summary).toBe('Orders: highest 7 (Only). Returns: highest 8 (Only)');
    expect(errors).toEqual([]);
  });

  it('says what stands in for the chart', async () => {
    const { page, errors } = await open('<material-chart><table></table></material-chart>');
    expect(await state(page)).toMatchObject({ plot: false, details: false, message: 'No data' });
    await page.evaluate((t) => { document.querySelector('material-chart')!.innerHTML = t; }, TABLE);
    await settle(page);
    expect(await state(page)).toMatchObject({ plot: true, message: '' });
    await page.evaluate(() => document.querySelector('material-chart')!.setAttribute('loading', ''));
    await settle(page);
    expect(await state(page)).toMatchObject({ plot: false, message: 'Loading…' });
    await page.evaluate(() => {
      const chart = document.querySelector('material-chart')!;
      chart.removeAttribute('loading');
      chart.setAttribute('error', 'The server is away');
    });
    await settle(page);
    expect(await state(page)).toMatchObject({ plot: false, details: true, message: 'The server is away' });
    expect(errors).toEqual([]);
  });

  it('can leave the page and come back', async () => {
    const { page, errors } = await open(`<material-chart>${TABLE}</material-chart>`);
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => {
        const chart = document.querySelector('material-chart')!;
        const parent = chart.parentElement!;
        chart.remove();
        parent.append(chart);
      });
      await settle(page);
    }
    expect((await state(page)).plot).toBe(true);
    expect(errors).toEqual([]);
  });

  it('the chart and the table lead to the same place', async () => {
    const { page } = await open(`<material-chart style="display: block; width: 600px">${TABLE}</material-chart>`);
    await page.evaluate(() => {
      const log: unknown[] = [];
      (window as unknown as { log: unknown[] }).log = log;
      document.addEventListener('materialChartSelect', (e) => {
        log.push((e as CustomEvent).detail);
        if (document.body.dataset.stop) e.preventDefault();
      });
    });
    const log = () => page.evaluate(() => JSON.stringify((window as unknown as { log: unknown[] }).log.splice(0)));
    const hash = () => page.evaluate(() => { const h = location.hash; location.hash = ''; return h; });
    /** The tall bar is the first one: look for its colour from the left. */
    const bar = await page.evaluate(() => {
      const canvas = document.querySelector('material-chart')!.shadowRoot!.querySelector('canvas')!;
      const box = canvas.getBoundingClientRect();
      const ratio = canvas.width / box.width;
      const y = box.height / 2;
      const row = canvas.getContext('2d')!.getImageData(0, y * ratio, canvas.width, 1).data;
      for (let x = 0; x < canvas.width; x++) {
        if (row[x * 4] === 0x41 && row[x * 4 + 1] === 0x5f) return { x: box.x + x / ratio + 5, y: box.y + y };
      }
      return { x: 0, y: 0 };
    });
    expect(bar.x).toBeGreaterThan(0);
    await page.mouse.click(bar.x, bar.y);
    const draft = JSON.stringify([{ key: 'draft', series: 'n', value: 1200 }]);
    expect(await log()).toBe(draft);
    expect(await hash()).toBe('#draft');

    await page.evaluate(() => { document.querySelector('material-chart')!.shadowRoot!.querySelector('details')!.open = true; });
    await page.evaluate(() => document.querySelector<HTMLElement>('td a')!.focus());
    await page.keyboard.press('Enter');
    expect(await log()).toBe(draft);
    expect(await hash()).toBe('#draft');

    await page.evaluate(() => { document.body.dataset.stop = '1'; });
    await page.keyboard.press('Enter');
    await page.mouse.click(bar.x, bar.y);
    expect(JSON.parse(await log())).toHaveLength(2);
    expect(await hash()).toBe('');
  });
});
