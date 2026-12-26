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

// What the page doesn't have to do itself: names, spoken messages and the way
// of the focus. Asked of Chrome's own accessibility tree, which is what a
// screen reader gets.
const open = async (html: string): Promise<E2EPage> => {
  const page = await newE2EPage();
  await page.setContent(html);
  return page;
};

const tree = async (page: E2EPage): Promise<any[]> => {
  const client = await (page as any).target().createCDPSession();
  const { nodes } = await client.send('Accessibility.getFullAXTree');
  await client.detach();
  return nodes.filter((node: any) => !node.ignored);
};
const say = (node: any) => `${node?.role.value} ${node?.name?.value ?? ''}`.trim();

/** "role name" of everything on the page. */
const spoken = async (page: E2EPage) => (await tree(page)).map(say);

/** "role name" of what has the focus. */
const focused = async (page: E2EPage) =>
  say((await tree(page)).find((node) =>
    node.role.value !== 'RootWebArea' && node.properties?.some((p: any) => p.name === 'focused' && p.value.value)));

/** The text of the live regions of an element. */
const live = async (page: E2EPage, selector: string) =>
  page.$eval(selector, (el) => Array.from((el.shadowRoot ?? el).querySelectorAll('[role=status], [role=alert]'), (n) => n.textContent!.trim()).join(''));

const press = async (page: E2EPage, ...keys: string[]) => {
  for (const key of keys) {
    await page.keyboard.press(key as any);
    await page.waitForChanges();
  }
};

/** Puts the focus on a native element inside of a component. */
const focusIn = (page: E2EPage, selector: string, inner: string) =>
  page.$eval(selector, (el, inner) => (el.shadowRoot ?? el).querySelector<HTMLElement>(inner as string)!.focus(), inner);

