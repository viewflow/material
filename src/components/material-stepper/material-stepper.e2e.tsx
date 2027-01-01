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

// Real browser: material-stepper's document-level click delegation
// (data-stepper-next/back), and its native constraint-validation gate
// (checkValidity/reportValidity against real <input>s), need real DOM/CSSOM
// semantics that mock-doc doesn't implement.

describe('material-stepper', () => {
  it('clicking a header on a completed step navigates there via a real click', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <material-stepper>
        <material-step label="One" value="one" completed></material-step>
        <material-step label="Two" value="two" active></material-step>
      </material-stepper>
    `);
    const clickSpy = await page.spyOnEvent('materialStepClick');
    const changeSpy = await page.spyOnEvent('materialStepChange');

    const firstHeader = await page.find('material-stepper >>> .header button.item:nth-of-type(1)');
    await firstHeader.click();
    await page.waitForChanges();

    expect(clickSpy).toHaveReceivedEventDetail({ index: 0, value: 'one' });
    expect(changeSpy).toHaveReceivedEventDetail({ from: 1, to: 0, fromValue: 'two', toValue: 'one' });
    expect(firstHeader.getAttribute('aria-current')).toBe('step');
  });

  it('data-stepper-next outside the stepper advances to the next step', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <material-stepper id="wiz">
        <material-step label="One" active></material-step>
        <material-step label="Two"></material-step>
      </material-stepper>
      <button data-stepper-next="wiz">Next</button>
    `);
    const changeSpy = await page.spyOnEvent('materialStepChange');
    const nextBtn = await page.find('button');
    await nextBtn.click();
    await page.waitForChanges();

    expect(changeSpy).toHaveReceivedEventDetail({ from: 0, to: 1, fromValue: '0', toValue: '1' });
    const secondHeader = await page.find('material-stepper >>> .header button.item:nth-of-type(2)');
    expect(secondHeader.getAttribute('aria-current')).toBe('step');
  });

  it('data-stepper-back navigates to the previous step without validating', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <material-stepper id="wiz">
        <material-step label="One"></material-step>
        <material-step label="Two" active>
          <input required />
        </material-step>
      </material-stepper>
      <button data-stepper-back="wiz">Back</button>
    `);
    const backBtn = await page.find('button');
    await backBtn.click();
    await page.waitForChanges();

    const firstHeader = await page.find('material-stepper >>> .header button.item:nth-of-type(1)');
    expect(firstHeader.getAttribute('aria-current')).toBe('step');
  });

  it('next() blocks on a real invalid required input and reports validity', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <material-stepper id="wiz">
        <material-step label="One" active>
          <input required />
        </material-step>
        <material-step label="Two"></material-step>
      </material-stepper>
      <button data-stepper-next="wiz">Next</button>
    `);
    const changeSpy = await page.spyOnEvent('materialStepChange');
    const nextBtn = await page.find('button');
    await nextBtn.click();
    await page.waitForChanges();

    expect(changeSpy).toHaveReceivedEventTimes(0);
    const firstHeader = await page.find('material-stepper >>> .header button.item:nth-of-type(1)');
    // Still on the first, now error-toned, step.
    expect(firstHeader.getAttribute('aria-current')).toBe('step');
    expect(firstHeader.getAttribute('class')).toContain('error');
  });

  it('next() advances once the required input is filled in', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <material-stepper id="wiz">
        <material-step label="One" active>
          <input required />
        </material-step>
        <material-step label="Two"></material-step>
      </material-stepper>
      <button data-stepper-next="wiz">Next</button>
    `);
    const input = await page.find('input');
    await input.type('hello');

    const nextBtn = await page.find('button');
    await nextBtn.click();
    await page.waitForChanges();

    const secondHeader = await page.find('material-stepper >>> .header button.item:nth-of-type(2)');
    expect(secondHeader.getAttribute('aria-current')).toBe('step');
  });

  const wizard = async (one: string, two: string, attrs = '') => {
    const page = await newE2EPage();
    await page.setContent(`
      <form><material-stepper ${attrs}>
        <material-step label="One" active>${one}</material-step>
        <material-step label="Two">${two}</material-step>
        <material-step label="Three"><input id="last"></material-step>
      </material-stepper>
      <button type="button" data-stepper-next>Next</button>
      <button type="submit">Save</button></form>
    `);
    await page.evaluate(() => document.forms[0].addEventListener('submit', (e) => {
      e.preventDefault();
      (window as any).sent = true;
    }));
    const settle = async () => {
      await page.waitForChanges();
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 20))));
      await page.waitForChanges();
    };
    return {
      page,
      settle,
      press: async (selector: string) => { await (await page.find(selector)).click(); await settle(); },
      header: async (n: number) => {
        await (await page.find(`material-stepper >>> .header button.item:nth-of-type(${n})`)).click();
        await settle();
      },
      state: () => page.evaluate(() => {
        const steps = Array.from(document.querySelectorAll('material-step')) as any[];
        return steps.map((s) => [s.active && 'active', s.completed && 'completed', s.error && 'error'].filter(Boolean).join(' '));
      }),
      focus: () => page.evaluate(() => document.activeElement!.id),
    };
  };

  it('goes to the step with the invalid control when the form is sent', async () => {
    const w = await wizard('<input id="a" required value="x">', '<material-textfield id="b" label="B" required value="y"></material-textfield>');
    await w.press('[data-stepper-next]');
    await w.press('[data-stepper-next]');
    expect(await w.state()).toEqual(['completed', 'completed', 'active']);
    await w.page.evaluate(() => {
      (document.querySelector('#a') as any).value = '';
      (document.querySelector('#b') as any).value = '';
    });
    await w.settle();
    await w.press('[type=submit]');
    expect(await w.state()).toEqual(['active completed error', 'completed error', '']);
    expect(await w.focus()).toBe('a');

    await w.page.keyboard.type('fixed');
    await w.settle();
    expect(await w.state()).toEqual(['active completed', 'completed error', '']);
    await w.press('[type=submit]');
    expect(await w.state()).toEqual(['completed', 'active completed error', '']);
    expect(await w.focus()).toBe('b');
    await w.page.keyboard.type('fixed');
    await w.settle();
    await w.press('[type=submit]');
    expect(await w.page.evaluate(() => (window as any).sent)).toBe(true);
  });

  it('a header ahead is only for valid steps in linear mode', async () => {
    const w = await wizard('<input id="a" required value="x">', '<input id="b" required value="y">');
    await w.press('[data-stepper-next]');
    await w.press('[data-stepper-next]');
    await w.header(1);
    await w.page.evaluate(() => { (document.querySelector('#b') as any).value = ''; });
    await w.header(2);
    await w.header(1);
    await w.page.evaluate(() => { (document.querySelector('#a') as any).value = ''; });
    await w.page.evaluate(() => { (document.querySelectorAll('material-step')[1] as any).completed = true; });
    await w.settle();
    await w.header(2);
    expect(await w.state()).toEqual(['active completed error', 'completed', '']);
    await w.page.keyboard.type('x');
    await w.settle();
    await w.page.evaluate(() => { (document.querySelectorAll('material-step')[2] as any).completed = true; });
    await w.settle();
    await w.header(3);
    expect(await w.state()).toEqual(['completed', 'active completed error', 'completed']);
    expect(await w.focus()).toBe('b');
  });

  it('shows all errors of a step at once, with the focus on the first', async () => {
    const w = await wizard(`
      <material-textfield id="a" label="A" required></material-textfield>
      <material-textfield id="b" label="B" required></material-textfield>
      <material-switch id="c" required>C</material-switch>
      <material-transfer id="d" required><material-option value="1">One</material-option></material-transfer>
    `, '');
    await w.press('[data-stepper-next]');
    expect(await w.state()).toEqual(['active error', '', '']);
    expect(await w.focus()).toBe('a');
    const invalid = await w.page.evaluate(() => ['a', 'b', 'd'].map((id) =>
      !!document.getElementById(id)!.shadowRoot!.querySelector('[aria-invalid=true]')));
    expect(invalid).toEqual([true, true, true]);
    expect(await w.page.evaluate(() => (document.querySelector('#d') as any).checkValidity())).toBe(false);
  });
});
