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
import { MaterialDatetimeField } from './material-datetime-field';
import { MaterialTimePicker } from '../material-time-picker/material-time-picker';

describe('material-datetime-field', () => {
  it('renders a textfield, hidden input, calendar and time picker', async () => {
    const page = await newSpecPage({
      components: [MaterialDatetimeField],
      html: `<material-datetime-field name="starts_at" label="Starts" value="2024-03-15T14:30" format="%Y-%m-%d %H:%M" open-label="Choose date and time"></material-datetime-field>`,
    });
    const textfield = page.root!.querySelector('material-textfield')!;
    expect(textfield.getAttribute('label')).toBe('Starts');
    expect(textfield.getAttribute('value')).toBe('2024-03-15 14:30');
    expect(page.root!.querySelector('material-calendar')).not.toBeNull();
    expect(page.root!.querySelector('material-time-picker')).not.toBeNull();
    expect(page.root!.querySelector('material-icon-button[icon="event"]')!.getAttribute('aria-label')).toBe('Choose date and time');

    const hidden = page.root!.querySelector('input[type="hidden"]')! as HTMLInputElement;
    expect(hidden.getAttribute('name')).toBe('starts_at');
    expect(hidden.value).toBe('2024-03-15T14:30');
  });

  it('manual text entry commits an ISO datetime and emits valueChange', async () => {
    const page = await newSpecPage({
      components: [MaterialDatetimeField],
      html: `<material-datetime-field format="%Y-%m-%d %H:%M"></material-datetime-field>`,
    });
    page.root!.inputFormats = ['%Y-%m-%d %H:%M'];
    const spy = jest.fn();
    page.root!.addEventListener('valueChange', spy);

    page.root!.querySelector('material-textfield')!.dispatchEvent(new CustomEvent('valueChange', {
      detail: { value: '2024-03-15 14:30' },
      bubbles: true,
      composed: true,
    }));
    await page.waitForChanges();

    expect(page.rootInstance.value).toBe('2024-03-15T14:30');
    expect(spy.mock.calls[0][0].detail).toEqual({ value: '2024-03-15T14:30' });
  });

  it('invalid manual text sets the invalidLabel and leaves valueChange silent', async () => {
    const page = await newSpecPage({
      components: [MaterialDatetimeField],
      html: `<material-datetime-field invalid-label="Bad datetime"></material-datetime-field>`,
    });
    const spy = jest.fn();
    page.root!.addEventListener('valueChange', spy);

    page.root!.querySelector('material-textfield')!.dispatchEvent(new CustomEvent('valueChange', {
      detail: { value: 'tomorrow-ish' },
      bubbles: true,
      composed: true,
    }));
    await page.waitForChanges();

    expect(page.rootInstance.error).toBe(true);
    expect(page.root!.querySelector('material-textfield')!.getAttribute('errortext')).toBe('Bad datetime');
    expect(spy).not.toHaveBeenCalled();
  });

  it('calendar/time picker changes are staged until OK commits both pieces', async () => {
    const page = await newSpecPage({
      components: [MaterialDatetimeField],
      html: `<material-datetime-field value="2024-03-15T09:00"></material-datetime-field>`,
    });
    const spy = jest.fn();
    page.root!.addEventListener('valueChange', spy);

    page.root!.querySelector('material-calendar')!.dispatchEvent(new CustomEvent('dateSelect', {
      detail: { value: '2024-03-20' },
      bubbles: true,
      composed: true,
    }));
    page.root!.querySelector('material-time-picker')!.dispatchEvent(new CustomEvent('valueChange', {
      detail: { value: '10:15' },
      bubbles: true,
      composed: true,
    }));
    await page.waitForChanges();

    expect(page.rootInstance.value).toBe('2024-03-15T09:00');
    expect(page.rootInstance.pendingDate).toBe('2024-03-20');
    expect(page.rootInstance.pendingTime).toBe('10:15');

    const ok = page.root!.querySelector('material-button[variant="filled"]') as HTMLElement;
    ok.click();
    await page.waitForChanges();

    expect(page.rootInstance.value).toBe('2024-03-20T10:15');
    expect(spy.mock.calls[0][0].detail).toEqual({ value: '2024-03-20T10:15' });
  });

  it('the footer toggle swaps the visible date/time picker views', async () => {
    const page = await newSpecPage({
      components: [MaterialDatetimeField],
      html: `<material-datetime-field></material-datetime-field>`,
    });
    expect(page.rootInstance.view).toBe('date');
    expect(page.root!.querySelector('material-calendar')!.hasAttribute('hidden')).toBe(false);
    expect(page.root!.querySelector('material-time-picker')!.hasAttribute('hidden')).toBe(true);

    const toggle = page.root!.querySelector('.dtf__actions material-icon-button') as HTMLElement;
    toggle.click();
    await page.waitForChanges();

    expect(page.rootInstance.view).toBe('time');
    expect(page.root!.querySelector('material-calendar')!.hasAttribute('hidden')).toBe(true);
    expect(page.root!.querySelector('material-time-picker')!.hasAttribute('hidden')).toBe(false);
  });

  it('offers only typing while the window is too low for the dial', async () => {
    const media = jest.spyOn(globalThis as any, 'matchMedia').mockReturnValue({ matches: true });
    const page = await newSpecPage({
      components: [MaterialDatetimeField],
      html: `<material-datetime-field></material-datetime-field>`,
    });
    const buttons = () => page.root!.querySelectorAll('.dtf__actions material-icon-button');
    (buttons()[0] as HTMLElement).click();
    await page.waitForChanges();
    expect(buttons()).toHaveLength(1);
    expect((page.root!.querySelector('material-time-picker') as any).getAttribute('view')).toBe('input');

    media.mockRestore();
    page.win.dispatchEvent(new Event('resize'));
    await page.waitForChanges();
    expect(buttons()).toHaveLength(2);
    expect((page.root!.querySelector('material-time-picker') as any).getAttribute('view')).toBe('dial');
  });

  it('in the time view a second button switches to typing, and OK waits for a time that exists', async () => {
    const page = await newSpecPage({
      components: [MaterialDatetimeField, MaterialTimePicker],
      html: `<material-datetime-field value="2024-03-15T09:00" mode="24"></material-datetime-field>`,
    });
    const field = page.root!;
    field.querySelector('material-calendar')!
      .dispatchEvent(new CustomEvent('dateSelect', { detail: { value: '2024-03-15' }, bubbles: true }));
    const buttons = () => Array.from(field.querySelectorAll('.dtf__actions material-icon-button')) as HTMLElement[];
    expect(buttons()).toHaveLength(1);
    buttons()[0].click();
    await page.waitForChanges();
    buttons()[1].click();
    await page.waitForChanges();

    const picker = field.querySelector('material-time-picker')!;
    expect(picker.getAttribute('view')).toBe('input');
    const hour = picker.shadowRoot!.querySelector('input.field') as HTMLInputElement;
    const type = async (text: string) => {
      hour.value = text;
      hour.dispatchEvent(new Event('input', { bubbles: true }));
      await page.waitForChanges();
      (field.querySelector('material-button[variant="filled"]') as HTMLElement).click();
      await page.waitForChanges();
    };

    await type('25');
    expect(page.rootInstance.value).toBe('2024-03-15T09:00');
    buttons()[0].click(); // back to the date: OK returns to the wrong hour
    await page.waitForChanges();
    expect(page.rootInstance.view).toBe('date');
    await type('25');
    expect(page.rootInstance.view).toBe('time');
    expect(page.rootInstance.value).toBe('2024-03-15T09:00');
    await type('17');
    expect(page.rootInstance.value).toBe('2024-03-15T17:00');
  });

  it('OK shows the view with the wrong part and keeps the dialog open', async () => {
    const page = await newSpecPage({
      components: [MaterialDatetimeField],
      html: `<material-datetime-field value="2024-03-15T09:00" format="%Y-%m-%d %H:%M" mode="24" min-time="08:00" max-time="18:00"></material-datetime-field>`,
    });
    const field = page.root!;
    const close = jest.fn();
    Object.assign(field.querySelector('material-dialog')!, { show: jest.fn(), close });
    const ok = async () => {
      (field.querySelector('material-button[variant="filled"]') as HTMLElement).click();
      await page.waitForChanges();
    };
    (field.querySelector('material-textfield material-icon-button') as HTMLElement).click();
    const picker = field.querySelector('material-time-picker')!;
    picker.dispatchEvent(new CustomEvent('valueChange', { detail: { value: '19:00' } }));
    expect(page.rootInstance.view).toBe('date');
    await ok();
    expect(page.rootInstance.view).toBe('time');
    expect(field.querySelector('[role="alert"]')!.textContent).toBe('Datetime outside allowed range: 08:00 – 18:00');
    expect(page.rootInstance.value).toBe('2024-03-15T09:00');
    expect(close).not.toHaveBeenCalled();

    picker.dispatchEvent(new CustomEvent('valueChange', { detail: { value: '17:00' } }));
    await ok();
    expect(page.rootInstance.value).toBe('2024-03-15T17:00');
    expect(close).toHaveBeenCalledWith('ok');
  });
});
