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

// Real browser, not newSpecPage: material-transfer is formAssociated and
// posts repeated name/value pairs via ElementInternals.

const transferMarkup = `
  <form id="f">
    <material-transfer name="members" available-label="Available users" chosen-label="Team" size="4">
      <material-option value="1" label="Anna"></material-option>
      <material-option value="2" label="Robert" selected></material-option>
      <material-option value="3" label="Disabled" disabled></material-option>
    </material-transfer>
  </form>
`;

describe('material-transfer', () => {
  it('seeds chosen values from selected slotted options and posts repeated form entries', async () => {
    const page = await newE2EPage();
    await page.setContent(transferMarkup);
    const el = await page.find('material-transfer');

    expect(await el.callMethod('getValues')).toEqual(['2']);
    expect(await page.evaluate(() =>
      new FormData(document.getElementById('f') as HTMLFormElement).getAll('members'),
    )).toEqual(['2']);
    expect(await page.find('material-transfer >>> .listbox[aria-label="Available users"]')).not.toBeNull();
    expect(await page.find('material-transfer >>> .listbox[aria-label="Team"]')).not.toBeNull();
  });

  it('highlighting an available row and pressing choose-selected moves it and emits valueChange', async () => {
    const page = await newE2EPage();
    await page.setContent(transferMarkup);
    const el = await page.find('material-transfer');
    const change = await page.spyOnEvent('valueChange');
    const nativeChange = await page.spyOnEvent('change');
    const input = await page.spyOnEvent('input');

    const anna = await page.find('material-transfer >>> .listbox[aria-label="Available users"] .row');
    await anna.click();
    await page.waitForChanges();
    expect(anna.textContent).toContain('check');
    const choose = await page.find('material-transfer >>> .controls material-icon-button:nth-child(2) >>> button');
    await choose.click();
    await page.waitForChanges();

    expect(await el.callMethod('getValues')).toEqual(['1', '2']);
    expect(change).toHaveReceivedEventDetail({ values: ['1', '2'] });
    expect(nativeChange).toHaveReceivedEventTimes(1);
    expect(input).toHaveReceivedEventTimes(1);
    expect(await page.evaluate(() =>
      new FormData(document.getElementById('f') as HTMLFormElement).getAll('members'),
    )).toEqual(['1', '2']);
  });

  it('posts selected values under the current row name until cleared or disabled', async () => {
    const page = await newE2EPage();
    await page.setContent(transferMarkup);
    const el = await page.find('material-transfer');
    const values = () => page.evaluate(() => {
      const data = new FormData(document.getElementById('f') as HTMLFormElement);
      return [data.getAll('members'), data.getAll('rows-0-members')];
    });
    el.setAttribute('name', 'rows-0-members');
    await page.waitForChanges();
    expect(await values()).toEqual([[], ['2']]);
    el.setAttribute('disabled', '');
    await page.waitForChanges();
    expect(await values()).toEqual([[], []]);
    el.removeAttribute('disabled');
    await page.waitForChanges();
    expect(await values()).toEqual([[], ['2']]);
    const remove = await page.find('material-transfer >>> .controls material-icon-button:last-child >>> button');
    await remove.click();
    await page.waitForChanges();
    expect(await values()).toEqual([[], []]);
  });

  it('double-clicking a chosen row moves it back to available', async () => {
    const page = await newE2EPage();
    await page.setContent(transferMarkup);
    const el = await page.find('material-transfer');

    const chosen = await page.find('material-transfer >>> .listbox[aria-label="Team"] .row');
    await chosen.click({ clickCount: 2 });
    await page.waitForChanges();

    expect(await el.callMethod('getValues')).toEqual([]);
  });

  it('filter limits the visible side and move-all respects the active filter', async () => {
    const page = await newE2EPage();
    await page.setContent(transferMarkup);
    const el = await page.find('material-transfer');

    const availableFilter = await page.find('material-transfer >>> .panel:first-child input.search-input');
    await availableFilter.type('Anna');
    await page.waitForChanges();

    const chooseAll = await page.find('material-transfer >>> .controls material-icon-button:nth-child(1) >>> button');
    await chooseAll.click();
    await page.waitForChanges();

    expect(await el.callMethod('getValues')).toEqual(['1', '2']);
  });

  it('required empty transfer is invalid and becomes valid once a value is chosen', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <form id="f">
        <material-transfer name="members" label="Members" help-text="Select a member" required>
          <material-option value="1" label="Anna"></material-option>
        </material-transfer>
      </form>
    `);
    expect(await page.evaluate(() =>
      (document.getElementById('f') as HTMLFormElement).reportValidity(),
    )).toBe(false);
    await page.waitForChanges();
    const group = await page.find('material-transfer >>> .grid');
    expect((await page.find('material-transfer >>> [part="label"]')).textContent).toBe('Members *');
    expect(group.getAttribute('aria-label')).toBe('Members');
    expect(group.getAttribute('aria-invalid')).toBe('true');
    expect(group.getAttribute('aria-describedby')).toBe('description');
    const alert = await page.find('material-transfer >>> [role="alert"]');
    expect(alert.textContent).toBe('Please choose at least one option');

    const row = await page.find('material-transfer >>> .listbox[aria-label="Available"] .row');
    await row.click();
    await page.waitForChanges();
    const choose = await page.find('material-transfer >>> .controls material-icon-button:nth-child(2) >>> button');
    await choose.click();
    await page.waitForChanges();

    expect(await page.evaluate(() =>
      (document.getElementById('f') as HTMLFormElement).checkValidity(),
    )).toBe(true);
    expect(group.getAttribute('aria-invalid')).toBeNull();
    expect((await page.find('material-transfer >>> #description')).textContent).toBe('Select a member');
  });

  it('moves several rows with Shift+click and Enter, and only those in sight', async () => {
    const page = await newE2EPage();
    await page.setContent(`<material-transfer name="m">
      ${['Anna', 'Bert', 'Carl', 'Dora', 'Emil'].map((n, i) => `<material-option value="${i}">${n}</material-option>`).join('')}
    </material-transfer>`);
    const el = await page.find('material-transfer');
    const state = () => page.evaluate(() => {
      const root = document.querySelector('material-transfer')!.shadowRoot!;
      return Array.from(root.querySelectorAll('.listbox')).map((list) =>
        Array.from(list.querySelectorAll('[aria-selected=true] .row-label')).map((r) => r.textContent).join());
    });
    const row = (n: number) => page.evaluateHandle((n) =>
      document.querySelector('material-transfer')!.shadowRoot!.querySelectorAll('.listbox .row')[n], n) as any;
    await (await row(1)).click();
    await page.keyboard.down('Shift');
    await (await row(3)).click();
    await page.keyboard.up('Shift');
    await page.waitForChanges();
    expect(await state()).toEqual(['Bert,Carl,Dora', '']);

    const search = await page.find('material-transfer >>> .search-input');
    await search.focus();
    await page.keyboard.type('r'); // hides nobody of the three but Emil and Anna
    await page.keyboard.type('l'); // only Carl
    await page.waitForChanges();
    const choose = await page.find('material-transfer >>> .move-btn:nth-child(2)');
    await choose.click();
    await page.waitForChanges();
    expect(await el.callMethod('getValues')).toEqual(['2']);

    await search.press('Escape');
    await page.waitForChanges();
    expect(await search.getProperty('value')).toBe('');
    expect(await state()).toEqual(['Bert,Dora', '']);

    const list = await page.find('material-transfer >>> .listbox');
    await list.press('End');
    await page.waitForChanges();
    expect(list.getAttribute('aria-activedescendant')).toBe('available-opt-3');
    await list.press('Home');
    await list.press('Enter');
    await page.waitForChanges();
    expect(await el.callMethod('getValues')).toEqual(['1', '2', '3']);
    expect(await state()).toEqual(['', '']);
  });
});
