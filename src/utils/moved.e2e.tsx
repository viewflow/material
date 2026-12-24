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

// Frameworks and scripts move elements around: an element is disconnected and
// connected again, but loads only once. What it listens to has to survive that.

describe('a component that has been moved in the document', () => {
  /** A page with the component already moved from the body into <main>. */
  const moved = async (html: string, tag: string) => {
    const page = await newE2EPage();
    await page.setViewport({ width: 900, height: 600 });
    await page.setContent(`${html}<main></main>`);
    await page.evaluate((name) =>
      document.querySelector('main')!.append(document.querySelector(name)!), tag);
    await page.waitForChanges();
    return page;
  };

  const checks: [string, string][] = [
    ['material-checkbox', '<material-checkbox id="c"></material-checkbox>'],
    ['material-switch', '<material-switch id="c"></material-switch>'],
    ['material-radio-group', '<material-radio-group><material-radio id="c" value="1"></material-radio></material-radio-group>'],
  ];
  for (const [tag, html] of checks) {
    it(`${tag} still answers to its label`, async () => {
      const page = await moved(`<label for="c">Label</label>${html}`, tag);
      await page.click('label');
      await page.waitForChanges();
      expect(await (await page.find('#c')).getProperty('checked')).toBe(true);
    });
  }

  for (const tag of ['material-textfield', 'material-textarea', 'material-select']) {
    it(`${tag} still gets the focus from its label`, async () => {
      const page = await moved(`<label for="c">Label</label><${tag} id="c"></${tag}>`, tag);
      await page.click('label');
      expect(await page.evaluate(() => document.activeElement!.id)).toBe('c');
    });
  }

  const adaptive: [string, string, string, string][] = [
    ['material-navigation-bar', 'orientation="auto"', 'data-orientation="horizontal"', 'data-orientation="vertical"'],
    ['material-navigation-rail', 'modality="auto"', '', 'data-modal'],
    ['material-side-sheet', 'variant="adaptive"', 'data-effective-variant="standard"', 'data-effective-variant="modal"'],
    ['material-dialog', 'variant="adaptive"', '', ''],
  ];
  for (const [tag, attrs, wide, narrow] of adaptive) {
    it(`${tag} still adapts to the window`, async () => {
      const page = await moved(`<${tag} ${attrs}></${tag}>`, tag);
      const looks = (attr: string, className: string) =>
        page.evaluate((name, a, c) => {
          const el = document.querySelector(name)!;
          return a ? el.matches(`[${a}]`) : !!el.shadowRoot!.querySelector(c);
        }, tag, attr, className);
      if (wide) expect(await looks(wide, '')).toBe(true);
      await page.setViewport({ width: 500, height: 600 });
      await page.waitForChanges();
      expect(await looks(narrow, '.dlg--full-screen')).toBe(true);
    });
  }

  it('material-carousel still moves its pictures as it scrolls', async () => {
    const item = '<material-carousel-item headline="Slide" style="width: 300px; height: 100px"></material-carousel-item>';
    const page = await moved(`<material-carousel snap="none">${item.repeat(5)}</material-carousel>`, 'material-carousel');
    const parallax = () =>
      page.$eval('material-carousel-item', (el) => (el as HTMLElement).style.getPropertyValue('--parallax'));
    const before = await parallax();
    await page.$eval('material-carousel', (el) =>
      el.shadowRoot!.querySelector('[part="scroller"]')!.scrollTo(400, 0));
    await page.waitForChanges();
    expect(await parallax()).not.toBe(before);
  });

  it('material-rich-text still shows the style under the cursor', async () => {
    const page = await moved('<material-rich-text value="<p><b>Bold</b></p>"></material-rich-text>', 'material-rich-text');
    await page.click('material-rich-text >>> [contenteditable] b');
    await page.waitForChanges();
    const pressed = await page.$eval('material-rich-text', (el) =>
      Array.from(el.shadowRoot!.querySelectorAll('[aria-pressed="true"]'), (b) => b.getAttribute('aria-label')));
    expect(pressed).toEqual(['Bold']);
  });
});
