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

const BLOCKED = '{"weekdays":[0,6],"dates":{"2027-01-01":"New Year"},"reason":"Closed"}';

const day = (page: E2EPage, tag: string, iso: string) => page.evaluate((t, i) => {
  const calendars = Array.from(document.querySelectorAll(`${t} material-calendar`));
  const calendar = calendars.find((c) => c.getClientRects().length)!;
  const button = calendar.shadowRoot!.querySelector<HTMLButtonElement>(`[data-iso="${i}"]`)!;
  button.click();
  return [button.getAttribute('aria-disabled'), button.title];
}, tag, iso);

const settle = async (page: E2EPage) => {
  await page.waitForChanges();
  await new Promise((r) => setTimeout(r, 60));
};

describe('blocked dates', () => {
  it('the calendar names the reason, can be walked through and picks no such day', async () => {
    const page = await newE2EPage();
    await page.setContent(`<material-calendar locale="en-US" value="2026-12-31" blocked='${BLOCKED}'></material-calendar>`);
    const picked = await page.spyOnEvent('dateSelect');
    await (await page.find('material-calendar >>> [data-iso="2026-12-31"]')).focus();
    const focused = () => page.evaluate(() => document.activeElement!.shadowRoot!.activeElement!.getAttribute('aria-label'));
    await page.keyboard.press('ArrowRight');
    await settle(page);
    expect(await focused()).toMatch(/January 1, 2027.*, New Year$/);
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowRight');
    await settle(page);
    expect(await focused()).toMatch(/Closed$/);
    await page.keyboard.press('Space');
    expect(picked).not.toHaveReceivedEvent();
    for (let i = 0; i < 2; i++) await page.keyboard.press('ArrowRight');
    await settle(page);
    await page.keyboard.press('Enter');
    expect(picked).toHaveReceivedEventDetail({ value: '2027-01-04' });
  });

  it('a month without a free day can be reached and left with the keyboard', async () => {
    const page = await newE2EPage();
    await page.setContent(`<material-calendar locale="en-US" value="2027-01-29" blocked='{"weekdays":[0,1,2,3,4,5,6]}'></material-calendar>`);
    await (await page.find('material-calendar >>> [data-iso="2027-01-29"]')).focus();
    for (const [key, iso] of [['PageDown', '2027-02-28'], ['PageDown', '2027-03-28'], ['PageUp', '2027-02-28']]) {
      await page.keyboard.press(key as 'PageDown');
      await settle(page);
      expect(await page.evaluate(() => (document.activeElement!.shadowRoot!.activeElement as HTMLElement).dataset.iso)).toBe(iso);
    }
  });

  it.each([
    ['material-date-field', '2027-01-01', '2027-01-04', '2027-01-04'],
    ['material-datetime-field', '2027-01-01 10:00', '2027-01-04 10:00', '2027-01-04T10:00'],
  ])('%s checks what is typed', async (tag, wrong, right, iso) => {
    const page = await newE2EPage();
    await page.setContent(`<form><${tag} name="d" mode="24" blocked='${BLOCKED}'></${tag}></form>`);
    await page.evaluate(() => document.forms[0].addEventListener('submit', (e) => e.preventDefault()));
    const value = () => page.evaluate((t) => (document.querySelector(t) as unknown as { value: string }).value, tag);
    const type = async (text: string) => {
      await page.evaluate((t) => {
        const input = document.querySelector(`${t} material-textfield`)!.shadowRoot!.querySelector('input')!;
        input.focus();
        input.select();
      }, tag);
      await page.keyboard.type(text);
      await page.keyboard.press('Enter');
      await settle(page);
    };
    await type(wrong);
    expect(await value()).toBe('');
    expect(await page.evaluate((t) =>
      document.querySelector(`${t} material-textfield`)!.shadowRoot!.querySelector('#description')!.textContent, tag))
      .toMatch(/2027.*: New Year$/);
    await type(right);
    expect(await value()).toBe(iso);
  });
});

describe('material-date-range-field', () => {
  const PRESETS = JSON.stringify([
    { label: 'Last quarter', start: '2026-10-01', end: '2026-12-31' },
    { label: 'February', start: '2028-02-01', end: '2028-02-29' },
    { label: 'Too early', start: '2020-01-01', end: '2020-03-31' },
    { label: 'Wrong', start: '2027-02-01', end: '2027-02-30' },
  ]);
  const open = async (attrs = '') => {
    const page = await newE2EPage();
    await page.setContent(`<form><material-date-range-field start-name="from" end-name="to" min="2026-01-01"
      format="%Y-%m-%d" blocked='${BLOCKED}' presets='${PRESETS}' ${attrs}></material-date-range-field></form>`);
    const press = async (label: string) => {
      await page.evaluate((l) => Array.from(document.querySelectorAll<HTMLElement & { label: string }>('material-date-range-field material-button'))
        .find((b) => b.label === l)!.click(), label);
      await settle(page);
    };
    return {
      page,
      press,
      show: async () => {
        await page.evaluate(() => document.querySelector<HTMLElement>('material-date-range-field material-icon-button')!.click());
        await settle(page);
        await new Promise((r) => setTimeout(r, 300));
      },
      posted: () => page.evaluate(() => ['from', 'to'].map((n) => new FormData(document.forms[0]).get(n)).join(' ')),
      isOpen: () => page.evaluate(() => !!document.querySelector('material-date-range-field material-dialog')!.shadowRoot!.querySelector('dialog')!.open),
    };
  };

  it('a period waits for OK, Cancel forgets it, a reset brings the first one back', async () => {
    const t = await open('start-value="2026-03-02" end-value="2026-03-03"');
    await t.show();
    expect(await t.page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement & { label: string; disabled: boolean }>('.md-date-presets material-button'))
      .map((b) => b.label + (b.disabled ? ' off' : '')))).toEqual(['Last quarter', 'February', 'Too early off']);
    await t.press('Last quarter');
    expect(await t.posted()).toBe('2026-03-02 2026-03-03');
    await t.press('Cancel');
    expect(await t.posted()).toBe('2026-03-02 2026-03-03');
    await t.show();
    await t.press('February');
    await t.press('OK');
    await new Promise((r) => setTimeout(r, 400)); // the dialog closes with an animation
    expect(await t.isOpen()).toBe(false);
    expect(await t.posted()).toBe('2028-02-01 2028-02-29');
    await t.page.evaluate(() => document.forms[0].reset());
    await settle(t.page);
    expect(await t.posted()).toBe('2026-03-02 2026-03-03');
  });

  it('goes over blocked days, but does not start or end there', async () => {
    const t = await open('start-value="2026-12-31" end-value=""');
    await t.show();
    expect(await day(t.page, 'material-date-range-field', '2027-01-01')).toEqual(['true', 'New Year']);
    await day(t.page, 'material-date-range-field', '2027-01-01');
    await settle(t.page);
    await t.page.evaluate(() => { document.querySelector('material-calendar')!.displayMonth = '2027-01'; });
    await settle(t.page);
    await day(t.page, 'material-date-range-field', '2027-01-05');
    await settle(t.page);
    await t.press('OK');
    expect(await t.posted()).toBe('2026-12-31 2027-01-05');
  });

  it('an old range on a blocked day is not taken again', async () => {
    const t = await open('start-value="2027-01-01" end-value="2027-01-05"');
    await t.show();
    await t.press('OK');
    expect(await t.isOpen()).toBe(true);
    expect(await t.page.evaluate(() => document.querySelector('.md-picker-error')!.textContent)).toBe('2027-01-01: New Year');
  });
});
