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

const open = async (attrs = '') => {
  const page = await newE2EPage();
  await page.setContent(`<form><material-code-field name="code" label="Code" ${attrs}></material-code-field><button>Send</button></form>`);
  await page.evaluate(() => {
    const log: string[] = [];
    (window as unknown as { log: string[] }).log = log;
    document.forms[0].addEventListener('submit', (e) => { e.preventDefault(); log.push('submit'); });
    for (const name of ['materialCodeComplete', 'valueChange']) {
      document.addEventListener(name, (e) => log.push(`${name} ${(e as CustomEvent).detail.value}`));
    }
  });
  const root = <T,>(fn: string, arg = ''): Promise<T> => page.evaluate((f, a) => {
    const host = document.querySelector('material-code-field')!;
    const shadow = host.shadowRoot!;
    const input = shadow.querySelector('input')!;
    switch (f) {
      case 'cells': return Array.from(shadow.querySelectorAll('.cell')).map((c) => c.textContent || (c.matches('.active') ? '|' : '_')).join('');
      case 'active': return Array.from(shadow.querySelectorAll('.cell')).findIndex((c) => c.matches('.active'));
      case 'posted': return new FormData(document.forms[0]).get('code');
      case 'log': return (window as unknown as { log: string[] }).log.splice(0);
      case 'valid': return document.forms[0].checkValidity();
      case 'text': return shadow.querySelector('#description')?.textContent ?? '';
      case 'hint': return input.getAttribute(a);
      case 'paste': {
        // What the browser does: the event, and then the text in place of the selection.
        const data = new DataTransfer();
        data.setData('text', a);
        input.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
        return document.execCommand('insertText', false, a);
      }
      default: return undefined;
    }
  }, fn, arg) as Promise<T>;
  const press = async (...keys: string[]) => {
    for (const key of keys) await page.keyboard.press(key as 'Tab');
    await page.waitForChanges();
  };
  return { page, root, press };
};

describe('material-code-field', () => {
  it('keeps the zeros, tells that it is complete and sends nothing by itself', async () => {
    const { root, press } = await open('required');
    await press('Tab');
    expect(await root('valid')).toBe(false);
    await press('0', '0', 'x', '1', '2', '3');
    expect(await root('cells')).toBe('00123|');
    expect(await root('valid')).toBe(false);
    await press('4');
    expect(await root('posted')).toBe('001234');
    expect(await root('valid')).toBe(true);
    expect(await root('log')).toEqual(['materialCodeComplete 001234']);
    await press('Enter');
    expect(await root('log')).toContain('submit');
  });

  it('is one stop for Tab, with hints for the keyboard of a phone', async () => {
    const { page, root, press } = await open();
    expect([await root('hint', 'autocomplete'), await root('hint', 'inputmode')]).toEqual(['one-time-code', 'numeric']);
    await press('Tab', '7', 'x', 'Tab');
    expect(await root('log')).toEqual(['valueChange 7']);
    expect(await page.evaluate(() => document.activeElement!.tagName)).toBe('BUTTON');
    const letters = await open('type="alphanumeric" length="4"');
    await letters.press('Tab', 'a', '-', '0', 'B', '7');
    expect(await letters.root('posted')).toBe('a0B7');
    expect(await letters.root('hint', 'inputmode')).toBe('text');
  });

  it('a pasted code takes the place of everything', async () => {
    const { page, root, press } = await open();
    await press('Tab', '9', '9');
    await root('paste', ' 001 234 ');
    await page.waitForChanges();
    expect(await root('posted')).toBe('001234');
    await press('Home');
    await root('paste', '567-890');
    await page.waitForChanges();
    expect(await root('posted')).toBe('567890');
  });

  it('replaces one digit, and deletes', async () => {
    const { page, root, press } = await open('value="123456"');
    await press('Tab');
    expect(await root('active')).toBe(5);
    await press('ArrowLeft', 'ArrowLeft', 'ArrowLeft', '9');
    expect(await root('posted')).toBe('129456');
    expect(await root('active')).toBe(3);
    await press('End', 'Backspace', 'Backspace');
    expect(await root('posted')).toBe('1294');
    expect(await root('cells')).toBe('1294|_');
    await press('ArrowRight');
    expect(await root('active')).toBe(4);
    const box = await page.evaluate(() => {
      const { x, y, width, height } = document.querySelector('material-code-field')!.shadowRoot!.querySelectorAll('.cell')[1].getBoundingClientRect();
      return { x: x + width / 2, y: y + height / 2 };
    });
    await page.mouse.click(box.x, box.y);
    await page.waitForChanges();
    await press('0');
    expect(await root('posted')).toBe('1094');
  });

  it('says what is missing when the form is sent, and no more after a right key', async () => {
    const { page, root, press } = await open('help-text="From the message"');
    expect(await root('valid')).toBe(true);
    await press('Tab', '1');
    await page.evaluate(() => document.forms[0].requestSubmit());
    await page.waitForChanges();
    expect(await root('text')).toBe('Enter all 6 characters');
    await press('2');
    expect(await root('text')).toBe('From the message');
  });

  it('a reset and a disabled field', async () => {
    const { page, root, press } = await open('value="0012"');
    await press('Tab', '9');
    expect(await root('posted')).toBe('00129');
    await page.evaluate(() => document.forms[0].reset());
    await page.waitForChanges();
    expect(await root('cells')).toMatch(/^0012/);
    await page.evaluate(() => { document.querySelector('material-code-field')!.disabled = true; });
    await page.waitForChanges();
    expect(await root('posted')).toBeNull();
    expect(await root('valid')).toBe(true);
  });
});
