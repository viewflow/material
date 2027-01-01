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

import { E2EPage, newE2EPage } from '@stencil/core/testing';

// Real browser, not newSpecPage: material-textfield is formAssociated and
// calls this.internals.setFormValue() unconditionally from connectedCallback.
// Neither Stencil's mock-doc nor jsdom implement ElementInternals'
// form-association methods, so any render of a formAssociated component
// throws outside a real browser — see docs/agents/testing.md.

describe('material-textfield', () => {
  it('renders label/placeholder and reflects the value prop into the inner input', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <material-textfield label="Name" placeholder="Enter name" value="Ada"></material-textfield>
    `);
    const el = await page.find('material-textfield');
    const input = await page.find('material-textfield >>> input');
    expect(input.getAttribute('placeholder')).toBe('Enter name');
    expect(await el.getProperty('value')).toBe('Ada');
    expect(await input.getProperty('value')).toBe('Ada');
    const label = await page.find('material-textfield >>> label');
    expect(label).toEqualText('Name');
  });

  it('disabled prop disables the inner input', async () => {
    const page = await newE2EPage();
    await page.setContent(`<material-textfield disabled></material-textfield>`);
    const input = await page.find('material-textfield >>> input');
    expect(input.getAttribute('disabled')).not.toBeNull();
  });

  it('required prop reflects onto the host and the inner input, and shows the "*" mark', async () => {
    const page = await newE2EPage();
    await page.setContent(`<material-textfield label="Name" required></material-textfield>`);
    const el = await page.find('material-textfield');
    const input = await page.find('material-textfield >>> input');
    expect(el.getAttribute('required')).not.toBeNull();
    expect(input.getAttribute('required')).not.toBeNull();
    const label = await page.find('material-textfield >>> label');
    expect(label).toEqualText('Name *');
    // The star is for the eyes, and nothing is wrong with the field yet
    const box = (await page.accessibility.snapshot())!.children!.find(({ role }) => role === 'textbox')!;
    expect(box.name).toBe('Name');
    expect(input.getAttribute('aria-invalid')).toBe('false');
  });

  it('the label makes room for text that is not a value, and for the format of a date', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <material-textfield id="number" type="number" label="Age"></material-textfield>
      <material-textfield id="date" type="date" label="Birthday"></material-textfield>
    `);
    const floats = (id: string) => page.$eval(id, (el) => !!el.shadowRoot!.querySelector('.floated'));
    expect(await floats('#date')).toBe(true);
    expect(await floats('#number')).toBe(false);
    await page.focus('#number');
    await page.keyboard.type('-');
    await page.waitForChanges();
    expect(await floats('#number')).toBe(true);
    await page.keyboard.press('Backspace');
    await page.waitForChanges();
    expect(await floats('#number')).toBe(false);
  });

  it('type=email reflects to the inner input', async () => {
    const page = await newE2EPage();
    await page.setContent(`<material-textfield type="email"></material-textfield>`);
    const input = await page.find('material-textfield >>> input');
    expect(input.getAttribute('type')).toBe('email');
  });

  it('helpText renders as supporting text wired to aria-describedby', async () => {
    const page = await newE2EPage();
    await page.setContent(`<material-textfield help-text="A hint"></material-textfield>`);
    const input = await page.find('material-textfield >>> input');
    expect(input.getAttribute('aria-describedby')).toBe('description');
    const description = await page.find('material-textfield >>> #description');
    expect(description).toEqualText('A hint');
  });

  it('error + errorText renders the inline error with aria-invalid and role=alert', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <material-textfield help-text="A hint" error error-text="Bad value"></material-textfield>
    `);
    const input = await page.find('material-textfield >>> input');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    const description = await page.find('material-textfield >>> [role="alert"] #description');
    // errorText wins over helpText while in error.
    expect(description).toEqualText('Bad value');
  });

  it('passwordToggle: type=password gets a visibility toggle that flips the input type', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <material-textfield type="password" password-toggle value="secret"></material-textfield>
    `);
    let input = await page.find('material-textfield >>> input');
    expect(input.getAttribute('type')).toBe('password');

    const toggleButton = await page.find('material-textfield >>> material-icon-button >>> button');
    await toggleButton.click();
    await page.waitForChanges();

    input = await page.find('material-textfield >>> input');
    expect(input.getAttribute('type')).toBe('text');
  });

  it('emits valueInput on every keystroke and valueChange (+ native change) when the input commits', async () => {
    const page = await newE2EPage();
    await page.setContent(`<material-textfield label="Name"></material-textfield>`);
    const valueInput = await page.spyOnEvent('valueInput');
    const valueChange = await page.spyOnEvent('valueChange');
    const nativeChange = await page.spyOnEvent('change');
    const el = await page.find('material-textfield');
    const input = await page.find('material-textfield >>> input');

    await input.click();
    await input.type('Hi');
    await page.waitForChanges();

    expect(valueInput).toHaveReceivedEventTimes(2);
    expect(valueInput).toHaveReceivedEventDetail({ value: 'Hi' });
    expect(await el.getProperty('value')).toBe('Hi');

    await page.keyboard.press('Tab');
    await page.waitForChanges();

    expect(valueChange).toHaveReceivedEventTimes(1);
    expect(valueChange).toHaveReceivedEventDetail({ value: 'Hi' });
    expect(nativeChange).toHaveReceivedEventTimes(1);
  });

  it('focusInput() focuses the inner input, not a slotted trailing control', async () => {
    const page = await newE2EPage();
    await page.setContent(`<material-textfield label="Name"></material-textfield>`);
    const el = await page.find('material-textfield');
    await el.callMethod('focusInput');
    await page.waitForChanges();
    const activeId = await page.evaluate(() =>
      document.querySelector('material-textfield')?.shadowRoot?.activeElement?.id,
    );
    expect(activeId).toBe('input');
  });

  it('select() selects all the text in the input', async () => {
    const page = await newE2EPage();
    await page.setContent(`<material-textfield value="abc"></material-textfield>`);
    const el = await page.find('material-textfield');
    await el.callMethod('select');
    await page.waitForChanges();
    const range = await el.callMethod('getSelectionRange');
    expect(range.start).toBe(0);
    expect(range.end).toBe(3);
  });

  it('setSelectionRange()/getSelectionRange() round-trip, and setRangeText() edits value', async () => {
    const page = await newE2EPage();
    await page.setContent(`<material-textfield value="Hello world"></material-textfield>`);
    const el = await page.find('material-textfield');

    await el.callMethod('setSelectionRange', 0, 5, 'forward');
    await page.waitForChanges();
    const range = await el.callMethod('getSelectionRange');
    expect(range).toEqual({ start: 0, end: 5, direction: 'forward' });

    await el.callMethod('setRangeText', 'Hi', 0, 5, 'end');
    await page.waitForChanges();
    expect(await el.getProperty('value')).toBe('Hi world');
  });

  it('form participation: contributes name/value to FormData', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <form id="f"><material-textfield name="email"></material-textfield></form>
    `);
    const input = await page.find('material-textfield >>> input');
    const formValue = () =>
      page.evaluate(() =>
        new FormData(document.getElementById('f') as HTMLFormElement).get('email'));

    expect(await formValue()).toBe('');

    await input.click();
    await input.type('a@b.com');
    await page.waitForChanges();
    expect(await formValue()).toBe('a@b.com');
  });

  it('a native form reset restores the default value', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <form id="f"><material-textfield name="email" value="a@b.com"></material-textfield></form>
    `);
    const el = await page.find('material-textfield');
    const input = await page.find('material-textfield >>> input');

    await input.click();
    await input.type('x');
    await page.waitForChanges();
    expect(await el.getProperty('value')).toBe('a@b.comx');

    await page.evaluate(() => (document.getElementById('f') as HTMLFormElement).reset());
    await page.waitForChanges();
    expect(await el.getProperty('value')).toBe('a@b.com');
  });

  it('a fieldset disabling the form disables the textfield', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <form><fieldset id="fs"><material-textfield name="x"></material-textfield></fieldset></form>
    `);
    const input = await page.find('material-textfield >>> input');
    expect(input.getAttribute('disabled')).toBeNull();

    await page.evaluate(() => ((document.getElementById('fs') as HTMLFieldSetElement).disabled = true));
    await page.waitForChanges();
    const inputAfter = await page.find('material-textfield >>> input');
    expect(inputAfter.getAttribute('disabled')).not.toBeNull();
  });

  it('required + empty is invalid; reportValidity() paints the inline MD3 error', async () => {
    const page = await newE2EPage();
    await page.setContent(`<material-textfield label="Name" required></material-textfield>`);
    const el = await page.find('material-textfield');

    expect(await el.callMethod('checkValidity')).toBe(false);

    const reported = await el.callMethod('reportValidity');
    expect(reported).toBe(false);
    await page.waitForChanges();

    const input = await page.find('material-textfield >>> input');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(await page.find('material-textfield >>> [role="alert"] #description')).not.toBeNull();
  });

  it('setCustomValidity() forces invalid until cleared with an empty string', async () => {
    const page = await newE2EPage();
    await page.setContent(`<material-textfield value="x"></material-textfield>`);
    const el = await page.find('material-textfield');
    expect(await el.callMethod('checkValidity')).toBe(true);

    await el.callMethod('setCustomValidity', 'Nope');
    await page.waitForChanges();
    expect(await el.callMethod('checkValidity')).toBe(false);

    await el.callMethod('setCustomValidity', '');
    await page.waitForChanges();
    expect(await el.callMethod('checkValidity')).toBe(true);
  });

  it('Enter submits the form when a submit button is present', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <form id="f">
        <material-textfield name="q"></material-textfield>
        <button type="submit">Go</button>
      </form>
    `);
    await page.evaluate(() => {
      (document.getElementById('f') as HTMLFormElement).addEventListener('submit', (e) =>
        e.preventDefault(),
      );
    });
    const submitSpy = await page.spyOnEvent('submit');
    const input = await page.find('material-textfield >>> input');
    await input.click();
    await input.press('Enter');
    await page.waitForChanges();
    expect(submitSpy).toHaveReceivedEventTimes(1);
  });

  it('gets as narrow as its column, and is 56px high whatever its type', async () => {
    const page = await newE2EPage();
    const field = (type: string) => `<material-textfield type="${type}" label="L"></material-textfield>`;
    await page.setContent(`
      <div style="display: grid; grid-template-columns: 1fr 1fr; width: 160px">${field('text')}${field('number')}</div>
      ${field('date')}${field('time')}${field('color')}`);
    await page.waitForChanges();

    const boxes = await page.evaluate(() => Array.from(document.querySelectorAll('material-textfield')).map((host) => {
      const { width, height } = host.shadowRoot!.querySelector('.field')!.getBoundingClientRect();
      return [width, height];
    }));
    expect(boxes.slice(0, 2).map(([width]) => width)).toEqual([80, 80]);
    expect(boxes.map(([, height]) => height)).toEqual(Array(5).fill(56));
  });

  it('the browser draws its own date icon for the theme class', async () => {
    const page = await newE2EPage();
    const field = '<material-textfield type="date" label="L"></material-textfield>';
    await page.setContent(`<div class="light">${field}</div><div class="dark">${field}</div>`);
    await page.addStyleTag({ path: 'src/theme/system.css' });

    const schemes = await page.evaluate(() => Array.from(document.querySelectorAll('material-textfield')).map((host) =>
      getComputedStyle(host.shadowRoot!.querySelector('input')!).colorScheme));
    expect(schemes).toEqual(['light', 'dark']);
  });

  it('a press anywhere in the box focuses the input, and the ring is for Tab alone', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <style>:root { --md-sys-color-outline-variant: #ccc; --md-sys-color-primary: #00f; }</style>
      <material-textfield label="Name" leading-icon="person"></material-textfield>
    `);
    const state = () =>
      page.evaluate(() => {
        const root = document.querySelector('material-textfield')!.shadowRoot!;
        const { outlineWidth } = getComputedStyle(root.querySelector('.field')!);
        return [root.activeElement?.id, outlineWidth];
      });

    await page.keyboard.press('Tab');
    expect(await state()).toEqual(['input', '3px']);
    await page.keyboard.press('Tab');
    expect(await state()).toEqual([null, '1px']);

    const [x, y] = await page.evaluate(() => {
      const box = document.querySelector('material-textfield')!.getBoundingClientRect();
      return [box.left + 20, box.top + 28];
    });
    await page.mouse.click(x, y);
    expect(await state()).toEqual(['input', '1px']);
  });
});

// These all draw the box of utils/field.css, held here to Google's
// md.comp.text-fields tokens.
describe('states of the text fields', () => {
  const OPTION = '<material-option value="a" selected>A</material-option>';
  const FIELDS: { [name: string]: (attrs: string) => string } = {
    textfield: (attrs) => `<material-textfield ${attrs} trailing-icon="info"></material-textfield>`,
    textarea: (attrs) => `<material-textarea ${attrs} trailing-icon="info"></material-textarea>`,
    select: (attrs) => `<material-select ${attrs}>${OPTION}</material-select>`,
    'multiple select': (attrs) => `<material-select multiple ${attrs}>${OPTION}</material-select>`,
    autocomplete: (attrs) => `<material-autocomplete ${attrs}>${OPTION}</material-autocomplete>`,
    'multiple autocomplete': (attrs) => `<material-autocomplete multiple ${attrs}>${OPTION}</material-autocomplete>`,
  };
  const ROLES = [
    'surface-container', 'outline-variant', 'on-surface', 'on-surface-variant',
    'primary', 'error', 'on-error', 'error-container', 'secondary-container', 'on-secondary-container',
  ];
  const PALETTE = `<style>:root {
    ${ROLES.map((role, i) => `--md-sys-color-${role}: rgb(${i + 1}, 0, 0);`).join(' ')}
    --md-focus-ring-width: 3px;
  }</style>`;
  const color = (role: string) => `var(--md-sys-color-${role})`;
  const mix = (role: string, percent: number, over = 'transparent') =>
    `color-mix(in srgb, ${color(role)} ${percent}%, ${over})`;

  const soft = color('on-surface-variant');
  const dim = mix('on-surface', 38);
  const ring = color('primary');
  const error = color('error');
  // The box, its line, and the color shared by the label, the trailing icon and
  // the text below.
  const LOOKS: { [variant: string]: { [state: string]: string[] } } = {
    filled: {
      rest: [color('surface-container'), 'transparent', soft],
      hover: [mix('on-surface', 8, color('surface-container')), 'transparent', soft],
      tab: [mix('on-surface', 10, color('surface-container')), ring, soft],
      error: [color('error-container'), 'transparent', error],
      'error hover': [mix('on-error', 8, color('error-container')), 'transparent', error],
      'error tab': [mix('on-error', 10, color('error-container')), ring, error],
      'disabled hover': [mix('on-surface', 10), 'transparent', dim],
    },
    outlined: {
      rest: ['transparent', color('outline-variant'), soft],
      hover: [mix('on-surface', 8), color('outline-variant'), soft],
      tab: [mix('on-surface', 10), ring, soft],
      error: ['transparent', error, error],
      'error hover': [mix('on-error', 8), error, error],
      'error tab': [mix('on-error', 10), ring, error],
      'disabled hover': ['transparent', mix('on-surface', 12), dim],
    },
  };

  // Computes the colors as the browser does, so that they can be compared.
  const compute = (page: E2EPage, colors: string[]) =>
    page.evaluate((list) => {
      const probe = document.body.appendChild(document.createElement('i'));
      const computed = list.map((value) => {
        probe.style.color = value;
        return getComputedStyle(probe).color;
      });
      probe.remove();
      return computed;
    }, colors);

  // Puts the nth field of the page into a state with the real mouse and keyboard.
  const paint = async (page: E2EPage, index: number, state: string) => {
    if (state.endsWith('tab')) await page.keyboard.press('Tab');
    const [x, y] = await page.evaluate((i, focused) => {
      const host = document.querySelectorAll('[label]')[i];
      const root = host.shadowRoot!;
      const control = root.querySelector<HTMLElement>('#input')!;
      if (focused) control.focus();
      else control.blur();
      const box = root.querySelector('.field')!.getBoundingClientRect();
      return [box.left + 4, box.top + 4];
    }, index, state.endsWith('tab'));
    await page.mouse.move(state.endsWith('hover') ? x : 0, state.endsWith('hover') ? y : 0);
    await page.waitForChanges();

    return page.evaluate((i) => {
      const root = document.querySelectorAll('[label]')[i].shadowRoot!;
      const button = root.querySelector('material-icon-button')?.shadowRoot;
      root.getAnimations().forEach((animation) => animation.finish());
      button?.getAnimations().forEach((animation) => animation.finish());

      const style = (selector: string, from: ShadowRoot = root) => getComputedStyle(from.querySelector(selector)!);
      const { backgroundColor, outlineColor, outlineWidth } = style('.field');
      return {
        box: backgroundColor,
        line: [outlineColor, outlineWidth],
        tones: [style('.label').color, style('#description').color,
          (button ? style('[part="visual"]', button) : style('.trailing')).color],
        // A textarea has none.
        leading: root.querySelector('.leading') && style('.leading').color,
      };
    }, index);
  };

  for (const name of Object.keys(FIELDS)) {
    for (const variant of Object.keys(LOOKS)) {
      it(`${name}, ${variant}: every state has Google's colors`, async () => {
        const page = await newE2EPage();
        const attrs = `label="L" help-text="H" error-text="E" leading-icon="add" variant="${variant}"`;
        await page.setContent(`
          ${PALETTE}<style>body { display: grid; gap: 1rem; margin: 1rem; }</style>
          ${FIELDS[name](attrs)}
          ${FIELDS[name](`${attrs} error`)}
          ${FIELDS[name](`${attrs} error disabled`)}
        `);
        await page.waitForChanges();

        for (const state of Object.keys(LOOKS[variant])) {
          const index = state.startsWith('disabled') ? 2 : state.startsWith('error') ? 1 : 0;
          const [box, line, tone, leading] =
            await compute(page, [...LOOKS[variant][state], index === 2 ? dim : soft]);
          expect({ state, ...await paint(page, index, state) }).toEqual({
            state, box, line: [line, state.endsWith('tab') ? '3px' : '1px'], tones: [tone, tone, tone],
            leading: name === 'textarea' ? null : leading,
          });
        }
      });
    }
  }

  it('chips in a field are the colors of an input chip, disabled included', async () => {
    const page = await newE2EPage();
    const fields = ['multiple select', 'multiple autocomplete'].map((name) => FIELDS[name]);
    await page.setContent(PALETTE + fields.map((field) => field('label="L"') + field('label="L" disabled')).join(''));
    await page.waitForChanges();

    const painted = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[label]')).map((host) => {
        const style = (selector: string) => getComputedStyle(host.shadowRoot!.querySelector(selector)!);
        return [style('.chip').backgroundColor, style('.chip').color, style('.chip-remove').color];
      }),
    );
    const [box, text, dimBox, dimText] = await compute(page, [
      color('secondary-container'), color('on-secondary-container'), mix('on-surface', 10), dim,
    ]);
    const enabled = [box, text, text];
    const disabled = [dimBox, dimText, dimText];
    expect(painted).toEqual([enabled, disabled, enabled, disabled]);
  });

  it('forced colors draw a line around the filled box, and the ring', async () => {
    const page = await newE2EPage();
    await page.setContent(`${PALETTE}${FIELDS.textfield('label="L" variant="filled" leading-icon="add" help-text="H"')}`);
    const client = await (page as any).target().createCDPSession();
    await client.send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] });
    await page.waitForChanges();

    const [text, highlight] = await compute(page, ['CanvasText', 'Highlight']);
    expect((await paint(page, 0, 'rest')).line).toEqual([text, '1px']);
    expect((await paint(page, 0, 'tab')).line).toEqual([highlight, '3px']);
  });
});

