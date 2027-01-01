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

// Every field with a textfield and a hidden input: what is valid, what is not,
// and what the form gets for the valid text.
const FIELDS: [tag: string, attributes: string, valid: string, wrong: string, value: string][] = [
  ['material-number-field', 'min="0" max="100"', '42', '999', '42'],
  ['material-date-field', 'format="%d.%m.%Y" picker="docked"', '15.05.2026', '31.02.2026', '2026-05-15'],
  ['material-datetime-field', 'format="%d.%m.%Y %H:%M" mode="24"', '15.05.2026 10:30', '15.05.2026 25:30', '2026-05-15T10:30'],
  ['material-time-field', 'mode="24" maximum="18:00"', '10:30', '19:00', '10:30'],
  ['material-masked-field', 'mask="+7 (###) ###"', '+7 (916) 123', '+7 (916', '+7 (916) 123'],
];

describe('fields with a textfield and a hidden input', () => {
  const open = async (html: string) => {
    const page = await newE2EPage();
    await page.setContent(`<form>${html}<button>Save</button></form>`);
    await page.evaluate(() => {
      const sent: string[] = [];
      Object.assign(window, { sent });
      document.forms[0].addEventListener('submit', (e) => {
        e.preventDefault();
        sent.push(new URLSearchParams(new FormData(document.forms[0]) as never).toString());
      });
    });
    const input = await page.find('material-textfield >>> input');
    return {
      page,
      type: async (text: string) => {
        await input.focus();
        await page.evaluate(() =>
          document.querySelector('material-textfield')!.shadowRoot!.querySelector('input')!.select());
        await page.keyboard.press('Backspace');
        await page.keyboard.type(text);
        await page.waitForChanges();
      },
      enter: async () => {
        await page.keyboard.press('Enter');
        await page.waitForChanges();
      },
      save: async () => {
        await page.evaluate(() => document.forms[0].requestSubmit());
        await page.waitForChanges();
      },
      blur: async () => {
        await page.evaluate(() => document.querySelector('button')!.focus());
        await page.waitForChanges();
      },
      sent: () => page.evaluate(() => (window as never as { sent: string[] }).sent.map((query) => new URLSearchParams(query).get('x'))),
      shown: () => page.evaluate(() =>
        document.querySelector('material-textfield')!.shadowRoot!.querySelector('input')!.value),
      error: () => page.evaluate(() => (document.querySelector('form > *') as unknown as { error: boolean }).error),
    };
  };

  it.each(FIELDS)('%s: Enter sends the value, but not a wrong one', async (tag, attributes, valid, wrong, value) => {
    const field = await open(`<${tag} name="x" label="X" ${attributes}></${tag}>`);
    await field.type(wrong);
    await field.enter();
    await field.blur();
    await field.save();
    expect(await field.sent()).toEqual([]);
    expect(await field.error()).toBe(true);
    expect(await field.shown()).toBe(wrong);

    await field.type(valid);
    expect(await field.error()).toBe(false); // before any blur
    const changes = await field.page.spyOnEvent('valueChange');
    await field.enter();
    expect(await field.sent()).toEqual([value]);
    await field.blur();
    if (tag !== 'material-masked-field') expect(changes).toHaveReceivedEventTimes(1);
  });

  it('material-number-field with a strict step sends only a value that fits it', async () => {
    const field = await open('<material-number-field name="x" label="X" min="2" step="5" strict-step></material-number-field>');
    await field.type('8');
    await field.blur();
    await field.save();
    expect(await field.sent()).toEqual([]);
    expect(await field.shown()).toBe('8');
    await field.type('7');
    await field.blur();
    await field.save();
    expect(await field.sent()).toEqual(['7']);
  });

  it('material-masked-field keeps the order of keys that come within one frame', async () => {
    const field = await open('<material-masked-field name="x" label="X" mask="+7 (###) ###-##-##"></material-masked-field>');
    expect(await field.page.evaluate(async () => {
      const input = document.querySelector('material-textfield')!.shadowRoot!.querySelector('input')!;
      input.focus();
      for (const keys of ['91', '61', '23', '45', '67']) {
        for (const key of keys) document.execCommand('insertText', false, key);
        await new Promise(requestAnimationFrame);
      }
      return [input.value, input.selectionStart];
    })).toEqual(['+7 (916) 123-45-67', 18]);
  });

  it.each(FIELDS)('%s: a reset brings back the first value without the error', async (tag, attributes, valid, wrong, value) => {
    const field = await open(`<${tag} name="x" label="X" value="${value}" ${attributes}></${tag}>`);
    await field.type(wrong);
    await field.blur();
    expect(await field.error()).toBe(true);
    await field.page.evaluate(() => document.forms[0].reset());
    await field.page.waitForChanges();
    expect(await field.error()).toBe(false);
    expect(await field.shown()).toBe(valid);
    await field.save();
    expect(await field.sent()).toEqual([value]);
  });

  it('an error of the server does not stop the form', async () => {
    const field = await open('<material-number-field name="x" label="X" value="5" error error-text="Taken"></material-number-field>');
    await field.save();
    expect(await field.sent()).toEqual(['5']);
  });

  it('picking the same day again replaces the wrong text', async () => {
    const field = await open('<material-date-field name="x" label="X" value="2026-05-15" format="%d.%m.%Y" picker="docked"></material-date-field>');
    await field.type('15.99.2026');
    await field.blur();
    await field.page.evaluate(() => document.querySelector('.date-popup material-calendar')!
      .dispatchEvent(new CustomEvent('dateSelect', { detail: { value: '2026-05-15' } })));
    await field.page.waitForChanges();
    expect(await field.shown()).toBe('15.05.2026');
    expect(await field.error()).toBe(false);
  });

  it('a date range opens from the keyboard and can be required', async () => {
    const field = await open('<material-date-range-field label="X" start-name="x" end-name="y" required></material-date-range-field>');
    const waitFor = (open: boolean) => field.page.waitForFunction((state: boolean) =>
      document.querySelector('material-dialog')!.shadowRoot!.querySelector('dialog')!.open === state, {}, open);
    await field.save();
    expect(await field.sent()).toEqual([]);
    expect(await field.error()).toBe(true);
    for (const key of ['Enter', ' ', 'ArrowDown']) {
      await field.page.evaluate(() => (document.querySelector('material-date-range-field') as HTMLElement).focus());
      await field.page.keyboard.press(key as never);
      await waitFor(true);
      await field.page.evaluate(() => (document.querySelector('material-dialog') as unknown as { close(): void }).close());
      await waitFor(false);
    }
    await field.page.evaluate(() => Object.assign(document.querySelector('material-date-range-field')!, {
      startValue: '2026-05-01', endValue: '2026-05-02',
    }));
    await field.page.waitForChanges();
    await field.save();
    expect(await field.sent()).toEqual(['2026-05-01']);
  });
});
