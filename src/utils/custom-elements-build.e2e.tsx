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

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { newE2EPage } from '@stencil/core/testing';

// The e2e page always loads the lazy loader. The framework wrappers and the CDN
// file are made of the other build, dist/components, where the element on the
// page is the component itself and starts at once. What shows there only is
// tested here, on a page of its own, which has the strictest policy a site can
// have: only what bears the nonce, and no HTML from strings.
const policy = "default-src 'none'; script-src 'self' 'nonce-page'; style-src 'nonce-page'; require-trusted-types-for 'script'; trusted-types test";
const theme = ['system', 'light'].map((name) => readFileSync(`src/theme/${name}.css`, 'utf8')).join('');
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
        headers: { 'Content-Security-Policy': policy },
        body: `<html class="light"><head><style nonce="page">${theme}</style></head>` +
          `<body>${body}<script type="module" nonce="page">${imports}</script></body></html>`,
      });
    } else if (existsSync(file)) {
      request.respond({ contentType: 'text/javascript', body: readFileSync(file, 'utf8') });
    } else {
      request.respond({ status: 404 });
    }
  });
  // Among others, of members that have the name of one of HTMLElement's: here
  // the component inherits them.
  const errors: string[] = [];
  page.on('console', (message: any) => message.type() === 'error' && errors.push(message.text()));
  // What starts to move, in the shadow roots too.
  const moves: string[] = [];
  const client = await page.target().createCDPSession();
  client.on('Animation.animationStarted', ({ animation }: any) => moves.push(animation.name));
  await client.send('Animation.enable');
  await page.goto('http://material.test/');
  return Object.assign(page, { errors, moves });
};

describe('custom-elements build', () => {
  it('needs nothing that a strict Content Security Policy forbids', async () => {
    const tags = readdirSync('dist/components').filter((file) => /^material-[\w-]+\.js$/.test(file)).map((file) => file.slice(0, -3));
    // The masked field can't do without a mask, the others don't mind it
    const page = await open(tags.map((tag) => `<${tag} mask="#"></${tag}>`).join(''), ...tags);
    await page.waitForFunction(() => document.querySelector('.dz-area'));
    expect(tags.length).toBeGreaterThan(60);
    expect(page.errors).toEqual([]);
    // Without a shadow root the styles are the document's
    expect(await page.$eval('.dz-area', (el: Element) => getComputedStyle(el).borderTopStyle)).toBe('dashed');
  });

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

  it('moves nothing by itself when a page loads or gets new content', async () => {
    const html = `
      <material-navigation-rail expanded label="Site">
        <material-navigation-item icon="home" label="Home" active></material-navigation-item>
        <material-navigation-group icon="folder" label="Files" open>
          <material-navigation-item label="Mine"></material-navigation-item>
        </material-navigation-group>
      </material-navigation-rail>
      <material-tabs value="b">
        <material-tab value="a" label="A"></material-tab>
        <material-tab value="b" label="B"></material-tab>
      </material-tabs>
      <material-menu><material-menu-item label="One"></material-menu-item></material-menu>
      <material-select label="Country">
        <material-option value="us">United States</material-option>
      </material-select>`;
    const page = await open(html,
      'material-menu', 'material-menu-item', 'material-navigation-group', 'material-navigation-item',
      'material-navigation-rail', 'material-option', 'material-select', 'material-tab', 'material-tabs');
    // The browser reports late but in order: what has started before the marker
    // is in the list when the marker is.
    const moves = async () => {
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(done)));
      await page.evaluate(() => document.body.animate({ opacity: [1, 1] }, { id: 'marker', duration: 1 }).finished.then(() => {}));
      while (!page.moves.includes('marker')) await new Promise((done) => setTimeout(done, 10));
      return page.moves.splice(0).slice(0, -1).sort();
    };
    await page.waitForFunction(() => !document.querySelector('body > :not(script, .hydrated)'));
    const onLoad = await moves();

    await page.evaluate(async (html: string) => {
      const own = (window as any).trustedTypes.createPolicy('test', { createHTML: (text: string) => text });
      document.body.insertAdjacentHTML('beforeend', own.createHTML(html));
      // Scripts ask for a size at any time, and the browser takes what it
      // computes for it as the look to start from.
      for (let i = 0; i < 20; i++) {
        document.body.getBoundingClientRect();
        await null;
      }
    }, html);
    const onInsert = await moves();

    // What the user does still shows.
    await page.$eval('material-menu', (el: any) => el.show());
    await moves();
    await page.$eval('material-menu', (el: any) => el.hide());
    const onClose = await moves();
    await page.$eval('material-navigation-rail', (el: any) => { el.expanded = false; });
    await moves();
    await page.$eval('material-navigation-rail', (el: any) => { el.expanded = true; });
    const onExpand = await moves();

    await page.close();
    expect(page.errors).toEqual([]);
    expect({ onLoad, onInsert }).toEqual({ onLoad: [], onInsert: [] });
    expect(onClose).toEqual(['display', 'opacity', 'overlay']);
    expect(onExpand).toEqual(expect.arrayContaining(['md-navigation-label', 'md-rail-title', 'width']));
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
