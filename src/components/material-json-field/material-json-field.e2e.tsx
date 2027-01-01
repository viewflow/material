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

// Real browser, not newSpecPage: material-json-field is formAssociated and
// calls ElementInternals form/validity methods during lifecycle.

describe('material-json-field', () => {
  it('renders parsed JSON, exposes getJson(), and posts one JSON field with the form', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <form id="f">
        <material-json-field name="meta" label="Metadata" value='{"name":"Alice"}'></material-json-field>
      </form>
    `);
    const el = await page.find('material-json-field');
    expect(await page.find('material-json-field >>> #label')).toEqualText('Metadata');
    expect(await el.callMethod('getJson')).toEqual({ name: 'Alice' });
    expect(await page.evaluate(() =>
      new FormData(document.getElementById('f') as HTMLFormElement).get('meta'),
    )).toBe('{"name":"Alice"}');
  });

  it('editing a primitive leaf updates value, emits valueChange, and refreshes form data', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <form id="f">
        <material-json-field name="meta" value='{"name":"Alice"}'></material-json-field>
      </form>
    `);
    const el = await page.find('material-json-field');
    const change = await page.spyOnEvent('valueChange');

    await page.evaluate(() => {
      const field = document.querySelector('material-json-field')!;
      const input = field.shadowRoot!.querySelector('input.v') as HTMLInputElement;
      input.value = 'Bob';
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await page.waitForChanges();

    expect(await el.getProperty('value')).toBe('{"name":"Bob"}');
    expect(change).toHaveReceivedEventDetail({ value: '{"name":"Bob"}' });
    expect(await page.evaluate(() =>
      new FormData(document.getElementById('f') as HTMLFormElement).get('meta'),
    )).toBe('{"name":"Bob"}');
  });

  it('invalid serialized input renders a parse error and posts the original invalid text', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <form id="f">
        <material-json-field name="meta" value="{bad"></material-json-field>
      </form>
    `);
    expect(await page.find('material-json-field >>> .parse-error')).toEqualText('Invalid JSON');
    expect(await page.evaluate(() =>
      new FormData(document.getElementById('f') as HTMLFormElement).get('meta'),
    )).toBe('{bad');
  });

  it('form reset restores the initial serialized value', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <form id="f">
        <material-json-field name="meta" value='{"name":"Alice"}'></material-json-field>
      </form>
    `);
    const el = await page.find('material-json-field');
    await el.setProperty('value', '{"name":"Bob"}');
    await page.waitForChanges();

    await page.evaluate(() => (document.getElementById('f') as HTMLFormElement).reset());
    await page.waitForChanges();

    expect(await el.getProperty('value')).toBe('{"name":"Alice"}');
    expect(await el.callMethod('getJson')).toEqual({ name: 'Alice' });
  });

  it('fieldset disabled excludes the value from form data', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <form id="f">
        <fieldset disabled>
          <material-json-field name="meta" value='{"name":"Alice"}'></material-json-field>
        </fieldset>
      </form>
    `);
    expect(await page.evaluate(() =>
      new FormData(document.getElementById('f') as HTMLFormElement).has('meta'),
    )).toBe(false);
  });

  const open = async (value: string) => {
    const page = await newE2EPage();
    await page.setContent(`<form id="f"><material-json-field name="meta" value='${value}'></material-json-field></form>`);
    const el = await page.find('material-json-field');
    return {
      page,
      value: () => el.getProperty('value'),
      click: async (selector: string, index = 0) => {
        await page.evaluate((css: string, at: number) => {
          const target = document.querySelector('material-json-field')!.shadowRoot!.querySelectorAll<HTMLElement>(css)[at];
          target.focus();
          if (target instanceof HTMLInputElement) target.select();
          else target.click();
        }, selector, index);
        await page.waitForChanges();
      },
      type: async (index: number, value: string) => {
        await page.evaluate((at: number, to: string) => {
          const select = document.querySelector('material-json-field')!.shadowRoot!.querySelectorAll<HTMLSelectElement>('select.type')[at];
          select.value = to;
          select.dispatchEvent(new Event('change'));
        }, index, value);
        await page.waitForChanges();
      },
      undo: async (key = 'z') => {
        await page.keyboard.down('Control');
        await page.keyboard.press(key as never);
        await page.keyboard.up('Control');
        await page.waitForChanges();
      },
      // The focused control and its text
      focused: () => page.evaluate(() => {
        const active = document.querySelector('material-json-field')!.shadowRoot!.activeElement as HTMLInputElement | null;
        return active && [active.className, active.value || active.closest('.row')!.querySelector<HTMLInputElement>('.k')!.value].join(' ');
      }),
      alert: () => page.evaluate(() =>
        document.querySelector('material-json-field')!.shadowRoot!.querySelector('[role="alert"]')!.textContent),
    };
  };

  it('puts a rejected key or number back and says why', async () => {
    const field = await open('{"a":1,"b":2}');
    await field.click('input.k', 1);
    await field.page.keyboard.type('a');
    await field.page.keyboard.press('Enter');
    await field.page.waitForChanges();
    expect(await field.focused()).toBe('k b');
    expect(await field.alert()).toBe('Key already exists: a');

    await field.click('input.v', 0);
    await field.page.keyboard.type('12abc');
    await field.page.keyboard.press('Enter');
    await field.page.waitForChanges();
    expect(await field.focused()).toBe('v cell-edit num 1');
    expect(await field.alert()).toBe('Invalid number');
    expect(await field.value()).toBe('{"a":1,"b":2}');

    await field.click('input.v', 0);
    await field.page.keyboard.type('5');
    await field.page.keyboard.press('Enter');
    await field.page.waitForChanges();
    expect(await field.alert()).toBe('');
    expect(await field.value()).toBe('{"a":5,"b":2}');
  });

  it('gives the children back with their type, and undoes and redoes edits', async () => {
    const field = await open('{"a":{"x":1},"b":[1,2]}');
    for (const type of ['string', 'null', 'object']) await field.type(1, type);
    expect(await field.value()).toBe('{"a":{"x":1},"b":[1,2]}');

    await field.click('.del', 0);
    expect(await field.value()).toBe('{"b":[1,2]}');
    await field.undo();
    expect(await field.value()).toBe('{"a":{"x":1},"b":[1,2]}');
    await field.undo('y');
    expect(await field.value()).toBe('{"b":[1,2]}');
  });

  it('keeps the focus after removing and moving a row', async () => {
    const field = await open('{"a":1,"b":{"x":1},"c":3}');
    await field.click('.down', 0);
    expect(await field.value()).toBe('{"b":{"x":1},"a":1,"c":3}');
    expect(await field.focused()).toBe('act down a');
    await field.click('.del', 3);
    expect(await field.value()).toBe('{"b":{"x":1},"a":1}');
    expect(await field.focused()).toBe('act del a');
    await field.click('.del', 1); // the only child of "b"
    expect(await field.value()).toBe('{"b":{},"a":1}');
    expect(await field.focused()).toBe('act b');
  });

  it('Escape drops what is being typed, and saving takes it', async () => {
    const field = await open('{"a":"old"}');
    await field.click('input.v');
    await field.page.keyboard.type('wrong');
    await field.page.keyboard.press('Escape');
    expect(await field.focused()).toBe('v cell-edit old');
    await field.click('input.v');
    await field.page.keyboard.type('new');
    expect(await field.page.evaluate(() =>
      new FormData(document.getElementById('f') as HTMLFormElement).get('meta'),
    )).toBe('{"a":"new"}');
  });

  it('keeps a boolean a boolean', async () => {
    const field = await open('{"a":true}');
    await field.page.evaluate(() => {
      const select = document.querySelector('material-json-field')!.shadowRoot!.querySelector<HTMLSelectElement>('select.bool')!;
      select.value = 'false';
      select.dispatchEvent(new Event('change'));
    });
    expect(await field.value()).toBe('{"a":false}');
  });

  it('form reset restores a value that was set as a property', async () => {
    const page = await newE2EPage();
    await page.setContent('<form id="f"></form>');
    const value = await page.evaluate(async () => {
      const form = document.getElementById('f') as HTMLFormElement;
      const field = Object.assign(document.createElement('material-json-field'), { value: '{"a":1}' });
      form.append(field);
      await customElements.whenDefined('material-json-field');
      await (field as unknown as { componentOnReady(): Promise<void> }).componentOnReady();
      field.value = '{"a":2}';
      form.reset();
      return field.value;
    });
    expect(value).toBe('{"a":1}');
  });
});