describe('names', () => {
  it('a control is called by the <label> that stands outside it', async () => {
    const controls = {
      'material-autocomplete': 'combobox',
      'material-checkbox': 'checkbox',
      'material-dropzone': 'button',
      'material-file-field': 'textbox',
      'material-json-field': 'group',
      'material-radio': 'radio',
      'material-radio-group': 'radiogroup',
      'material-rich-text': 'textbox',
      'material-search': 'combobox',
      'material-select': 'combobox',
      'material-slider': 'slider',
      'material-switch': 'switch',
      'material-textarea': 'textbox',
      'material-textfield': 'textbox',
      'material-transfer': 'group',
      'material-tree': 'tree',
    };
    const page = await open(Object.keys(controls)
      .map((tag, i) => `<p><label for="c${i}">Name ${i}</label><${tag} id="c${i}"></${tag}></p>`).join(''));
    const all = await spoken(page);
    const missing = Object.entries(controls).filter(([, role], i) => !all.some((one) => one.startsWith(`${role} Name ${i}`)));
    expect(missing).toEqual([]);
  });

  it('a name is on the control and not a second time on the element around it', async () => {
    const page = await open(`
      <material-icon-button icon="filter_list" aria-label="Filter" aria-expanded="false"></material-icon-button>
      <material-number-field aria-label="Amount"></material-number-field>
      <material-app-bar aria-label="Orders"></material-app-bar>
      <material-carousel aria-label="Photos"><material-carousel-item><img alt=""></material-carousel-item></material-carousel>
      <material-dialog aria-label="Select time"></material-dialog>
      <material-tree aria-label="Files"><material-tree-item value="a" label="A"></material-tree-item></material-tree>`);
    const named = async () => (await spoken(page)).filter((it) => /Filter|Amount|Orders|Photos|Select time|Files/.test(it));
    expect((await named()).sort()).toEqual(['banner Orders', 'button Filter', 'group Photos', 'textbox Amount', 'tree Files']);

    // Scripts still find it, a copy has it, and it changes like any attribute.
    expect(await page.$eval('material-icon-button', (el) => {
      const copy = el.cloneNode(true) as Element;
      el.after(copy);
      const before = [el.getAttribute('aria-label'), copy.getAttribute('aria-label'), el.getAttribute('aria-expanded')];
      el.setAttribute('aria-label', 'Sort');
      el.setAttribute('aria-expanded', 'true');
      copy.removeAttribute('aria-label');
      // What a library does that compares the page with a new one.
      el.removeAttribute('data-aria-label');
      return [...before, el.getAttribute('aria-label'), copy.getAttribute('aria-label')];
    })).toEqual(['Filter', 'Filter', 'false', 'Sort', null]);
    await page.waitForChanges();
    const button = (await tree(page)).find((node) => say(node) === 'button Sort');
    expect(button.properties).toContainEqual({ name: 'expanded', value: { type: 'booleanOrUndefined', value: true } });
    expect(await named()).not.toContain('button Filter');
  });

  it('the help text and the error text of a control are its description', async () => {
    const page = await open(['textfield', 'textarea', 'number-field', 'date-field', 'select', 'autocomplete', 'checkbox', 'switch', 'slider', 'radio-group']
      .map((name) => `<material-${name} label="${name}" help-text="Help for ${name}"></material-${name}>`).join(''));
    const described = async (word: string) => (await tree(page))
      .map((node) => node.description?.value ?? '')
      .filter((text) => text.startsWith(word)).length;
    expect(await described('Help')).toBe(10);

    // VoiceOver reads out an alert that is a new element, and Safari takes no
    // description from one that is an alert itself
    const newAlerts = () => page.$$eval('*', (all) => all
      .flatMap((el) => el.shadowRoot?.querySelector('#description') ?? [])
      .filter((text) => !text.matches('.seen'))
      .filter((text) => { text.classList.add('seen'); return text.parentElement!.closest('[role=alert]'); }).length);
    expect(await newAlerts()).toBe(0);
    await page.$$eval('body > *', (all) => all.forEach((el) => Object.assign(el, { error: true, errorText: 'Wrong' })));
    await page.waitForChanges();
    expect(await described('Wrong')).toBe(10);
    expect(await newAlerts()).toBe(6);
  });

  it('a badge is read after the label', async () => {
    const page = await open(`
      <material-navigation-item label="Inbox" icon="inbox"><material-badge slot="badge" value="3"></material-badge></material-navigation-item>
      <material-navigation-item label="Sent" icon="send"><material-badge slot="badge"></material-badge></material-navigation-item>
      <material-icon-button icon="mail" aria-label="Mail"><material-badge slot="badge" value="8"></material-badge></material-icon-button>`);
    expect(await spoken(page)).toEqual(expect.arrayContaining(['button Inbox 3', 'button Sent New notification', 'button Mail 8']));
  });

  it('an icon button without a name takes the one of its tooltip', async () => {
    const page = await open(`<material-tooltip text="Print"><material-icon-button icon="print"></material-icon-button></material-tooltip>`);
    expect(await spoken(page)).toContain('button Print');
  });

  it('the thumbs of a range are told apart', async () => {
    const page = await open(`<material-slider label="Price" value-low="10" value-high="90"></material-slider>`);
    expect(await spoken(page)).toEqual(expect.arrayContaining(['slider Price: From', 'slider Price: To']));
  });

  it('a day of the calendar has its full date, and a date field says what it opens', async () => {
    const page = await open(`
      <material-calendar value="2026-12-26"></material-calendar>
      <material-date-field label="Due"></material-date-field>`);
    const all = await spoken(page);
    expect(all).toEqual(expect.arrayContaining(['grid December 2026', 'columnheader Saturday', 'button Saturday, December 26, 2026', 'button Open calendar']));
    const trigger = (await tree(page)).find((node) => say(node) === 'button Open calendar');
    expect(trigger.properties).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: 'hasPopup', value: expect.objectContaining({ value: 'dialog' }) }),
      expect.objectContaining({ name: 'expanded', value: expect.objectContaining({ value: false }) }),
    ]));
  });

  it('a window without a headline is called by its aria-label, its heading or the button that opened it', async () => {
    const page = await open(`
      <section aria-label="Files"><material-button data-dialog-target="sheet">Share</material-button></section>
      <material-bottom-sheet id="sheet">Text</material-bottom-sheet>
      <material-side-sheet id="side" aria-label="Filter"></material-side-sheet>
      <material-dialog id="titled"><h2>Rename</h2></material-dialog>
      <material-dialog id="named" aria-label="Select time"></material-dialog>`);
    await focusIn(page, 'material-button', 'button');
    await press(page, 'Enter');
    expect(await spoken(page)).toContain('dialog Share');
    await press(page, 'Escape');
    for (const [id, name] of [['titled', 'Rename'], ['named', 'Select time'], ['side', 'Filter']]) {
      await page.$eval(`#${id}`, (el) => (el as any).show());
      await page.waitForChanges();
      expect(await spoken(page)).toContain(`dialog ${name}`);
      await page.$eval(`#${id}`, (el) => (el as any).close());
      await page.waitForChanges();
    }
  });
});

