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

const open = async (attrs = '', options = '') => {
  const page = await newE2EPage();
  await page.setContent(`<form><material-autocomplete name="t" label="Tags" multiple custom-values ${attrs}>${options}</material-autocomplete><button>Save</button></form>`);
  await page.evaluate(() => {
    const log: string[] = [];
    (window as unknown as { log: string[] }).log = log;
    document.forms[0].addEventListener('submit', (e) => { e.preventDefault(); log.push('submit'); });
    document.querySelector('material-autocomplete')!.addEventListener('valueChange', () => log.push('change'));
  });
  const root = <T,>(fn: string, arg?: string): Promise<T> => page.evaluate((f, a) => {
    const host = document.querySelector('material-autocomplete')!;
    const shadow = host.shadowRoot!;
    const input = shadow.querySelector('input')!;
    switch (f) {
      case 'focus': return input.focus();
      case 'text': return input.value;
      case 'posted': return new FormData(document.forms[0]).getAll('t');
      case 'chips': return Array.from(shadow.querySelectorAll('.chip')).map((c) => c.textContent);
      case 'said': return shadow.querySelector('.md-live')!.textContent;
      case 'listed': return shadow.querySelector('.popup')!.matches(':popover-open');
      case 'log': return (window as unknown as { log: string[] }).log.splice(0);
      case 'paste': {
        const data = new DataTransfer();
        data.setData('text', a!);
        return input.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
      }
      default: return undefined;
    }
  }, fn, arg) as Promise<T>;
  const type = async (text: string, key?: string) => {
    await page.keyboard.type(text);
    await page.waitForChanges();
    if (key) await page.keyboard.press(key as 'Enter');
    await page.waitForChanges();
  };
  await root('focus');
  return { page, root, type };
};

describe('material-autocomplete custom-values', () => {
  it('Enter adds one tag with a space in it, a separator ends one too, and nothing submits', async () => {
    const { root, type } = await open();
    await type(' New York ', 'Enter');
    await type('red, blue');
    expect(await root('posted')).toEqual(['New York', 'red']);
    expect((await root<string>('text')).trim()).toBe('blue');
    await type('', 'Enter');
    expect(await root('posted')).toEqual(['New York', 'red', 'blue']);
    expect(await root('log')).toEqual(['change', 'change', 'change']);
    expect(await root('listed')).toBe(false);
  });

  it('splits a pasted list, trims it and names what is there already', async () => {
    const { page, root, type } = await open('separators=",;"');
    await type('Red', 'Enter');
    await root('log');
    await root('paste', 'red, blue;; green\nlight grey ,');
    await page.waitForChanges();
    expect(await root('posted')).toEqual(['Red', 'blue', 'green', 'light grey']);
    expect(await root('log')).toEqual(['change']);
    expect(await root('said')).toBe('Added: blue, green, light grey. Already there: red');
    expect(await root('paste', 'one tag')).toBe(true); // the browser's own paste
  });

  it('keeps what has been typed when the user leaves, and drops it with Escape', async () => {
    const { root, type } = await open();
    await type('draft', 'Escape');
    expect(await root('text')).toBe('');
    await type('kept', 'Tab');
    expect(await root('posted')).toEqual(['kept']);
  });

  it('takes the value of a suggestion, by its name or from the list', async () => {
    const { root, type } = await open('', '<material-option value="1">Urgent</material-option><material-option value="2">Later on</material-option>');
    await type('urgent', 'Enter');
    await type('later', 'ArrowDown');
    await type('', 'Enter');
    await type('la', 'Enter');
    expect(await root('posted')).toEqual(['1', '2', 'la']);
    expect(await root('chips')).toEqual(['Urgent', 'Later on', 'la']);
  });

  it('leaves the rest in the input at the limit', async () => {
    const { page, root } = await open('max-items="2"');
    await root('paste', 'a,b,c,d');
    await page.waitForChanges();
    expect(await root('posted')).toEqual(['a', 'b']);
    expect(await root('text')).toBe('c, d');
  });

  it('waits for the end of a composition', async () => {
    const { page, root } = await open();
    type Session = { send(method: string, params: object): Promise<void> };
    const client = await (page as unknown as { target(): { createCDPSession(): Promise<Session> } }).target().createCDPSession();
    await client.send('Input.imeSetComposition', { text: '東京,', selectionStart: 3, selectionEnd: 3 });
    await page.waitForChanges();
    expect(await root('posted')).toEqual([]);
    await client.send('Input.insertText', { text: '東京,' });
    await page.waitForChanges();
    expect(await root('posted')).toEqual(['東京']);
  });

  it('required, reset and disabled; Backspace takes the last one away', async () => {
    const { page, root, type } = await open('required', '<material-option value="old" selected>old</material-option>');
    const valid = () => page.evaluate(() => document.forms[0].checkValidity());
    await type('', 'Backspace');
    expect(await root('posted')).toEqual([]);
    expect(await valid()).toBe(false);
    await type('new', 'Enter');
    expect(await valid()).toBe(true);
    await page.evaluate(() => document.forms[0].reset());
    await page.waitForChanges();
    expect(await root('posted')).toEqual(['old']);
    await page.evaluate(() => { document.querySelector('material-autocomplete')!.disabled = true; });
    await page.waitForChanges();
    await root('paste', 'x,y');
    expect(await root('chips')).toEqual(['old']);
  });

  it('stays strict without the attribute', async () => {
    const page = await newE2EPage();
    await page.setContent('<form><material-autocomplete name="t" multiple><material-option value="1">A</material-option></material-autocomplete></form>');
    await page.evaluate(() => document.querySelector('material-autocomplete')!.shadowRoot!.querySelector('input')!.focus());
    await page.keyboard.type('New,');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => new FormData(document.forms[0]).getAll('t'))).toEqual([]);
  });
});
