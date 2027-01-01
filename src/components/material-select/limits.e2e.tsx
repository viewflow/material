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

const NAMES = ['Ann', 'Bob', 'Cho', 'Dan', 'Eve', 'Fay'];
const options = (disabled = '') => NAMES
  .map((n) => `<material-option value="${n}" ${n === disabled ? 'disabled' : ''}>${n}</material-option>`).join('');

describe.each(['material-select', 'material-autocomplete'])('%s: limits', (tag) => {
  const open = async (attrs: string, values: string[], disabled = '') => {
    const page = await newE2EPage();
    await page.setContent(`<form><${tag} name="who" label="Reviewers" multiple ${attrs}>${options(disabled)}</${tag}></form>`);
    type Field = HTMLElement & { values: string[] };
    await page.evaluate((t, v) => { (document.querySelector(t) as Field).values = v; }, tag, values);
    await page.waitForChanges();
    const $ = <T,>(fn: string, arg?: string): Promise<T> => page.evaluate((t, f, a) => {
      const host = document.querySelector(t) as Field;
      const root = host.shadowRoot!;
      const rows = (t === 'material-select'
        ? Array.from(host.querySelectorAll('material-option'))
        : Array.from(root.querySelectorAll('[role="option"]'))) as HTMLElement[];
      const chips = Array.from(root.querySelectorAll('.chip'));
      switch (f) {
        case 'posted': return new FormData(document.forms[0]).getAll('who');
        case 'chips': return chips.map((c) => c.textContent);
        case 'more': return (({ ariaExpanded, ariaLabel }) => [ariaExpanded, ariaLabel])(root.querySelector('.chip-more')!);
        case 'focusMore': return root.querySelector<HTMLElement>('.chip-more')!.focus();
        case 'focused': return root.activeElement!.className;
        case 'focusInput': return root.getElementById('input')!.focus();
        case 'pick': return rows.find((r) => r.textContent!.includes(a!))!.click();
        case 'off': return rows.filter((r) => r.getAttribute('aria-disabled') === 'true').map((r) => r.textContent!.slice(-3));
        case 'text': return root.querySelector('#description')?.textContent ?? '';
        default: return root.querySelector('.md-popup, material-menu')!.matches(':popover-open, [open]');
      }
    }, tag, fn, arg) as Promise<T>;
    return { page, $ };
  };

  it('explains the limit, refuses one more and lets one go', async () => {
    const { page, $ } = await open('max-items="3" help-text="Who checks it"', ['Ann', 'Bob'], 'Fay');
    await $('focusInput');
    await page.keyboard.press('ArrowDown');
    await page.waitForChanges();
    expect(await $('off')).toEqual(['Fay']);
    await $('pick', 'Cho');
    await page.waitForChanges();
    expect(await $('off')).toEqual(['Dan', 'Eve', 'Fay']);
    expect(await $('text')).toBe('Who checks it · No more than 3 can be selected');
    await $('pick', 'Dan');
    await page.waitForChanges();
    expect(await $('posted')).toEqual(['Ann', 'Bob', 'Cho']);
    await $('pick', 'Ann');
    await page.waitForChanges();
    expect(await $('posted')).toEqual(['Bob', 'Cho']);
    expect(await $('off')).toEqual(['Fay']);
    expect(await $('text')).toBe('Who checks it');
  });

  it('"+N" opens the rest with the keyboard and changes no value', async () => {
    const { page, $ } = await open('max-chips="2"', NAMES);
    expect(await $('chips')).toEqual(['Ann', 'Bob', '+4']);
    expect(await $('more')).toEqual(['false', '+4, show all']);
    await $('focusMore');
    await page.keyboard.press('Enter');
    await page.waitForChanges();
    expect(await $('chips')).toEqual([...NAMES, 'Show less']);
    expect(await $('focused')).toContain('chip-more');
    expect(await $('isOpen')).toBe(false);
    await page.keyboard.press('Space');
    await page.waitForChanges();
    expect(await $('chips')).toEqual(['Ann', 'Bob', '+4']);
    expect(await $('posted')).toEqual(NAMES);
  });

  it('Backspace shows a hidden chip before it takes it away', async () => {
    const { page, $ } = await open('max-chips="2"', NAMES);
    await $('focusInput');
    await page.keyboard.press('Backspace');
    await page.waitForChanges();
    expect(await $('posted')).toEqual(NAMES);
    await page.keyboard.press('Backspace');
    await page.waitForChanges();
    expect(await $('posted')).toEqual(NAMES.slice(0, -1));
  });

  it('a reset and a narrow screen', async () => {
    const { page, $ } = await open('max-items="2" max-chips="1"', ['Ann', 'Bob']);
    await page.setViewport({ width: 320, height: 600 });
    await page.waitForChanges();
    // The page of the test has no icon font, so only the chips are measured.
    expect(await page.evaluate((t) => Math.max(...Array.from(document.querySelector(t)!.shadowRoot!.querySelectorAll('.field, .chip'))
      .map((e) => e.getBoundingClientRect().right)), tag)).toBeLessThanOrEqual(320);
    await page.evaluate(() => document.forms[0].reset());
    await page.waitForChanges();
    expect(await $('chips')).toEqual([]);
    expect(await $('text')).toBe('');
  });
});