describe('keyboard and focus', () => {
  it('a split button opens its menu, the arrows go through it, Escape leads back', async () => {
    const page = await open(`
      <material-split-button label="Save">
        <material-menu-item label="Save as"></material-menu-item><material-menu-item label="Save a copy"></material-menu-item>
      </material-split-button>`);
    await focusIn(page, 'material-split-button', '[part="trailing"]');
    expect(await focused(page)).toBe('button More options');
    await press(page, 'Enter');
    await page.waitForTimeout(100);
    expect(await focused(page)).toBe('menuitem Save as');
    await press(page, 'ArrowDown');
    expect(await focused(page)).toBe('menuitem Save a copy');
    await press(page, 'Escape');
    await page.waitForTimeout(100);
    expect(await focused(page)).toBe('button More options');
  });

  it('a docked calendar opened by a key has the focus on the day and gives it back', async () => {
    const page = await open(`<material-date-field label="Due" value="2026-12-26"></material-date-field>`);
    await focusIn(page, 'material-date-field material-icon-button', 'button');
    await press(page, 'Enter');
    await page.waitForTimeout(100);
    expect(await focused(page)).toBe('button Saturday, December 26, 2026');
    await press(page, 'Escape');
    expect(await focused(page)).toBe('button Open calendar');
  });

  it('the list under a field is no stop on the way to the next control', async () => {
    const many = Array.from({ length: 40 }, (_, i) => `<material-option value="${i}">Town ${i}</material-option>`).join('');
    const page = await open(`<material-search aria-label="Towns">${many}</material-search>
      <material-autocomplete label="Town">${many}</material-autocomplete><button>Next</button>`);
    const stops = [];
    for (let i = 0; i < 4; i += 1) {
      await page.keyboard.press('Tab');
      await page.waitForChanges();
      stops.push(await focused(page));
      await page.keyboard.press('ArrowDown'); // the list is open and scrolls
      await page.waitForChanges();
    }
    expect(stops).toEqual(['combobox Towns', 'combobox Town', 'button Open list', 'button Next']);
  });

  it('the row that the arrows have reached has the ring of the focus, a pointer sees none', async () => {
    const options = '<material-option value="1">Bern</material-option><material-option value="2">Basel</material-option>';
    const tags = ['material-search', 'material-autocomplete', 'material-command-palette'];
    const page = await open(tags.map((tag) => `<${tag}>${options}</${tag}>`).join(''));
    const ring = (tag: string) => page.evaluate((name) => document.querySelector(name)!.shadowRoot!
      .querySelector(':is(.label, .row-label):is(.ringed *)')?.textContent, tag);
    const seen = [];
    for (const tag of tags.slice(0, 2)) {
      await (await page.find(`${tag} >>> input`)).click();
      await page.waitForChanges();
      seen.push(await ring(tag));
      await page.keyboard.press('ArrowDown');
      await page.waitForChanges();
      seen.push(await ring(tag));
      await page.keyboard.press('Escape');
      await page.waitForChanges();
    }
    await page.evaluate(() => (document.querySelector('material-command-palette') as any).show());
    await page.waitForChanges();
    seen.push(await ring(tags[2]));
    expect(seen).toEqual([undefined, 'Bern', undefined, 'Basel', 'Bern']);
  });

  it('a snackbar waits while the focus is on its action, Escape closes it and gives the focus back', async () => {
    const page = await open(`<button id="start">Start</button><material-snackbar message="Deleted" action-label="Undo" duration="300"></material-snackbar>`);
    await page.focus('#start');
    await page.$eval('material-snackbar', (el) => (el as any).show());
    await page.waitForChanges();
    expect(await live(page, 'material-snackbar')).toBe('Deleted — Undo');
    await page.$eval('material-snackbar', (el) => el.shadowRoot!.querySelector<HTMLElement>('button, material-button')!.focus());
    await page.waitForTimeout(700);
    expect(await page.$eval('material-snackbar', (el) => (el as any).open)).toBe(true);
    await press(page, 'Escape');
    expect(await page.$eval('material-snackbar', (el) => (el as any).open)).toBe(false);
    expect(await focused(page)).toBe('button Start');
  });

  it('the transfer list says how many are chosen, and the button keeps the focus', async () => {
    const page = await open(`
      <material-transfer><material-option value="1">One</material-option><material-option value="2">Two</material-option></material-transfer>`);
    await page.$eval('material-transfer', (el) => el.shadowRoot!.querySelector<HTMLElement>('.move-btn')!.shadowRoot!.querySelector('button')!.focus());
    expect(await focused(page)).toBe('button Choose all');
    await press(page, 'Enter');
    expect(await live(page, 'material-transfer')).toBe('Chosen: 2');
    expect(await focused(page)).toBe('button Choose all');
  });

  it('a button says whether its popover is open', async () => {
    const page = await open(`<material-button label="Menu" popovertarget="p"></material-button><div id="p" popover>Text</div>`);
    const expanded = async () => (await tree(page)).find((node) => say(node) === 'button Menu').properties.find((p: any) => p.name === 'expanded')?.value.value;
    expect(await expanded()).toBe(false);
    await focusIn(page, 'material-button', 'button');
    await press(page, 'Enter');
    expect(await expanded()).toBe(true);
  });
});

