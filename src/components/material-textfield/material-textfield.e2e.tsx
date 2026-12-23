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
    const description = await page.find('material-textfield >>> #description');
    expect(description.getAttribute('role')).toBe('alert');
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
    const description = await page.find('material-textfield >>> #description');
    expect(description.getAttribute('role')).toBe('alert');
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

  // Expected values are Google's md.comp.{outlined,filled}-text-field.disabled.* tokens.
  it('disabled: label, input, icon and supporting text are on-surface at 38%', async () => {
    const page = await newE2EPage();
    const attrs = 'label="L" value="V" help-text="H" leading-icon="add" disabled';
    await page.setContent(`
      <style>:root { --md-sys-color-on-surface: rgb(0, 0, 0); }</style>
      <material-textfield ${attrs}></material-textfield>
      <material-textfield ${attrs} variant="filled"></material-textfield>
    `);

    const painted = await page.evaluate(() =>
      Array.from(document.querySelectorAll('material-textfield')).map((el) => {
        const style = (selector: string) => getComputedStyle(el.shadowRoot!.querySelector(selector)!);
        return Array.from(new Set(['.label', '.input', '.icon', '#description'].map((selector) => style(selector).color)));
      }),
    );
    expect(painted).toEqual([['color(srgb 0 0 0 / 0.38)'], ['color(srgb 0 0 0 / 0.38)']]);
  });
});

