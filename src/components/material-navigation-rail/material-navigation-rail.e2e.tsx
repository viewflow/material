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

import { newE2EPage, E2EPage } from '@stencil/core/testing';

// Real browser, not newSpecPage: the modal rail opens a <dialog> via
// showModal(), and the widths need a layout. The standard rail is covered in
// material-navigation-rail.spec.tsx.

describe('material-navigation-rail', () => {
  const open = async (head = '') => {
    const page = await newE2EPage();
    await page.setContent(`
      ${head}
      <material-navigation-rail modality="modal" label="Mail">
        <material-navigation-item label="Inbox"></material-navigation-item>
        <material-navigation-item label="Sent"></material-navigation-item>
      </material-navigation-rail>
      <main></main>`);
    await page.waitForChanges();
    await page.click('material-navigation-rail >>> button.toggle');
    await page.waitForChanges();
    return page;
  };

  // What the rail says about itself and where its content is.
  const state = (page: E2EPage) =>
    page.evaluate(() => {
      const rail = document.querySelector('material-navigation-rail')!;
      const shadow = rail.shadowRoot!;
      return {
        expanded: rail.expanded,
        open: shadow.querySelector('dialog')!.open,
        content: shadow.querySelector('.items')!.closest('nav')!.className,
        variant: rail.querySelector('material-navigation-item')!.variant,
        focused: shadow.activeElement?.className,
      };
    });

  const closed = {
    expanded: false,
    open: false,
    content: 'shell',
    variant: 'rail-collapsed',
    focused: 'toggle',
  };

  it('the toggle opens a modal panel with the expanded content', async () => {
    const page = await open();
    expect(await state(page)).toEqual({
      expanded: true,
      open: true,
      content: 'modal-nav',
      variant: 'rail-expanded',
      focused: 'toggle',
    });
  });

  it('the marks of the items hug the labels, or they fill the rail', async () => {
    const page = await open();
    const widths = () =>
      page.$$eval('material-navigation-item', (items) =>
        items.map((it) => it.shadowRoot!.querySelector<HTMLElement>('.item')!.offsetWidth));
    const [inbox, sent] = await widths();
    expect(inbox).toBeGreaterThan(sent);

    await page.$eval('material-navigation-rail', (rail) =>
      (rail as HTMLElement).style.setProperty('--material-rail-indicator-width', '100%'));
    expect(await widths()).toEqual([180, 180]); // the 220 of the rail without its padding
  });

  it('Escape closes the panel and the new toggle gets the focus', async () => {
    const page = await open();
    await page.keyboard.press('Escape');
    await page.waitForChanges();
    await page.waitForChanges();
    expect(await state(page)).toEqual(closed);
  });

  it('a click beside the panel closes it', async () => {
    const page = await open();
    await page.mouse.click(700, 300);
    await page.waitForChanges();
    await page.waitForChanges();
    expect(await state(page)).toEqual(closed);
  });

  it('choosing an item activates it and closes the panel', async () => {
    const page = await open();
    await page.click('material-navigation-item + material-navigation-item');
    await page.waitForChanges();
    await page.waitForChanges();
    expect(await state(page)).toMatchObject({ expanded: false, content: 'shell' });
    const active = await page.$$eval('material-navigation-item', (items) =>
      items.map((it) => (it as HTMLMaterialNavigationItemElement).active));
    expect(active).toEqual([false, true]);
  });

  it('the panel keeps its content until it has left the screen', async () => {
    const page = await open('<style>:root { --md-motion-exit: 60s linear }</style>');
    await page.$eval('material-navigation-rail', (rail) =>
      (rail as HTMLMaterialNavigationRailElement).collapse());
    await page.waitForChanges();
    expect(await state(page)).toMatchObject({
      expanded: false,
      open: false,
      content: 'modal-nav',
      variant: 'rail-expanded',
    });

    await page.$eval('material-navigation-rail', (rail) =>
      rail.shadowRoot!.querySelector('dialog')!.getAnimations().forEach((a) => a.finish()));
    await page.waitForChanges();
    expect(await state(page)).toEqual(closed);
  });

  it('modality="auto": a window that gets narrow hides the rail and doesn\'t open the panel', async () => {
    const page = await newE2EPage();
    const resize = async (width: number) => {
      await page.setViewport({ width, height: 600 });
      await page.waitForChanges();
      await page.waitForChanges();
      return state(page);
    };
    await page.setContent(`
      <material-navigation-rail modality="auto" expanded label="Mail">
        <material-navigation-item label="Inbox"></material-navigation-item>
      </material-navigation-rail>`);
    const wide = await resize(800);
    expect(wide).toMatchObject({ expanded: true, open: false, variant: 'rail-expanded' });
    expect(await resize(400)).toMatchObject({ expanded: false, open: false });

    // The panel is for the narrow window only, the wide one keeps its own state.
    await page.$eval('material-navigation-rail', (rail) =>
      (rail as HTMLMaterialNavigationRailElement).expand());
    await page.waitForChanges();
    expect(await state(page)).toMatchObject({ expanded: true, open: true });
    expect(await resize(800)).toEqual({ ...wide, focused: 'toggle' });
  });

  it('nothing jumps around section headers when the rail opens or closes', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <style>
        :root {
          --md-motion-effects: 150ms;
          --md-motion-panel: 500ms;
          --material-rail-indicator-width: 100%;
        }
        material-navigation-rail { display: block; height: 600px; }
        h3 { margin: 0; padding: var(--top) 16px 8px; font: 14px/20px sans-serif; }
      </style>
      <material-navigation-rail expanded label="Site">
        <h3 data-section-header>Sample pages</h3>
        <material-navigation-item label="Cities"></material-navigation-item>
        <material-navigation-item label="Seas"></material-navigation-item>
        <h3 data-section-header>Empty section</h3>
        <h3 data-section-header>All applications</h3>
        <material-navigation-item label="Sample"></material-navigation-item>
        <material-navigation-item label="Forms"></material-navigation-item>
      </material-navigation-rail>`);

    // The rail in the first frame after a toggle, before anything has moved, and
    // at the end.
    const toggle = (expanded: boolean) =>
      page.evaluate(async (expanded: boolean) => {
        const rail = document.querySelector('material-navigation-rail')!;
        const items = Array.from(rail.querySelectorAll('material-navigation-item'));
        const headers = Array.from(rail.querySelectorAll('h3'));
        const look = () => ({
          tops: items.map((el) => Math.round(el.getBoundingClientRect().top)),
          headers: headers.map((el) => el.offsetHeight),
        });
        const before = look();
        rail.expanded = expanded;
        await new Promise(requestAnimationFrame);
        const start = look();
        await new Promise((done) => setTimeout(done, 700));
        return { before, start, end: look() };
      }, expanded);

    for (const [height, alignment] of [[40, 'top'], [60, 'top'], [40, 'center']] as const) {
      await page.addStyleTag({ content: `:root { --top: ${height - 28}px; }` });
      await page.$eval('material-navigation-rail', (rail: any, value) => { rail.alignment = value; }, alignment);
      await page.waitForChanges();
      const closing = await toggle(false);
      expect(closing.start.tops).toEqual(closing.before.tops);
      expect(closing.end.headers).toEqual([0, 0, 0]);

      const opening = await toggle(true);
      expect(opening.start.tops).toEqual(opening.before.tops);
      // In one line, although the rail is still narrow.
      expect(opening.start.headers).toEqual([height, height, height]);
      expect(opening.end).toEqual(closing.before);
      // The first header takes the 40dp above the items.
      if (alignment === 'top') expect(closing.before.tops[0] - closing.end.tops[0]).toBe(height - 40);
    }
  });

  it('a word that is wider than the collapsed rail goes on in the next line', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <material-navigation-rail modality="standard">
        <material-navigation-item label="Mail"></material-navigation-item>
        <material-navigation-item label="Internationalization"></material-navigation-item>
      </material-navigation-rail>`);
    const labels = await page.$$eval('material-navigation-item', (items) =>
      items.map((item) => {
        const label = item.shadowRoot!.querySelector('.label')!;
        return { fits: label.scrollWidth <= label.clientWidth, height: label.clientHeight };
      }),
    );
    // 4px above the text, 16px for a line
    expect(labels).toEqual([
      { fits: true, height: 20 },
      { fits: true, height: 36 },
    ]);
  });

  it('works the same after the rail has been moved in the document', async () => {
    const page = await open();
    await page.evaluate(() =>
      document.querySelector('main')!.append(document.querySelector('material-navigation-rail')!));
    await page.waitForChanges();
    await page.waitForChanges();
    expect(await state(page)).toMatchObject({ expanded: false, content: 'shell' });

    await page.click('material-navigation-rail >>> button.toggle');
    await page.waitForChanges();
    await page.keyboard.press('Escape');
    await page.waitForChanges();
    await page.waitForChanges();
    expect(await state(page)).toEqual(closed);
  });
});