describe('messages', () => {
  it('a drop zone says why it refuses a file, and the focus goes on after a removal', async () => {
    const page = await open(`<material-dropzone aria-label="Scans" max-size="2"></material-dropzone>`);
    const pick = (name: string, content: string) => page.$eval('material-dropzone', (el, name, content) => {
      const input = el.querySelector<HTMLInputElement>('input[type="file"]')!;
      const files = new DataTransfer();
      files.items.add(new File([content as string], name as string));
      input.files = files.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }, name, content);
    await pick('big.txt', 'more than two bytes');
    await page.waitForChanges();
    expect(await live(page, 'material-dropzone')).toContain('big.txt');
    expect(await live(page, 'material-dropzone')).toContain('The file is too large, the limit is 2 B');
    await pick('a.txt', 'a');
    await page.waitForChanges();
    await focusIn(page, 'material-dropzone .dz-row material-icon-button', 'button');
    await press(page, 'Enter');
    await page.waitForTimeout(50);
    expect(await focused(page)).toMatch(/^button Scans/);
  });
});

describe('focus() of the page', () => {
  it('goes to the control inside', async () => {
    const roles: Record<string, string> = {
      autocomplete: 'combobox', button: 'button', checkbox: 'checkbox', chip: 'button',
      'date-field': 'textbox', 'date-range-field': 'textbox', 'datetime-field': 'textbox',
      dropzone: 'button', fab: 'button', 'file-field': 'textbox', 'icon-button': 'button',
      'json-field': 'button', 'navigation-item': 'button', 'number-field': 'textbox',
      radio: 'radio', 'rich-text': 'textbox', search: 'combobox', 'search-app-bar': 'searchbox',
      select: 'combobox', slider: 'slider', 'split-button': 'button', switch: 'switch',
      textarea: 'textbox', textfield: 'textbox', 'time-field': 'textbox', transfer: 'searchbox',
    };
    const page = await open(Object.keys(roles).map((name) => `<material-${name} label="${name}"></material-${name}>`).join('') + `
      <material-radio-group><material-radio value="1" label="One"></material-radio><material-radio value="2" label="Two"></material-radio></material-radio-group>
      <material-tree><material-tree-item label="Item"></material-tree-item></material-tree>`);
    const found: Record<string, string> = {};
    for (const name of Object.keys(roles)) {
      await page.$eval(`material-${name}`, (el) => { (document.activeElement as HTMLElement).blur(); (el as HTMLElement).focus(); });
      found[name] = (await focused(page)).split(' ')[0];
    }
    expect(found).toEqual(roles);
    await page.$eval('material-radio-group', (el) => (el as HTMLElement).focus());
    expect(await focused(page)).toBe('radio One');
    await page.$eval('material-tree', (el) => (el as HTMLElement).focus());
    expect(await focused(page)).toMatch(/^treeitem Item/);
  });

  it('leaves a disabled one alone', async () => {
    const page = await open(`<button id="here">Here</button>
      <material-button disabled>Save</material-button><material-select disabled></material-select><material-rich-text disabled></material-rich-text>`);
    await page.focus('#here');
    await page.$$eval('[disabled]', (all) => all.forEach((el) => (el as HTMLElement).focus()));
    expect(await focused(page)).toBe('button Here');
  });
});

