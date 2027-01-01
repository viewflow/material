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

import { newSpecPage } from '@stencil/core/testing';
import { MaterialNumberField } from './material-number-field';

describe('material-number-field', () => {
  it('renders a formatted visible value and a canonical hidden input', async () => {
    const page = await newSpecPage({
      components: [MaterialNumberField],
      html: `<material-number-field name="amount" label="Amount" value="12.5" step="0.01" prefix-text="$" suffix="USD"></material-number-field>`,
    });
    const textfield = page.root!.querySelector('material-textfield')!;
    expect(textfield.getAttribute('label')).toBe('Amount');
    expect(textfield.getAttribute('value')).toBe('12.50');
    expect(textfield.getAttribute('leadingtext')).toBe('$');
    expect(textfield.getAttribute('trailingtext')).toBe('USD');

    const hidden = page.root!.querySelector('input[type="hidden"]')! as HTMLInputElement;
    expect(hidden.getAttribute('name')).toBe('amount');
    expect(hidden.value).toBe('12.5');
  });

  it('typing a valid number commits the canonical value and emits valueChange', async () => {
    const page = await newSpecPage({
      components: [MaterialNumberField],
      html: `<material-number-field step="0.01"></material-number-field>`,
    });
    const spy = jest.fn();
    page.root!.addEventListener('valueChange', spy);

    const textfield = page.root!.querySelector('material-textfield')!;
    textfield.dispatchEvent(new CustomEvent('valueChange', {
      detail: { value: '98.76' },
      bubbles: true,
      composed: true,
    }));
    await page.waitForChanges();

    expect(page.rootInstance.value).toBe('98.76');
    expect(page.rootInstance.error).toBe(false);
    expect(spy.mock.calls[0][0].detail).toEqual({ value: '98.76', number: 98.76 });
  });

  it('empty text clears the value and emits null number detail', async () => {
    const page = await newSpecPage({
      components: [MaterialNumberField],
      html: `<material-number-field value="10"></material-number-field>`,
    });
    const spy = jest.fn();
    page.root!.addEventListener('valueChange', spy);

    page.root!.querySelector('material-textfield')!.dispatchEvent(new CustomEvent('valueChange', {
      detail: { value: '' },
      bubbles: true,
      composed: true,
    }));
    await page.waitForChanges();

    expect(page.rootInstance.value).toBe('');
    expect(spy.mock.calls[0][0].detail).toEqual({ value: '', number: null });
  });

  it('unparseable text sets an invalid number error without emitting valueChange', async () => {
    const page = await newSpecPage({
      components: [MaterialNumberField],
      html: `<material-number-field invalid-label="Use digits"></material-number-field>`,
    });
    const spy = jest.fn();
    page.root!.addEventListener('valueChange', spy);

    page.root!.querySelector('material-textfield')!.dispatchEvent(new CustomEvent('valueChange', {
      detail: { value: 'abc' },
      bubbles: true,
      composed: true,
    }));
    await page.waitForChanges();

    expect(page.rootInstance.error).toBe(true);
    expect(page.root!.querySelector('material-textfield')!.getAttribute('errortext')).toBe('Use digits');
    expect(spy).not.toHaveBeenCalled();
  });

  it('out-of-range text sets an error and leaves the canonical value untouched', async () => {
    const page = await newSpecPage({
      components: [MaterialNumberField],
      html: `<material-number-field value="5" min="0" max="10"></material-number-field>`,
    });
    const spy = jest.fn();
    page.root!.addEventListener('valueChange', spy);

    page.root!.querySelector('material-textfield')!.dispatchEvent(new CustomEvent('valueChange', {
      detail: { value: '11' },
      bubbles: true,
      composed: true,
    }));
    await page.waitForChanges();

    expect(page.rootInstance.value).toBe('5');
    expect(page.rootInstance.error).toBe(true);
    expect(spy).not.toHaveBeenCalled();
  });

  it('stepper and ArrowUp/ArrowDown nudge within min/max bounds', async () => {
    const page = await newSpecPage({
      components: [MaterialNumberField],
      html: `<material-number-field value="1" min="0" max="2" step="0.5"></material-number-field>`,
    });
    const add = page.root!.querySelector('material-icon-button[icon="add"]') as HTMLElement;
    const remove = page.root!.querySelector('material-icon-button[icon="remove"]') as HTMLElement;
    const said = page.root!.querySelector('[role="status"]')!;
    expect(said.textContent).toBe('');

    add.click();
    await page.waitForChanges();
    expect(page.rootInstance.value).toBe('1.5');
    expect(said.textContent).toBe('1.5');

    page.root!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    await page.waitForChanges();
    expect(page.rootInstance.value).toBe('2');
    expect(said.textContent).toBe('2.0');

    remove.click();
    await page.waitForChanges();
    expect(page.rootInstance.value).toBe('1.5');

    page.root!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await page.waitForChanges();
    expect(page.rootInstance.value).toBe('1');
  });

  const type = async (attributes: string, text: string) => {
    const page = await newSpecPage({
      components: [MaterialNumberField],
      html: `<material-number-field ${attributes}></material-number-field>`,
    });
    page.root!.querySelector('material-textfield')!.dispatchEvent(new CustomEvent('valueChange', {
      detail: { value: text },
    }));
    await page.waitForChanges();
    return page.rootInstance.error ? 'error' : page.rootInstance.value;
  };

  it.each([
    ['en-US', '12,50', '12.5'],
    ['en-US', '1,250', '1250'],
    ['en-US', '0,125', 'error'],
    ['en-US', '1,234,567.89', '1234567.89'],
    ['en-US', '1.234,56', '1234.56'],
    ['en-US', '12.34.56', 'error'],
    ['en-US', '12,34', '12.34'],
    ['en-US', '1,23,456', '123456'],
    ['en-US', '1,23.4,5', 'error'],
    ['en-US', '1,234.567.8', 'error'],
    ['en-US', '.5', '0.5'],
    ['en-US', '12.', '12'],
    ['en-US', '1e5', 'error'],
    ['en-US', '5 - 6', 'error'],
    ['en-US', '--5', 'error'],
    ['de-DE', '12.50', '12.5'],
    ['de-DE', '9800.25', '9800.25'],
    ['de-DE', '1.250', '1250'],
    ['de-DE', '1.234.567,8', '1234567.8'],
    ['fr-FR', '12\u202F345,67', '12345.67'],
    ['de-CH', '12’345.67', '12345.67'],
    ['fi-FI', '\u221212\u00A0345,67', '-12345.67'],
    ['en-US', '\u20135', '-5'],
    ['en-US', '\uFF0D5', '-5'],
    ['en-US', '(1,234.56)', '-1234.56'],
    ['en-US', '(5', 'error'],
    ['en-US', '$1,250.00', '1250'],
    ['en-US', '-$5', '-5'],
    ['en-US', '12abc', 'error'],
  ])('in %s reads "%s" as %s', async (locale, text, value) => {
    expect(await type(`locale="${locale}" step="0.01"`, text)).toBe(value);
  });

  it('reads what it writes without grouping', async () => {
    expect(await type('locale="de-DE" step="0.001"', '1.251')).toBe('1.251');
  });

  it('accepts its own prefix and suffix, and the currency', async () => {
    expect(await type('suffix="%"', '15%')).toBe('15');
    expect(await type('suffix="kg"', '15 kg')).toBe('15');
    expect(await type('suffix="kg"', '15 lb')).toBe('error');
    expect(await type('prefix-text="$"', '$1,250.00')).toBe('1250');
    expect(await type('currency="USD" locale="en-US"', '($1,234.56)')).toBe('-1234.56');
    expect(await type('currency="EUR" locale="fi-FI"', '\u221212\u00A0345,67\u00A0€')).toBe('-12345.67');
    expect(await type('currency="DKK" locale="da-DK"', '1.234,50\u00A0kr.')).toBe('1234.5');
    expect(await type('currency="JPY" locale="de-AT"', '-¥\u00A01.234')).toBe('-1234');
    expect(await type('currency="INR" locale="en-IN"', 'Rs.500')).toBe('500');
    expect(await type('currency="USD" locale="en-US"', '12abc34')).toBe('error');
  });

  it('says how many decimal places fit instead of rounding', async () => {
    const page = await newSpecPage({
      components: [MaterialNumberField],
      html: '<material-number-field value="5"></material-number-field>',
    });
    const textfield = page.root!.querySelector('material-textfield')!;
    textfield.dispatchEvent(new CustomEvent('valueChange', { detail: { value: '12.75' } }));
    await page.waitForChanges();
    expect(page.rootInstance.value).toBe('5');
    expect(textfield.getAttribute('errortext')).toBe('Maximum decimal places: 0');
  });

  it.each([
    ['9007199254740993.01', '9007199254740993.01', '9007199254740993.01'],
    ['-9,007,199,254,740,993.10', '-9007199254740993.1', '-9007199254740993.10'],
    ['12345678901234567890', '12345678901234567890', '12345678901234567890.00'],
  ])('keeps every digit of %s', async (text, value, shown) => {
    const page = await newSpecPage({
      components: [MaterialNumberField],
      html: '<material-number-field name="a" decimals="2" step="0.01"></material-number-field>',
    });
    page.root!.querySelector('material-textfield')!.dispatchEvent(new CustomEvent('valueChange', { detail: { value: text } }));
    await page.waitForChanges();
    expect(page.root!.querySelector<HTMLInputElement>('input[type="hidden"]')!.value).toBe(value);
    expect(page.rootInstance.display).toBe(shown);
  });

  it('steps, groups and checks the bounds of a large number exactly', async () => {
    const page = await newSpecPage({
      components: [MaterialNumberField],
      html: `<material-number-field locale="en-US" grouping step="0.01" value="9007199254740992.99"
        max="9007199254740993.01"></material-number-field>`,
    });
    const press = async (key: string) => {
      page.root!.dispatchEvent(new KeyboardEvent('keydown', { key }));
      await page.waitForChanges();
      return page.rootInstance.value;
    };
    expect(page.rootInstance.display).toBe('9,007,199,254,740,992.99');
    expect(await press('ArrowUp')).toBe('9007199254740993');
    expect(await press('ArrowUp')).toBe('9007199254740993.01');
    expect(page.rootInstance.display).toBe('9,007,199,254,740,993.01');
    expect(await press('ArrowUp')).toBe('9007199254740993.01');
    expect(await press('ArrowDown')).toBe('9007199254740993');
    page.rootInstance.currency = 'USD';
    expect(page.rootInstance.formatted()).toBe('$9,007,199,254,740,993.00');
    expect(page.rootInstance.read('9007199254740993.02')).toHaveProperty('error');
  });

  it.each([
    ['min="0" max="200" step="5"', '7', 'error'],
    ['min="0" max="200" step="5"', '10', '10'],
    ['min="2" step="5"', '7', '7'],
    ['min="2" step="5"', '8', 'error'],
    ['step="0.05"', '0.15', '0.15'],
    ['step="0.05"', '0.17', 'error'],
    ['step="5"', '-10', '-10'],
    ['min="-7" step="5"', '-2', '-2'],
    ['min="-7" step="5"', '-5', 'error'],
  ])('with strict-step and %s reads "%s" as %s', async (attributes, text, value) => {
    expect(await type(`strict-step ${attributes}`, text)).toBe(value);
    if (value === 'error') expect(await type(attributes, text)).toBe(text); // only the arrows use the step
  });

  it('names the nearest allowed values and keeps the text', async () => {
    const page = await newSpecPage({
      components: [MaterialNumberField],
      html: '<material-number-field strict-step min="0" max="12" step="5" value="7"></material-number-field>',
    });
    const enter = async (text: string) => {
      page.root!.querySelector('material-textfield')!.dispatchEvent(new CustomEvent('valueChange', { detail: { value: text } }));
      await page.waitForChanges();
      return page.rootInstance.liveError;
    };
    expect(await enter('8')).toBe('Nearest allowed values: 5; 10');
    expect(page.rootInstance.display).toBe('8');
    expect(await enter('11')).toBe('Nearest allowed values: 10');
  });

  it('the arrows go along the strict step', async () => {
    const page = await newSpecPage({
      components: [MaterialNumberField],
      html: '<material-number-field strict-step min="0" max="12" step="5" value="7"></material-number-field>',
    });
    const press = async (key: string) => {
      page.root!.dispatchEvent(new KeyboardEvent('keydown', { key }));
      await page.waitForChanges();
      return page.rootInstance.value;
    };
    expect(await press('ArrowUp')).toBe('10');
    expect(await press('ArrowUp')).toBe('10');
    page.rootInstance.value = '7';
    expect(await press('ArrowDown')).toBe('5');
    expect(await press('ArrowDown')).toBe('0');
    expect(await press('ArrowDown')).toBe('0');
  });
});
