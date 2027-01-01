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

// Real browser coverage for activation/selectable-list behavior: activation
// inspects direct slotted children with :scope, which mock-doc cannot parse.

describe('material-list-item', () => {
  it('click and Enter emit materialListItemActivate with the item value', async () => {
    const page = await newE2EPage();
    await page.setContent(`<material-list-item value="orders" label="Orders"></material-list-item>`);
    const activate = await page.spyOnEvent('materialListItemActivate');

    const item = await page.find('material-list-item');
    await item.click();
    await page.waitForChanges();
    await page.evaluate(() => {
      document.querySelector('material-list-item')!.dispatchEvent(new KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
      }));
    });
    await page.waitForChanges();

    expect(activate).toHaveReceivedEventTimes(2);
    expect(activate.events[0].detail).toEqual({ value: 'orders' });
    expect(activate.events[1].detail).toEqual({ value: 'orders' });
  });

  it('href item emits activation while preserving the anchor href', async () => {
    const page = await newE2EPage();
    await page.setContent(`<material-list-item href="/orders/" value="orders" label="Orders"></material-list-item>`);
    const activate = await page.spyOnEvent('materialListItemActivate');

    const anchor = await page.find('material-list-item >>> a.link');
    expect(anchor.getAttribute('href')).toBe('/orders/');
    await (await page.find('material-list-item')).click();
    await page.waitForChanges();

    expect(activate).toHaveReceivedEventDetail({ value: 'orders' });
  });

  it('an action is in the item, beside its link, and does not activate it', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <material-list>
        <material-list-item href="#cities" value="cities" label="Cities">
          <material-icon-button slot="action" icon="add" aria-label="Add city"></material-icon-button>
        </material-list-item>
      </material-list>
    `);
    const activate = await page.spyOnEvent('materialListItemActivate');
    const button = await page.find('material-icon-button');
    const places = await page.$eval('material-list-item', (item) => {
      const link = item.shadowRoot!.querySelector('a')!;
      const action = item.querySelector('material-icon-button')!;
      return {
        inLink: link.contains(action.assignedSlot),
        beside: link.getBoundingClientRect().right <= action.getBoundingClientRect().left,
      };
    });
    expect(places).toEqual({ inLink: false, beside: true });
    await button.click();
    await button.press('Enter');
    await page.waitForChanges();
    expect(activate).toHaveReceivedEventTimes(0);
    expect(await page.evaluate(() => location.hash)).toBe('');
    await (await page.find('material-list-item >>> a')).click();
    await page.waitForChanges();
    expect(activate).toHaveReceivedEventTimes(1);
  });

  it('inside a selectable material-list it exposes option semantics', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <material-list selection="multi">
        <material-list-item selected value="orders" label="Orders"></material-list-item>
      </material-list>
    `);
    const item = await page.find('material-list-item');
    expect(item.getAttribute('role')).toBe('option');
    expect(item.getAttribute('aria-selected')).toBe('true');
  });

  // Text and icons are Google's md.comp.list.list-item.disabled.* tokens; the
  // selected container is the 10% Google's state pictures draw (see the CSS).
  it('disabled: content is on-surface at 38%, a selected row drops its hue, a disabled control is dimmed once', async () => {
    const page = await newE2EPage();
    const text = 'overline="O" label="L" supporting-text="S" trailing-text="T" leading-icon="add" trailing-icon="add"';
    await page.setContent(`
      <style>:root { --md-sys-color-on-surface: rgb(0, 0, 0); }</style>
      <material-list>
        <material-list-item ${text} disabled></material-list-item>
        <material-list-item ${text} disabled selected></material-list-item>
        <material-list-item ${text} disabled active></material-list-item>
      </material-list>
      <material-list segmented><material-list-item ${text} disabled selected></material-list-item></material-list>
      <material-list>
        <material-list-item id="slots" label="L" disabled>
          <img slot="leading" alt=""><material-checkbox slot="trailing" disabled></material-checkbox>
        </material-list-item>
      </material-list>
    `);

    const rows = await page.evaluate(() =>
      Array.from(document.querySelectorAll('material-list-item:not(#slots)')).map((el) => {
        const row = el.shadowRoot!.querySelector('.row')!;
        const parts = ['[name="leading"] .icon', '.overline', '.label', '.supporting-text', '.trailing-text', '[name="trailing"] .icon'];
        // What the eye gets: the part's color through every opacity up to the row.
        const seen = parts.map((selector) => {
          let node: Element | null = row.querySelector(selector);
          const color = getComputedStyle(node!).color;
          let opacity = 1;
          for (; node; node = node.parentElement) opacity *= Number(getComputedStyle(node).opacity);
          return `${color} @ ${opacity}`;
        });
        return { seen: Array.from(new Set(seen)), container: getComputedStyle(row).backgroundColor };
      }),
    );
    const content = ['rgb(0, 0, 0) @ 0.38'];
    const container = 'color(srgb 0 0 0 / 0.1)';
    expect(rows).toEqual([
      { seen: content, container: 'color(srgb 0 0 0 / 0)' },
      { seen: content, container },
      { seen: content, container },
      { seen: content, container },
    ]);

    const slotted = await page.evaluate(() =>
      ['img', 'material-checkbox'].map((tag) => getComputedStyle(document.querySelector(`#slots > ${tag}`)!).opacity),
    );
    expect(slotted).toEqual(['0.38', '1']);
  });

  it('with href the link has the focus, the keys of the list, and the role', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <material-list>
        <material-list-item label="One" href="#one"></material-list-item>
        <material-list-item label="Two" href="#two" active></material-list-item>
        <material-list-item label="Off" href="#off" disabled></material-list-item>
        <material-list-item label="Plain"></material-list-item>
      </material-list>
      <input>`);
    const activated = await page.spyOnEvent('materialListItemActivate');
    const focused = async () => {
      const tree = await (page as any).accessibility.snapshot({ interestingOnly: false });
      const find = (node: any): any => node.focused && node.role !== 'RootWebArea' ? node
        : (node.children ?? []).map(find).find(Boolean);
      const { role, name } = find(tree);
      return [role, name];
    };
    await page.keyboard.press('Tab');
    expect(await focused()).toEqual(['link', 'Two']); // the active one
    expect(await page.$eval('[active]', (el) => [
      el.getAttribute('role'), el.hasAttribute('tabindex'), el.shadowRoot!.activeElement!.getAttribute('aria-current'),
    ])).toEqual(['listitem', false, 'true']);
    await page.keyboard.press('Home');
    expect(await focused()).toEqual(['link', 'One']);
    await page.keyboard.press('Enter');
    await page.waitForChanges();
    expect(await page.evaluate(() => location.hash)).toBe('#one');
    expect(activated).toHaveReceivedEventTimes(1);
    await page.keyboard.press('ArrowUp');
    expect(await focused()).toEqual(['listitem', 'Plain']);
    await page.keyboard.press('ArrowDown');
    await page.waitForChanges();
    await page.keyboard.press('Tab'); // one stop for the whole list
    expect(await page.evaluate(() => document.activeElement!.localName)).toBe('input');
  });
});
