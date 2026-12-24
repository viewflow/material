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

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { newE2EPage } from '@stencil/core/testing';

// The e2e page always loads the lazy loader. The framework wrappers and the CDN
// file are made of the other build, dist/components, where the element on the
// page is the component itself and starts at once. What shows there only is
// tested here, on a page of its own.
const open = async (body: string, ...modules: string[]) => {
  const page = await (await newE2EPage() as any).browser().newPage();
  await page.setRequestInterception(true);
  page.on('request', (request: any) => {
    const { pathname } = new URL(request.url());
    const file = join('dist/components', pathname);
    if (pathname === '/') {
      // Module scripts run once the markup is parsed, which is the order the
      // README's quick start ends up with.
      const imports = modules.map((name) => `import './${name}.js';`).join('');
      request.respond({
        contentType: 'text/html',
        body: `<body>${body}<script type="module">${imports}</script></body>`,
      });
    } else if (existsSync(file)) {
      request.respond({ contentType: 'text/javascript', body: readFileSync(file, 'utf8') });
    } else {
      request.respond({ status: 404 });
    }
  });
  await page.goto('http://material.test/');
  return page;
};

describe('custom-elements build', () => {
  it('starts a component after the properties a framework sets right behind it', async () => {
    const cases: Record<string, object> = {
      'material-autocomplete': {},
      'material-button': { toggle: true, selected: true },
      'material-checkbox': { checked: true },
      'material-chip': { variant: 'filter', selected: true },
      'material-icon-button': { toggle: true, selected: true },
      'material-json-field': {},
      'material-radio-group': {},
      'material-rich-text': {},
      'material-search': {},
      'material-search-app-bar': {},
      'material-select': {},
      'material-slider': {},
      'material-switch': { checked: true },
      'material-textarea': {},
      'material-textfield': {},
    };
    const page = await open('<form></form>', ...Object.keys(cases));
    await page.evaluate((cases: Record<string, object>) => {
      const elements = Object.keys(cases).map((tag) => document.createElement(tag));
      document.querySelector('form')!.append(...elements);
      for (const el of elements) {
        Object.assign(el, { name: el.localName, value: '1' }, cases[el.localName]);
      }
    }, cases);
    await page.waitForFunction(() => !document.querySelector('form > :not(.hydrated)'));

    // A browser posts the value of a custom element under its `name` attribute.
    const posted = await page.evaluate((names: string[]) => {
      const fd = new FormData(document.querySelector('form')!);
      return names.map((name) => [name, fd.get(name)]);
    }, Object.keys(cases));
    await page.close();
    expect(posted).toEqual(Object.keys(cases).map((name) => [name, '1']));
  });

  it('submits the options marked `selected` in the markup', async () => {
    const page = await open(
      `<form>
        <material-select label="Country" name="country">
          <material-option value="us">United States</material-option>
          <material-option value="ca" selected>Canada</material-option>
        </material-select>
        <material-select label="Toppings" name="toppings" multiple>
          <material-option value="cheese" selected>Cheese</material-option>
          <material-option value="olives">Olives</material-option>
          <material-option value="onion" selected>Onion</material-option>
        </material-select>
      </form>`,
      'material-option', 'material-select');
    await page.waitForSelector('material-select[multiple].hydrated');

    const submitted = await page.evaluate(() => {
      const fd = new FormData(document.querySelector('form')!);
      return { country: fd.getAll('country'), toppings: fd.getAll('toppings') };
    });
    await page.close();
    expect(submitted).toEqual({ country: ['ca'], toppings: ['cheese', 'onion'] });
  });

  it('lets an input chip remove itself', async () => {
    const page = await open('<material-chip variant="input" label="A"></material-chip>', 'material-chip');
    await page.waitForSelector('material-chip.hydrated');
    const left = await page.evaluate(() => {
      const trailing = document.querySelector('material-chip')!.shadowRoot!.querySelector('.trailing-btn');
      (trailing as HTMLElement).click();
      return document.querySelectorAll('material-chip').length;
    });
    await page.close();
    expect(left).toBe(0);
  });
});