describe('material-textfield native constraints', () => {
  const open = async (attrs: string) => {
    const page = await newE2EPage();
    await page.setContent(`<form><material-textfield name="f" label="F" ${attrs}></material-textfield></form>`);
    const check = async (value: string) => {
      (await page.find('material-textfield')).setProperty('value', value);
      await page.waitForChanges();
      return page.evaluate(() => document.querySelector('form')!.checkValidity());
    };
    return { page, check };
  };

  it.each([
    ['pattern="[A-Z]{2,8}"', ['ABC'], ['abc', 'A']],
    ['type="number" min="2" max="10" step="2"', ['4', '10'], ['21', '3', '0']],
    ['type="email" multiple', ['a@example.com,b@example.com'], ['a@example.com,b']],
    ['type="email"', ['a@example.com'], ['a@example.com,b@example.com']],
  ])('%s', async (attrs, good, bad) => {
    const { check } = await open(attrs);
    for (const value of good) expect([value, await check(value)]).toEqual([value, true]);
    for (const value of bad) expect([value, await check(value)]).toEqual([value, false]);
  });

  it('follows an attribute that changes or goes away, and says what is wrong in the field', async () => {
    const { page, check } = await open('pattern="[A-Z]+"');
    const set = async (value: string | null) => {
      await page.evaluate((v) => {
        const el = document.querySelector('material-textfield')!;
        if (v === null) el.removeAttribute('pattern');
        else el.setAttribute('pattern', v);
      }, value);
      await page.waitForChanges();
    };
    const supporting = () => page.evaluate(() =>
      document.querySelector('material-textfield')!.shadowRoot!.querySelector('#description')?.textContent ?? '');
    expect(await check('abc')).toBe(false);
    await page.evaluate(() => document.querySelector('form')!.reportValidity());
    await page.waitForChanges();
    expect(await supporting()).not.toBe('');
    await set('[a-z]+');
    expect(await check('abc')).toBe(true);
    await page.waitForChanges();
    expect(await supporting()).toBe('');
    await set('[0-9]+');
    expect(await check('abc')).toBe(false);
    await set(null);
    expect(await check('abc')).toBe(true);
  });
});
