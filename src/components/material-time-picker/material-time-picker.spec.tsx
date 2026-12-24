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
import { MaterialTimePicker } from './material-time-picker';

const render = async (attrs: string) => {
  const page = await newSpecPage({
    components: [MaterialTimePicker],
    html: `<material-time-picker ${attrs}></material-time-picker>`,
  });
  const root = page.root!.shadowRoot!;
  const on = (event: string) => {
    const spy = jest.fn();
    page.root!.addEventListener(event, spy);
    return spy;
  };
  const all = (selector: string) => Array.from(root.querySelectorAll(selector)) as HTMLElement[];
  const marks = () => all('.face > .mark') as HTMLButtonElement[];
  const mark = (text: string) => marks().find((el) => el.textContent === text)!;
  const click = async (el: HTMLElement) => {
    el.click();
    await page.waitForChanges();
  };
  return { page, picker: page.rootInstance as MaterialTimePicker, on, all, marks, mark, click };
};

describe('material-time-picker', () => {
  it('renders the dial with a field for the hour, which is being picked, and for the minute', async () => {
    const { page, all, marks, mark } = await render('value="08:30" mode="24"');
    expect(page.root!.getAttribute('view')).toBe('dial');
    expect(all('.field').map((el) => [el.textContent, el.getAttribute('aria-label'), el.getAttribute('aria-pressed')]))
      .toEqual([['08', 'Hour 08', 'true'], ['30', 'Minute 30', 'false']]);
    expect(marks()).toHaveLength(24);
    expect(mark('8').getAttribute('tabindex')).toBe('0');
  });

  it('a click on a number changes the hour, emits valueChange and goes on to the minutes', async () => {
    const { picker, on, all, marks, mark, click } = await render('value="08:30" mode="24"');
    const change = on('valueChange');

    await click(mark('9'));

    expect(picker.value).toBe('09:30');
    expect(change.mock.calls.map(([e]) => e.detail)).toEqual([{ value: '09:30' }]);
    expect(all('.field').map((el) => el.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
    expect(marks()).toHaveLength(12);
  });

  it('arrow keys move between the numbers that may be picked', async () => {
    const { page, marks, mark } = await render('value="09:00" mode="12" maximum="10:00"');
    const press = async (key: string) => {
      marks().find((el) => el.getAttribute('tabindex') === '0')!
        .dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      await page.waitForChanges();
    };

    await press('ArrowRight');
    expect(mark('10').getAttribute('tabindex')).toBe('0');
    await press('ArrowDown');
    expect(mark('11').hasAttribute('disabled')).toBe(true);
    expect(mark('12').getAttribute('tabindex')).toBe('0');
    await press('ArrowLeft');
    expect(mark('10').getAttribute('tabindex')).toBe('0');
  });

  it('precision sets the numbers of the minute dial', async () => {
    const { picker, marks, mark, click, all } = await render('value="08:00" mode="24" precision="00:15"');
    await click(all('.field')[1]);
    expect(marks().map((el) => el.textContent)).toEqual(['00', '15', '30', '45']);

    await click(mark('15'));
    expect(picker.value).toBe('08:15');
  });

  it('stays within minimum and maximum', async () => {
    const { picker, mark, click } = await render('value="06:50" mode="24" minimum="09:00" maximum="17:30"');
    expect(picker.value).toBe('09:00');
    expect(mark('8').hasAttribute('disabled')).toBe(true);
    expect(mark('18').hasAttribute('disabled')).toBe(true);

    // 17:50 is not allowed, 17:00 is.
    picker.value = '10:50';
    await click(mark('17'));
    expect(picker.value).toBe('17:00');
  });

  it('12-hour mode has an AM/PM choice, which keeps the time of the clock', async () => {
    const { picker, all, click } = await render('value="08:30" mode="12"');
    const [am, pm] = all('.period');
    expect([am, pm].map((el) => el.getAttribute('aria-checked'))).toEqual(['true', 'false']);

    await click(pm);

    expect(picker.value).toBe('20:30');
    expect(all('.field')[0].textContent).toBe('08');
  });

  it('input view: a typed hour and minute change the value', async () => {
    const { page, picker, all } = await render('value="08:30" mode="24" view="input"');
    const type = async (index: number, text: string) => {
      const input = all('input.field')[index] as HTMLInputElement;
      input.value = text;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await page.waitForChanges();
    };

    await type(0, '9');
    await type(1, '45');
    expect(picker.value).toBe('09:45');
  });

  it('input view: OK waits until a time that does not exist is corrected', async () => {
    const { page, picker, on, all, click } = await render('value="08:30" mode="24" view="input"');
    const okSpy = on('pickerOk');
    const [hour] = all('input.field') as HTMLInputElement[];
    const [, ok] = all('material-button');
    const type = async (text: string) => {
      hour.value = text;
      hour.dispatchEvent(new Event('input', { bubbles: true }));
      await page.waitForChanges();
    };

    await type('25');
    expect(hour.getAttribute('aria-invalid')).toBe('true');
    expect(all('[role="alert"]')).toHaveLength(1);
    await click(ok);
    expect(okSpy).not.toHaveBeenCalled();
    expect(picker.value).toBe('08:30');

    await type('23');
    expect(hour.hasAttribute('aria-invalid')).toBe(false);
    await click(ok);
    expect(okSpy.mock.calls[0][0].detail).toEqual({ value: '23:30' });
  });

  it('the view button emits viewChange; hide-actions leaves nothing else below', async () => {
    const { picker, on, all, click } = await render('value="08:30" hide-actions');
    const viewSpy = on('viewChange');

    await click(all('material-icon-button')[0]);

    expect(picker.view).toBe('input');
    expect(viewSpy.mock.calls[0][0].detail).toEqual({ view: 'input' });
    expect(all('material-button')).toHaveLength(0);
  });

  it('has only the fields while the window is too low for the dial', async () => {
    const media = jest.spyOn(globalThis as any, 'matchMedia').mockReturnValue({ matches: true });
    const { page, picker, all } = await render('value="08:30"');
    expect([all('.face').length, all('input.field').length, all('material-icon-button').length]).toEqual([0, 2, 0]);
    expect(picker.view).toBe('dial');

    media.mockRestore();
    page.win.dispatchEvent(new Event('resize'));
    await page.waitForChanges();
    expect([all('.face').length, all('input.field').length, all('material-icon-button').length]).toEqual([1, 0, 1]);
  });

  it('Cancel and OK emit pickerCancel and pickerOk with the current value', async () => {
    const { on, all, click } = await render('value="08:30"');
    const cancelSpy = on('pickerCancel');
    const okSpy = on('pickerOk');

    const [cancel, ok] = all('material-button');
    await click(cancel);
    await click(ok);

    expect(cancelSpy).toHaveBeenCalledTimes(1);
    expect(okSpy.mock.calls[0][0].detail).toEqual({ value: '08:30' });
  });
});
