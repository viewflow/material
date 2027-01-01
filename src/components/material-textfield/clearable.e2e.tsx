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

const open = async (tag: string, attrs: string) => {
  const page = await newE2EPage();
  await page.setContent(`<form><${tag} name="f" label="Field" ${attrs}></${tag}><button>Save</button></form>`);
  await page.evaluate((t) => {
    const log: string[] = [];
    (window as unknown as { log: string[] }).log = log;
    const host = document.querySelector(t)!;
    host.addEventListener('valueChange', (e) => log.push(`valueChange:${(e as CustomEvent).detail.value}`));
    host.addEventListener('change', () => log.push('change'));
    document.forms[0].addEventListener('submit', (e) => { e.preventDefault(); log.push('submit'); });
  }, tag);
  const inner = (fn: string) => page.evaluate((t, f) => {
    const host = document.querySelector(t)!;
    const field = t === 'material-textfield' ? host : host.querySelector('material-textfield')!;
    const root = field.shadowRoot!;
    const button = Array.from(root.querySelectorAll('material-icon-button'))
      .find((b) => b.shadowRoot!.querySelector('button')!.getAttribute('aria-label') === 'Clear') ?? null;
    switch (f) {
      case 'has': return !!button;
      case 'press': (button as HTMLElement).focus(); return true;
      case 'text': return root.querySelector('input')!.value;
      case 'focused': return root.activeElement === root.querySelector('input');
      default: return root.querySelectorAll('.trailing > *').length;
    }
  }, tag, fn);
  return {
    page,
    inner,
    clear: async () => {
      await inner('press');
      await page.keyboard.press('Enter');
      await page.waitForChanges();
    },
    log: () => page.evaluate(() => (window as unknown as { log: string[] }).log.splice(0)),
    posted: () => page.evaluate(() => new FormData(document.forms[0]).get('f')),
  };
};

describe('clearable', () => {
  it.each([
    ['material-textfield', 'value="abc"'],
    ['material-number-field', 'value="0"'],
    ['material-date-field', 'value="2027-01-04"'],
    ['material-time-field', 'value="10:30"'],
    ['material-datetime-field', 'value="2027-01-04T10:30"'],
  ])('%s: one change, an empty value, the focus in the input', async (tag, attrs) => {
    const t = await open(tag, `${attrs} clearable required`);
    const first = await t.posted();
    expect(await t.inner('has')).toBe(true);
    await t.clear();
    expect(await t.log()).toEqual(['valueChange:', 'change']);
    expect(await t.inner('text')).toBe('');
    expect(await t.posted()).toBe('');
    expect(await t.inner('focused')).toBe(true);
    expect(await t.inner('has')).toBe(false);
    expect(await t.page.evaluate(() => document.forms[0].checkValidity())).toBe(false);
    await t.page.keyboard.press('Tab'); // nothing more to commit
    expect(await t.log()).toEqual([]);
    await t.page.evaluate(() => document.forms[0].reset());
    await t.page.waitForChanges();
    expect(await t.posted()).toBe(first);
    expect(await t.inner('has')).toBe(true);
  });

  it.each(['material-number-field', 'material-date-field', 'material-time-field', 'material-datetime-field'])(
    '%s: takes away text that it could not read, and its error', async (tag) => {
      const t = await open(tag, 'clearable');
      await t.page.evaluate((s) => {
        document.querySelector(`${s} material-textfield`)!.shadowRoot!.querySelector('input')!.focus();
      }, tag);
      await t.page.keyboard.type('zz');
      await t.page.keyboard.press('Enter');
      await t.page.waitForChanges();
      const error = () => t.page.evaluate((s) => (document.querySelector(s) as unknown as { error: boolean }).error, tag);
      expect(await error()).toBe(true);
      await t.log();
      await t.clear();
      expect(await t.inner('text')).toBe('');
      expect(await error()).toBe(false);
      expect(await t.log()).not.toContain('submit');
    });

  it('is not there without the attribute, for an empty, a disabled and a read-only field', async () => {
    for (const attrs of ['value="a"', 'clearable', 'value="a" clearable disabled', 'value="a" clearable readonly']) {
      const t = await open('material-textfield', attrs);
      expect(await t.inner('has')).toBe(false);
    }
  });

  it('keeps the button that shows a password', async () => {
    const t = await open('material-textfield', 'type="password" password-toggle value="a" clearable');
    expect(await t.inner('count')).toBe(2);
    await t.clear();
    expect(await t.inner('count')).toBe(1);
  });
});
