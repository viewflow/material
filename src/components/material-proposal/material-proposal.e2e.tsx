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

import { E2EPage, newE2EPage } from '@stencil/core/testing';

const open = async (attrs = '') => {
  const page = await newE2EPage();
  await page.setContent(`<material-proposal proposal-id="p1" label="Send for review?" ${attrs}></material-proposal>`);
  return page;
};

const buttons = (page: E2EPage) => page.evaluate(() =>
  Array.from(document.querySelector('material-proposal')!.shadowRoot!.querySelectorAll('material-button')).map((b) => b.label));

describe('material-proposal', () => {
  it('asks once, and success is not said before it is known', async () => {
    const page = await open('approve-label="Send"');
    const el = await page.find('material-proposal');
    const approved = await page.spyOnEvent('materialProposalApprove');
    const declined = await page.spyOnEvent('materialProposalDecline');
    const status = () => page.evaluate(() =>
      document.querySelector('material-proposal')!.shadowRoot!.querySelector('[role=status]')!.textContent);
    expect(await buttons(page)).toEqual(['Decline', 'Send']);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.waitForChanges();
    await page.keyboard.down('Shift');
    await page.keyboard.press('Tab');
    await page.keyboard.up('Shift');
    await page.keyboard.press('Enter');
    expect(approved).toHaveReceivedEventTimes(1);
    expect(approved).toHaveReceivedEventDetail({ id: 'p1' });
    expect(declined).not.toHaveReceivedEvent();
    expect(await status()).toBe('');

    el.setProperty('status', 'running');
    await page.waitForChanges();
    expect(await buttons(page)).toEqual([]);
    expect(await status()).toBe('In progress…');
    expect(await page.evaluate(() => document.activeElement!.shadowRoot!.activeElement!.className)).toBe('card');
    el.setProperty('statusText', 'Sent to Maria');
    el.setProperty('status', 'completed');
    await page.waitForChanges();
    expect(await status()).toBe('Sent to Maria');
  });

  it.each([
    ['proposed', '', []],
    ['awaiting', '', ['Decline', 'Approve']],
    ['declined', '', []],
    ['expired', '', []],
    ['failed', '', []],
    ['failed', 'retryable', ['Try again']],
  ])('has the right buttons when it is %s %s', async (status, attrs, expected) => {
    expect(await buttons(await open(`status="${status}" ${attrs}`))).toEqual(expected);
  });

  it('shows the parameters as text', async () => {
    const page = await open();
    (await page.find('material-proposal')).setProperty('parameters', [{ label: 'Order', value: '<b>PO</b>' }]);
    await page.waitForChanges();
    expect(await page.evaluate(() => document.querySelector('material-proposal')!.shadowRoot!.querySelector('dl')!.textContent))
      .toBe('Order<b>PO</b>');
  });
});