// material-textarea, material-select and material-autocomplete draw the same
// frame on their own, so all four are held to Google's tokens here:
// md.comp.{filled,outlined}-{text-field,select,autocomplete}.
describe('states of the text fields', () => {
  const OPTION = '<material-option value="a" selected>A</material-option>';
  const FIELDS: { [name: string]: (attrs: string) => string } = {
    textfield: (attrs) => `<material-textfield ${attrs} trailing-icon="info"></material-textfield>`,
    textarea: (attrs) => `<material-textarea ${attrs} trailing-icon="info"></material-textarea>`,
    select: (attrs) => `<material-select ${attrs}>${OPTION}</material-select>`,
    'multiple select': (attrs) => `<material-select multiple ${attrs}>${OPTION}</material-select>`,
    autocomplete: (attrs) => `<material-autocomplete ${attrs}>${OPTION}</material-autocomplete>`,
  };
  const ROLES = ['primary', 'error', 'on-error-container', 'on-surface', 'on-surface-variant', 'outline'];
  const PALETTE = ROLES.map((role, i) => `--md-sys-color-${role}: rgb(${i + 1}, 0, 0);`).join(' ');

  // Puts the nth field of the page into a state with the real mouse and focus,
  // then names the color role of each part.
  const paint = async (page: E2EPage, index: number, state: 'rest' | 'hover' | 'focus') => {
    const [x, y] = await page.evaluate((i, focused) => {
      const host = document.querySelectorAll('[label]')[i];
      const root = host.shadowRoot!.querySelector('material-textfield')?.shadowRoot ?? host.shadowRoot!;
      const target = root.querySelector<HTMLElement>('#input, .query, .shell[tabindex]')!;
      if (focused) target.focus();
      else target.blur();
      const box = host.getBoundingClientRect();
      return [box.left + box.width / 2, box.top + 20];
    }, index, state === 'focus');
    await page.mouse.move(state === 'hover' ? x : 0, state === 'hover' ? y : 0);
    await page.waitForChanges();

    return page.evaluate((i, roles) => {
      const outer = document.querySelectorAll('[label]')[i].shadowRoot!;
      const root = outer.querySelector('material-textfield')?.shadowRoot ?? outer;
      const arrow = outer.querySelector('material-icon-button')?.shadowRoot;
      root.getAnimations().forEach((animation) => animation.finish());
      arrow?.getAnimations().forEach((animation) => animation.finish());

      const style = (selector: string, from: ShadowRoot = root) => {
        const el = from.querySelector(selector);
        return el && getComputedStyle(el);
      };
      const role = (color?: string) => (color ? roles[parseInt(color.slice(4), 10) - 1] ?? color : null);
      const underline = style('.indicator');
      const outline = style('.fieldset');
      return {
        label: role(style('.label, .field-label')?.color),
        line: underline
          ? `${underline.height} ${role(underline.backgroundColor)}`
          : `${outline!.borderTopWidth} ${role(outline!.borderTopColor)}`,
        leading: role(style('.icon.leading, .leading-icon')?.color),
        trailing: role((arrow ? style('[part="visual"]', arrow) : style('.icon.trailing, .trailing'))?.color),
      };
    }, index, ROLES);
  };

  for (const name of Object.keys(FIELDS)) {
    for (const variant of ['filled', 'outlined']) {
      it(`${name}, ${variant}: 3dp line in focus only, an error darkens on hover`, async () => {
        const page = await newE2EPage();
        const attrs = `label="L" leading-icon="add" variant="${variant}"`;
        await page.setContent(`
          <style>:root { ${PALETTE} }</style>
          ${FIELDS[name](attrs)}
          ${FIELDS[name](`${attrs} error`)}
        `);
        await page.waitForChanges();

        const muted = 'on-surface-variant';
        const leading = name === 'textarea' ? null : muted;
        const underlined = variant === 'filled';
        expect(await paint(page, 0, 'rest')).toEqual({
          label: muted, line: `1px ${underlined ? muted : 'outline'}`, leading, trailing: muted,
        });
        expect(await paint(page, 0, 'hover')).toEqual({
          label: underlined || name === 'autocomplete' ? muted : 'on-surface',
          line: '1px on-surface', leading, trailing: muted,
        });
        expect(await paint(page, 0, 'focus')).toEqual({
          label: 'primary', line: '3px primary', leading,
          trailing: name.endsWith('select') ? 'primary' : muted,
        });

        expect(await paint(page, 1, 'rest')).toEqual({
          label: 'error', line: '1px error', leading, trailing: 'error',
        });
        expect(await paint(page, 1, 'hover')).toEqual({
          label: 'on-error-container', line: '1px on-error-container', leading, trailing: 'on-error-container',
        });
        expect(await paint(page, 1, 'focus')).toEqual({
          label: 'error', line: '3px error', leading, trailing: 'error',
        });
      });
    }
  }

  it('the outline does not cross the label at a fractional screen scale', async () => {
    const page = await newE2EPage();
    await page.setViewport({ width: 600, height: 600, deviceScaleFactor: 1.25 });
    await page.setContent(`
      <style>
        :root { --md-sys-color-outline: #000; --md-sys-color-on-surface-variant: transparent; }
        body { display: grid; gap: 1rem; background: #fff; }
      </style>
      ${Object.keys(FIELDS).map((name) => FIELDS[name]('label="Label" value="a" variant="outlined"')).join('')}
    `);
    await page.waitForChanges();

    const gaps = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[label]')).map((host) => {
        const root = host.shadowRoot!.querySelector('material-textfield')?.shadowRoot ?? host.shadowRoot!;
        root.getAnimations().forEach((animation) => animation.finish());
        const { left, top, width } = root.querySelector('.legend')!.getBoundingClientRect();
        return { x: left + 2, y: top - 2, width: width - 4, height: 10 };
      }),
    );
    for (const clip of gaps) {
      const png: string = await (page as any).screenshot({ encoding: 'base64', clip });
      const darkest = await page.evaluate(async (src) => {
        const image = new Image();
        image.src = `data:image/png;base64,${src}`;
        await image.decode();
        const context = document.createElement('canvas').getContext('2d')!;
        // The clip ends between device pixels: such an edge is transparent.
        context.fillStyle = '#fff';
        context.fillRect(0, 0, image.width, image.height);
        context.drawImage(image, 0, 0);
        return Math.min(...Array.from(context.getImageData(0, 0, image.width, image.height).data));
      }, png);
      expect(darkest).toBe(255);
    }
  });

  it('the filled line stays visible in forced colors', async () => {
    const page = await newE2EPage();
    const names = Object.keys(FIELDS);
    await page.setContent(`
      <style>:root { ${PALETTE} } body { background: Canvas; }</style>
      ${names.map((name) => FIELDS[name]('label="L" variant="filled"')).join('')}
    `);
    const client = await (page as any).target().createCDPSession();
    await client.send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] });
    await page.waitForChanges();

    const canvas = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    for (let i = 0; i < names.length; i++) {
      for (const state of ['rest', 'hover', 'focus'] as const) {
        const { line } = await paint(page, i, state);
        expect(`${names[i]} ${state} ${line}`).not.toContain(canvas);
      }
    }
  });
});
