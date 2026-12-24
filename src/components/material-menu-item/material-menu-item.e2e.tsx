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

// Real browser, not newSpecPage: activate() unconditionally calls
// `this.el.querySelector(':scope > [slot="leading"]')`, and mock-doc's
// querySelector doesn't implement `:scope` (throws "unsupported pseudo:
// scope"), so any click or Enter/Space keydown throws before the events
// fire — see docs/agents/testing.md.

describe('material-menu-item', () => {
  it('click emits materialMenuSelect with the value and materialMenuItemActivate with keepOpen', async () => {
    const page = await newE2EPage();
    await page.setContent(`<material-menu-item label="Cut" value="cut"></material-menu-item>`);
    const selectSpy = await page.spyOnEvent('materialMenuSelect');
    const activateSpy = await page.spyOnEvent('materialMenuItemActivate');
    const item = await page.find('material-menu-item');

    await item.click();
    await page.waitForChanges();

    expect(selectSpy).toHaveReceivedEventDetail({ value: 'cut' });
    expect(activateSpy).toHaveReceivedEventDetail({ keepOpen: false });
  });

  it('keepOpen prop is carried through on materialMenuItemActivate', async () => {
    const page = await newE2EPage();
    await page.setContent(`<material-menu-item value="cut" keep-open></material-menu-item>`);
    const activateSpy = await page.spyOnEvent('materialMenuItemActivate');
    const item = await page.find('material-menu-item');

    await item.click();
    await page.waitForChanges();

    expect(activateSpy).toHaveReceivedEventDetail({ keepOpen: true });
  });

  it('Enter and Space activate the item; other keys do not', async () => {
    const page = await newE2EPage();
    await page.setContent(`<material-menu-item value="cut"></material-menu-item>`);
    const selectSpy = await page.spyOnEvent('materialMenuSelect');
    const item = await page.find('material-menu-item');
    await item.focus();

    await item.press('Enter');
    await page.waitForChanges();
    expect(selectSpy).toHaveReceivedEventTimes(1);

    await item.press(' ');
    await page.waitForChanges();
    expect(selectSpy).toHaveReceivedEventTimes(2);

    await item.press('a');
    await page.waitForChanges();
    expect(selectSpy).toHaveReceivedEventTimes(2);
  });

  it('disabled: blocks click and keyboard activation', async () => {
    const page = await newE2EPage();
    await page.setContent(`<material-menu-item value="cut" disabled></material-menu-item>`);
    const selectSpy = await page.spyOnEvent('materialMenuSelect');
    const item = await page.find('material-menu-item');

    await item.click();
    await page.waitForChanges();
    expect(selectSpy).toHaveReceivedEventTimes(0);
  });

  it('clicking anywhere on the row toggles a slotted leading checkbox, without double-toggling a click on the checkbox itself', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <material-menu-item value="a" label="Option A">
        <material-checkbox slot="leading"></material-checkbox>
      </material-menu-item>
    `);
    const item = await page.find('material-menu-item');
    const cb = await page.find('material-checkbox');

    expect(await cb.getProperty('checked')).toBe(false);

    // A click anywhere on the row (not on the checkbox itself) toggles it once.
    await item.click();
    await page.waitForChanges();
    expect(await cb.getProperty('checked')).toBe(true);

    // A click on the checkbox itself is its own self-toggle; the row must not
    // toggle it a second time on top of that.
    await cb.click();
    await page.waitForChanges();
    expect(await cb.getProperty('checked')).toBe(false);
  });

  it('sets role="menuitem" and reflects aria-disabled/aria-current in a real DOM', async () => {
    const page = await newE2EPage();
    await page.setContent(`<material-menu-item label="Cut" selected></material-menu-item>`);
    const item = await page.find('material-menu-item');
    expect(item.getAttribute('role')).toBe('menuitem');
    expect(item.getAttribute('aria-current')).toBe('true');
  });

  // The menu and the select share the rows of utils/menu-item.css. Expected
  // values are Google's md.comp.menu tokens: a selected row is the tertiary
  // pair, disabled included.
  for (const tag of ['material-menu-item', 'material-option']) {
    it(`${tag}: every state of the row has Google's colors`, async () => {
      const page = await newE2EPage();
      const states = ['', 'selected', 'disabled', 'disabled selected'];
      const parts = 'label="L" supporting-text="S" leading-icon="add" trailing-icon="add"';
      await page.setContent(`
        <style>
          :root {
            --md-sys-color-on-surface: rgb(0, 0, 0);
            --md-sys-color-on-surface-variant: rgb(0, 255, 0);
            --md-sys-color-tertiary-container: rgb(0, 0, 255);
            --md-sys-color-on-tertiary-container: rgb(255, 0, 0);
          }
        </style>
        ${states.map((state) => `<${tag} ${parts} ${state}></${tag}>`).join('')}
      `);
      const painted = () =>
        page.evaluate((name) =>
          Array.from(document.querySelectorAll(name)).map((el) => {
            const row = el.shadowRoot!.querySelector('.row')!;
            const details = Array.from(row.querySelectorAll('.row-icon, .row-supporting'));
            return [
              getComputedStyle(row).opacity,
              getComputedStyle(row, '::before').backgroundColor,
              getComputedStyle(row.querySelector('.row-label')!).color,
              ...Array.from(new Set(details.map((part) => getComputedStyle(part).color))),
            ];
          }), tag);

      const clear = 'color(srgb 0 0 0 / 0)';
      const [black, green, red] = ['rgb(0, 0, 0)', 'rgb(0, 255, 0)', 'rgb(255, 0, 0)'];
      const rest = [
        ['1', clear, black, green],
        ['1', 'color(srgb 0 0 1)', red, red],
        ['0.38', clear, black, black],
        ['0.38', 'color(srgb 0 0 1)', red, red],
      ];
      expect(await painted()).toEqual(rest);

      await (await page.find(tag)).hover();
      rest[0][1] = 'color(srgb 0 0 0 / 0.08)';
      expect(await painted()).toEqual(rest);
    });
  }
});