describe('text and markup of the page', () => {
  it('what the page says about a text reaches the native control', async () => {
    const page = await open(`
      <material-textfield autocomplete="email" inputmode="email" spellcheck="false"></material-textfield>
      <material-number-field autocomplete="postal-code"></material-number-field>`);
    expect(await page.$eval('material-textfield', (el) => {
      const input = el.shadowRoot!.querySelector('input')!;
      return [input.autocomplete, input.inputMode, input.spellcheck];
    })).toEqual(['email', 'email', false]);
    expect(await page.$eval('material-number-field material-textfield', (el) => el.shadowRoot!.querySelector('input')!.autocomplete)).toBe('postal-code');
  });

  it('a long text takes another line, nothing is cut in a narrow window', async () => {
    const text = 'Refrigeration maintenance and compressor inspection';
    const page = await open(`
      <material-list><material-list-item overline="${text}" label="${text}"></material-list-item></material-list>
      <material-tree><material-tree-item label="${text}"></material-tree-item></material-tree>
      <material-tabs><material-tab label="${text}"></material-tab><material-tab label="${text}"></material-tab></material-tabs>
      <material-chip label="${text}"></material-chip>
      <material-navigation-rail expanded label="${text}" breakpoint="0"><material-navigation-item label="${text}"></material-navigation-item></material-navigation-rail>
      <material-select><material-option value="1" supporting-text="${text}">${text}</material-option></material-select>`);
    await page.setViewport({ width: 320, height: 800 });
    await (await page.find('material-select')).click();
    await page.waitForChanges();
    // Every text of a component, slotted ones too, stays inside of its element.
    const texts = await page.evaluate((long) => {
      const found: string[] = [];
      const visit = (root: ParentNode, host?: Element) => root.querySelectorAll('*').forEach((el) => {
        el.childNodes.forEach((node) => {
          if (node.nodeType !== Node.TEXT_NODE || node.textContent!.trim() !== long) return;
          const range = document.createRange();
          range.selectNodeContents(node);
          const [box, out] = [range.getBoundingClientRect(), (host ?? el).getBoundingClientRect()];
          if (box.width) found.push(`${(host ?? el).localName} ${box.left >= out.left - 1 && box.right <= out.right + 1}`);
        });
        if (el.shadowRoot) visit(el.shadowRoot, el);
      });
      visit(document);
      return found;
    }, text);
    expect(texts.length).toBeGreaterThanOrEqual(9);
    expect(texts.filter((line) => line.endsWith('false'))).toEqual([]);
  });

  it('formatted text from outside can not run anything', async () => {
    const page = await open(`<material-rich-text name="t"></material-rich-text>`);
    const html = await page.$eval('material-rich-text', async (el) => {
      (el as any).value = '<p onclick="hacked=1">Text <a href="javascript:hacked=1">link</a><img src="data:," onerror="hacked=1"><script>hacked=1</script><iframe srcdoc="x"></iframe></p>';
      await new Promise((done) => setTimeout(done, 200));
      return ['hacked' in window, el.shadowRoot!.querySelector('[contenteditable]')!.innerHTML];
    });
    expect(html[0]).toBe(false);
    expect(html[1]).toContain('Text');
    expect(html[1]).not.toMatch(/onclick|onerror|javascript|script|iframe/);
  });
});
