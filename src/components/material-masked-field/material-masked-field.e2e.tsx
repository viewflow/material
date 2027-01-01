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

describe('material-masked-field e2e', () => {
  const open = async (attributes: string) => {
    const page = await newE2EPage();
    await page.setContent(`<material-masked-field label="Phone" ${attributes}></material-masked-field>`);
    const input = await page.find('material-textfield >>> input');
    await input.focus();
    const frame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    return {
      type: async (keys: string) => {
        for (const key of keys) {
          await page.keyboard.press(key as never);
          await frame();
        }
      },
      press: async (key: string, times = 1) => {
        for (let i = 0; i < times; i++) {
          await page.keyboard.press(key as never);
          await frame();
        }
      },
      place: (at: number) => page.evaluate((i: number) => {
        document.querySelector('material-textfield')!.shadowRoot!.querySelector('input')!.setSelectionRange(i, i);
      }, at),
      // The text with a | at the caret
      text: () => page.evaluate(() => {
        const el = document.querySelector('material-textfield')!.shadowRoot!.querySelector('input')!;
        return `${el.value.slice(0, el.selectionStart!)}|${el.value.slice(el.selectionStart!)}`;
      }),
    };
  };
  const phone = 'mask="+7 (###) ###-##-##"';

  it('types a number with and without the start of the mask', async () => {
    for (const keys of ['7012345678', '+77012345678']) {
      const field = await open(phone);
      await field.type(keys);
      expect(await field.text()).toBe('+7 (701) 234-56-78|');
    }
  });

  it('keeps the caret at an edit in the middle', async () => {
    const field = await open(`${phone} value="+7 (701) 234-56-7"`);
    await field.place(5); // after the first 7
    await field.type('9');
    expect(await field.text()).toBe('+7 (79|0) 123-45-67');
    await field.press('Backspace');
    expect(await field.text()).toBe('+7 (7|01) 234-56-7');
    await field.press('Delete');
    expect(await field.text()).toBe('+7 (7|12) 345-67');
  });

  it('deletes the character next to a literal', async () => {
    const field = await open(`${phone} value="+7 (701) 234-56-78"`);
    await field.place(9); // after ") "
    await field.press('Backspace');
    expect(await field.text()).toBe('+7 (70|2) 345-67-8');
    await field.place(7);
    await field.press('Delete');
    expect(await field.text()).toBe('+7 (702|) 456-78');
  });

  it('deletes back through the literals at the end', async () => {
    const field = await open('mask="(###)" value="123"');
    await field.press('End');
    expect(await field.text()).toBe('(123)|');
    await field.press('Backspace');
    expect(await field.text()).toBe('(12|');
    await field.press('Backspace', 2);
    expect(await field.text()).toBe('|');
  });
});
