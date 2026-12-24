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

import { newE2EPage, E2EPage } from '@stencil/core/testing';

// Real browser: the wave is an element that lives for as long as the press
// and its animations do.

const HEAD = `
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box }
    body { display: grid; grid-template-columns: repeat(4, 200px); gap: 8px; align-items: start }
  </style>`;

const CONTROLS = `
  <material-button>Button</material-button>
  <material-icon-button icon="add" aria-label="Add"></material-icon-button>
  <material-fab icon="add" aria-label="Add"></material-fab>
  <material-chip label="Chip"></material-chip>
  <material-checkbox aria-label="Checkbox"></material-checkbox>
  <material-radio aria-label="Radio"></material-radio>
  <material-switch aria-label="Switch"></material-switch>
  <material-card headline="Card" href="#card"></material-card>
  <material-carousel-item headline="Slide" href="#slide" style="height: 100px"></material-carousel-item>
  <material-list-item headline="List item" href="#item"></material-list-item>
  <material-menu-item headline="Menu item"></material-menu-item>
  <material-navigation-item icon="home" label="Navigation item"></material-navigation-item>
  <material-navigation-group icon="home" label="Navigation group"></material-navigation-group>
  <material-tabs><material-tab label="Tab"></material-tab></material-tabs>
  <material-tree><material-tree-item label="Tree item"></material-tree-item></material-tree>
  <material-pagination page="2" pages="3"></material-pagination>
  <material-split-button label="Split button"></material-split-button>
  <material-calendar value="2026-05-05"></material-calendar>`;

/** How many waves there are in the whole page, shadow trees included. */
const waves = (page: E2EPage) =>
  page.evaluate(() => {
    const count = (root: ParentNode): number =>
      root.querySelectorAll('.md-ripple > *').length +
      Array.from(root.querySelectorAll('*'))
        .reduce((sum, el) => sum + (el.shadowRoot ? count(el.shadowRoot) : 0), 0);
    return count(document);
  });

/** The middle of the first control in a component. */
const middle = (page: E2EPage, tag: string) =>
  page.evaluate((name) => {
    const find = (root: ParentNode): Element | undefined => {
      const own = root.querySelector('[data-ripple]');
      if (own) return own;
      for (const el of Array.from(root.querySelectorAll('*'))) {
        const inner = el.shadowRoot && find(el.shadowRoot);
        if (inner) return inner;
      }
      return undefined;
    };
    const el = document.querySelector(name)!;
    const box = find(el.shadowRoot ?? el)!.getBoundingClientRect();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  }, tag);

const press = async (page: E2EPage, tag: string) => {
  const { x, y } = await middle(page, tag);
  await page.mouse.move(x, y);
  await page.mouse.down();
};

describe('ripple', () => {
  it('a press shows a wave on every control, the release takes it away', async () => {
    const page = await newE2EPage();
    await page.setContent(HEAD + CONTROLS);
    const without: string[] = [];
    for (const [tag] of CONTROLS.matchAll(/(?<=^  <)[\w-]+/gm)) {
      // The tab and the tree item carry the wave, not what holds them.
      const name = { 'material-tabs': 'material-tab', 'material-tree': 'material-tree-item' }[tag] ?? tag;
      await press(page, name);
      if ((await waves(page)) === 0) without.push(name);
      await page.mouse.up();
    }
    expect(without).toEqual([]);

    // At least 225ms on show, then 375ms of fading.
    await new Promise((r) => setTimeout(r, 800));
    expect(await waves(page)).toBe(0);
  });

  it('still works after the control has been moved in the document', async () => {
    const page = await newE2EPage();
    await page.setContent(`${HEAD}<material-button>Save</material-button><main></main>`);
    await page.evaluate(() =>
      document.querySelector('main')!.append(document.querySelector('material-button')!));
    await press(page, 'material-button');
    expect(await waves(page)).toBe(1);
  });

  it('holds until the release', async () => {
    const page = await newE2EPage();
    await page.setContent(`${HEAD}<material-button>Save</material-button>`);
    await press(page, 'material-button');
    await new Promise((r) => setTimeout(r, 700));
    expect(await waves(page)).toBe(1);
  });

  it('a press on slotted content counts for the control around it', async () => {
    const page = await newE2EPage();
    await page.setContent(`${HEAD}
      <material-card href="#card"><p slot="headline">Headline</p></material-card>`);
    const box = await (await page.$('p'))!.boundingBox();
    await page.mouse.move(box!.x + 5, box!.y + 5);
    await page.mouse.down();
    expect(await waves(page)).toBe(1);
  });

  it('a click from the keyboard shows one too', async () => {
    const page = await newE2EPage();
    await page.setContent(`${HEAD}<material-button>Save</material-button>`);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    expect(await waves(page)).toBe(1);
  });

  it('a tap shows one, even if it is shorter than the wait for a scroll', async () => {
    const page = await newE2EPage();
    await page.setContent(`${HEAD}<material-button>Save</material-button>`);
    const { x, y } = await middle(page, 'material-button');
    await page.touchscreen.tap(x, y);
    expect(await waves(page)).toBe(1);
  });

  it('nothing on a disabled control', async () => {
    const page = await newE2EPage();
    await page.setContent(`${HEAD}
      <material-button disabled>Save</material-button>
      <material-list-item headline="Item" href="#item" disabled></material-list-item>`);
    await press(page, 'material-button');
    await page.mouse.up();
    await press(page, 'material-list-item');
    expect(await waves(page)).toBe(0);
  });
});
