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

const tableMarkup = `
  <material-data-table>
    <table>
      <thead>
        <tr>
          <th class="cell-select"><input type="checkbox" data-select-all aria-label="Select all"></th>
          <th data-sort="number"><button type="button">Number</button></th>
          <th>Name</th>
        </tr>
      </thead>
      <tbody>
        <tr data-row-link>
          <td><input type="checkbox" data-row-select value="1"></td>
          <td><a href="/orders/1/">PO-001</a></td>
          <td><input class="cell-edit" name="name" value="Alpha"></td>
        </tr>
        <tr>
          <td><input type="checkbox" data-row-select value="2"></td>
          <td>PO-002</td>
          <td>Beta</td>
        </tr>
      </tbody>
    </table>
  </material-data-table>
`;

describe('material-data-table', () => {
  it('says that it is loading', async () => {
    const page = await newE2EPage();
    await page.setContent('<material-data-table loading><table></table></material-data-table>');
    expect((await page.find('material-data-table')).getAttribute('aria-busy')).toBe('true');
  });

  it('Escape takes back what is typed in a cell, Enter keeps it, and the form stays', async () => {
    const page = await newE2EPage();
    await page.setContent(`<form>${tableMarkup}<button>Save</button></form>`);
    await page.evaluate(() => {
      Object.assign(window, { seen: [] });
      const seen = (window as any).seen;
      document.forms[0].addEventListener('submit', (e) => { e.preventDefault(); seen.push('submit'); });
      document.addEventListener('keydown', (e) => seen.push(e.key));
      document.addEventListener('materialCellEdit', (e) => seen.push((e as CustomEvent).detail.value));
    });
    const seen = () => page.evaluate(() => (window as any).seen.splice(0));
    const cell = await page.find('.cell-edit');
    await cell.focus();
    await page.keyboard.type('x');
    await page.keyboard.press('Escape');
    expect(await cell.getProperty('value')).toBe('Alpha');
    await page.keyboard.press('Escape'); // nothing to take back: for the dialog around
    await page.evaluate(() => document.querySelector('button')!.focus());
    expect(await seen()).toEqual(['x', 'Escape']);

    await cell.focus();
    await page.keyboard.press('End');
    await seen();
    await page.keyboard.type('!');
    await page.keyboard.press('Enter');
    expect(await seen()).toEqual(['!', 'Alpha!', 'Enter']);
    expect(await page.evaluate(() => document.activeElement!.className)).toBe('cell-edit');
    await page.keyboard.press('Escape'); // what Enter has kept stays
    expect(await cell.getProperty('value')).toBe('Alpha!');
  });

  it.each(['input type="checkbox"', 'material-checkbox'])('Shift+click toggles all rows in between (%s)', async (box) => {
    const page = await newE2EPage();
    const rows = [1, 2, 3, 4, 5].map((i) =>
      `<tr><td class="cell-select"><${box} value="${i}" aria-label="${i}" ${i === 3 ? 'disabled' : ''}></${box.split(' ')[0]}></td><td>Row ${i}</td></tr>`);
    await page.setContent(`<material-data-table><table><tbody>${rows.join('')}</tbody></table></material-data-table>`);
    const el = await page.find('material-data-table');
    const click = async (row: number, shift = false) => {
      if (shift) await page.keyboard.down('Shift');
      await page.click(`tbody tr:nth-child(${row}) .cell-select > *`);
      if (shift) await page.keyboard.up('Shift');
      await page.waitForChanges();
    };
    await click(1);
    await click(4, true);
    expect(await el.callMethod('getSelected')).toEqual(['1', '2', '4']);
    expect(await page.evaluate(() => getSelection()!.toString())).toBe('');
    await click(2, true);
    expect(await el.callMethod('getSelected')).toEqual(['1']);
    await click(5);
    expect(await el.callMethod('getSelected')).toEqual(['1', '5']);
  });

  it('row checkbox changes emit selected values/count and update select-all indeterminate state', async () => {
    const page = await newE2EPage();
    await page.setContent(tableMarkup);
    const selection = await page.spyOnEvent('materialSelectionChange');

    const rowOne = await page.find('tbody tr:first-child input[data-row-select]');
    await rowOne.click();
    await page.waitForChanges();

    expect(selection).toHaveReceivedEventDetail({
      values: ['1'],
      count: 1,
      allSelected: false,
    });
    expect(await page.$eval('[data-select-all]', (el) => (el as HTMLInputElement).indeterminate)).toBe(true);
  });

  it('select-all checks every enabled row and clearSelection() clears them again', async () => {
    const page = await newE2EPage();
    await page.setContent(tableMarkup);
    const el = await page.find('material-data-table');
    const selection = await page.spyOnEvent('materialSelectionChange');

    const all = await page.find('[data-select-all]');
    await all.click();
    await page.waitForChanges();

    expect(await el.callMethod('getSelected')).toEqual(['1', '2']);
    expect(selection).toHaveReceivedEventDetail({
      values: ['1', '2'],
      count: 2,
      allSelected: true,
    });

    await el.callMethod('clearSelection');
    await page.waitForChanges();
    expect(await el.callMethod('getSelected')).toEqual([]);
  });

  it('client sort headers emit materialSort while link headers remain browser-owned', async () => {
    const page = await newE2EPage();
    await page.setContent(tableMarkup);
    const sort = await page.spyOnEvent('materialSort');

    const sortButton = await page.find('th[data-sort="number"] button');
    await sortButton.click();
    await page.waitForChanges();

    expect(sort).toHaveReceivedEventDetail({ column: 'number', direction: 'ascending' });
  });

  it('cell-edit change events are relayed as materialCellEdit', async () => {
    const page = await newE2EPage();
    await page.setContent(tableMarkup);
    const edit = await page.spyOnEvent('materialCellEdit');

    await page.$eval('.cell-edit', (el) => {
      const input = el as HTMLInputElement;
      input.value = 'Changed';
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await page.waitForChanges();

    expect(edit).toHaveReceivedEventDetail({ name: 'name', value: 'Changed' });
  });

  it('group rows toggle following rows and emit materialGroupToggle', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <material-data-table>
        <table>
          <thead><tr><th>Name</th></tr></thead>
          <tbody>
            <tr class="row-group" data-group="open"><td>Open</td></tr>
            <tr><td>Child</td></tr>
          </tbody>
        </table>
      </material-data-table>
    `);
    const group = await page.spyOnEvent('materialGroupToggle');

    const groupRow = await page.find('tr.row-group');
    await groupRow.click();
    await page.waitForChanges();

    expect(group).toHaveReceivedEventDetail({ group: 'open', collapsed: true });
    expect(await page.$eval('tbody tr:nth-child(2)', (row) => (row as HTMLTableRowElement).hidden)).toBe(true);
  });

  it('limits expanded groups only in accordion mode and allows closing the last one', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <material-data-table>
        <table>
          <thead><tr><th>Name</th></tr></thead>
          <tbody>
            <tr class="row-group" data-group="a"><td>A</td></tr><tr><td>One</td></tr>
            <tr class="row-group" data-group="b"><td>B</td></tr><tr><td>Two</td></tr>
          </tbody>
        </table>
      </material-data-table>
    `);
    const expanded = () => page.$$eval('.group-toggle', buttons => buttons.map(b => b.getAttribute('aria-expanded')));
    expect(await expanded()).toEqual(['true', 'true']);
    const table = await page.find('material-data-table');
    table.setProperty('groupAccordion', true);
    await page.waitForChanges();
    expect(await expanded()).toEqual(['true', 'false']);
    const events = await page.spyOnEvent('materialGroupToggle');
    const second = await page.find('[data-group="b"] .group-toggle');
    await second.click();
    await page.waitForChanges();
    expect(await expanded()).toEqual(['false', 'true']);
    expect(events.events.map(e => e.detail)).toEqual([
      { group: 'a', collapsed: true }, { group: 'b', collapsed: false },
    ]);
    await second.click();
    await page.waitForChanges();
    expect(await expanded()).toEqual(['false', 'false']);
  });

  describe('with its styles', () => {
    const open = async (html: string) => {
      const page = await newE2EPage();
      await page.setContent(html);
      await page.addStyleTag({ path: 'src/components/material-data-table/material-data-table.css' });
      await page.addStyleTag({ content: '* { transition: none !important }' });
      await page.waitForChanges();
      return page;
    };

    it('keeps the row count and page links together as the table narrows', async () => {
      const page = await open(`
        <material-data-table>
          <table><tbody><tr><td>Giza</td></tr></tbody></table>
          <footer>
            <span>16–20 of 527</span>
            <material-pagination page="4" pages="106" href-template="?page={page}"></material-pagination>
          </footer>
        </material-data-table>
      `);
      // The test page has no Material Symbols font.
      await page.addStyleTag({ content: 'material-pagination .chevron { width: 1em; overflow: hidden }' });
      for (const [width, count] of [[40, 8], [28, 5], [19, 3], [40, 8]]) {
        await page.$eval('material-data-table', (table, rem) => {
          (table as HTMLElement).style.width = `${rem}rem`;
        }, width);
        const links = await page.$$eval('footer a.item', (items) =>
          items.filter(item => item.offsetWidth).map(item => [item.offsetTop, item.offsetWidth, item.offsetHeight]),
        );
        expect(links).toHaveLength(count);
        expect(links.every(([top, w, h]) => top === links[0][0] && w === h)).toBe(true);
        expect(await page.$eval('footer', el => el.scrollWidth <= el.clientWidth)).toBe(true);
        expect(await page.$eval('[aria-current="page"]', el => el.textContent)).toBe('4');
      }
    });

    it('a button in the footer does not make the table scroll', async () => {
      const page = await open(`
        <material-data-table>
          <table><tbody><tr><td>Valletta</td></tr></tbody></table>
          <footer><material-button variant="text">Show all</material-button></footer>
        </material-data-table>
      `);
      expect(await page.$eval('material-data-table', el => el.scrollHeight - el.clientHeight)).toBe(0);
    });

    it('a row is as high as in the spec, whatever is in it', async () => {
      const page = await open(`
        <material-data-table>
          <table>
            <thead><tr><th class="cell-select"><material-checkbox data-select-all></material-checkbox></th><th>Name</th><th></th></tr></thead>
            <tbody>
              <tr><td class="cell-select"><material-checkbox value="1"></material-checkbox></td><td>A</td><td></td></tr>
              <tr><td class="cell-select"><material-checkbox value="2"></material-checkbox></td><td>B</td><td><material-icon-button icon="more_vert" variant="standard"></material-icon-button></td></tr>
              <tr><td class="cell-select"><input type="checkbox"></td><td>C</td><td></td></tr>
            </tbody>
          </table>
        </material-data-table>
      `);
      const heights = await page.$$eval('tr', (rows) => rows.map((row) => row.getBoundingClientRect().height));
      expect(heights).toEqual([48, 56, 56, 56]);
    });

    it('offers one disclosure for related content and collapsed columns', async () => {
      const page = await open(`
        <material-data-table style="width: 400px">
          <table>
            <thead><tr><th>Name</th><th>Code</th></tr></thead>
            <tbody>
              <tr><td>Denmark<template data-row-detail="Cities in Denmark">
                <a href="/city">Aarhus</a>
                <label><input type="checkbox" checked disabled>Port city</label>
              </template></td><td>DK</td></tr>
              <tr><td>France</td><td>FR</td></tr>
            </tbody>
          </table>
        </material-data-table>
      `);
      expect(await page.findAll('.row-more')).toHaveLength(1);
      expect((await page.find('.row-more')).getAttribute('aria-label')).toBe('Cities in Denmark');
      await page.click('.row-more');
      await page.waitForChanges();
      expect((await page.find('.detail-row a')).textContent).toBe('Aarhus');
      expect(await (await page.find('material-data-table')).callMethod('getSelected')).toEqual([]);
      expect(await page.find('.detail-row dl')).toBeNull();
      await page.$eval('th:nth-child(2)', (el) => el.setAttribute('data-hide-below', '500'));
      await page.waitForChanges();
      expect(await page.findAll('.row-more')).toHaveLength(2);
      await page.click('.row-more');
      await page.waitForChanges();
      expect((await page.find('.detail-row dd')).textContent).toBe('DK');
      expect((await page.find('.detail-row a')).getAttribute('href')).toBe('/city');
      await page.$eval('th:nth-child(2)', (el) => el.removeAttribute('data-hide-below'));
      await page.waitForChanges();
      expect(await page.findAll('.row-more')).toHaveLength(1);
      expect(await page.find('.detail-row')).toBeNull();
    });

    it('replaces the detail when the page changes which column fits', async () => {
      const page = await open(`
        <material-data-table style="width: 400px">
          <table>
            <thead><tr>
              <th>Name</th><th data-hide-below="30rem"><a href="?sort=area">Area</a></th>
              <th data-hide-below="20rem">Code</th>
            </tr></thead>
            <tbody><tr><td><a href="/a">A</a></td><td>25</td><td>US</td></tr></tbody>
          </table>
        </material-data-table>
      `);
      await page.focus('.row-more');
      await page.keyboard.press('Enter');
      await page.waitForChanges();
      expect((await page.find('dt a')).getAttribute('href')).toBe('?sort=area');
      expect((await page.find('dd')).textContent).toBe('25');
      await page.evaluate(() => {
        const cells = document.querySelectorAll<HTMLElement>('th[data-hide-below]');
        cells[0].dataset.hideBelow = '20rem';
        cells[1].dataset.hideBelow = '30rem';
      });
      await page.waitForChanges();
      expect(await page.find('.detail-row')).toBeNull();
      expect((await page.find('.row-more')).getAttribute('aria-expanded')).toBe('false');
      await page.keyboard.press('Space');
      await page.waitForChanges();
      expect((await page.find('dd')).textContent).toBe('US');
      await page.$eval('th.col-hidden', (el) => el.removeAttribute('data-hide-below'));
      await page.waitForChanges();
      expect(await page.find('.row-more')).toBeNull();
      expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('A');
    });

    it('the first and last visible cells of a group have its outer corners', async () => {
      const page = await open(`
        <material-data-table style="width: 400px">
          <table>
            <thead><tr><th data-hide-below="600">Id</th><th>Name</th><th>Total</th></tr></thead>
            <tbody>
              <tr><td>1</td><td>A</td><td>5</td></tr>
              <tr><td>2</td><td>B</td><td>6</td></tr>
              <tr class="row-group"><td colspan="2">West</td><td>7</td></tr>
              <tr><td>3</td><td>C</td><td>7</td></tr>
            </tbody>
          </table>
        </material-data-table>
      `);
      const corners = await page.$$eval('tbody tr:not(.row-group)', (rows) =>
        rows.map((row) =>
          Array.from((row as HTMLTableRowElement).cells)
            .filter((cell) => getComputedStyle(cell).display !== 'none')
            .map((cell) => {
              const css = getComputedStyle(cell);
              return [css.borderTopLeftRadius, css.borderTopRightRadius, css.borderBottomRightRadius, css.borderBottomLeftRadius]
                .map(parseFloat)
                .join(' ');
            }),
        ),
      );
      // Id is hidden, the cell with the "more" button is the last one
      expect(corners).toEqual([
        ['16 0 0 4', '0 0 0 0', '0 16 4 0'],
        ['4 0 0 16', '0 0 0 0', '0 4 16 0'],
        ['16 0 0 16', '0 0 0 0', '0 16 16 0'],
      ]);
    });

    it('is a stop for the keyboard while it scrolls, called like its table', async () => {
      const page = await open(`
        <material-data-table sticky-header style="max-height: 150px">
          <table><caption>Stock</caption><thead><tr><th>Name</th></tr></thead>
            <tbody>${'<tr><td>A</td></tr>'.repeat(5)}</tbody></table>
        </material-data-table>
      `);
      const look = () => page.$eval('material-data-table', (el) => {
        const { ariaLabelledByElements } = el as unknown as { ariaLabelledByElements: Element[] | null };
        return [el.getAttribute('role'), (el as HTMLElement).tabIndex, ariaLabelledByElements?.map((title) => title.textContent)];
      });
      expect(await look()).toEqual(['group', 0, ['Stock']]);

      await page.$eval('material-data-table', (el) => { (el as HTMLElement).style.maxHeight = 'none'; });
      await page.waitForFunction(() => !document.querySelector('material-data-table')!.hasAttribute('role'));
      expect((await look()).filter(Boolean)).toEqual([-1]);
    });

    describe('columns', () => {
      const table = (attributes: string) => open(`
        <material-data-table ${attributes} style="width: 600px">
          <table><thead><tr><th data-sort="a">Id</th><th data-sort="b">Name</th><th data-sort="c">Total</th></tr></thead>
            <tbody><tr><td>1</td><td>A</td><td>5</td></tr></tbody></table>
        </material-data-table>
      `);
      type Page = Awaited<ReturnType<typeof table>>;
      const columns = (page: Page) => page.$$eval('th', (cells) => cells.map((th) => `${th.dataset.sort} ${th.offsetWidth}`));
      const focused = (page: Page) => page.evaluate(() => {
        const el = document.activeElement!;
        return el.getAttribute('aria-label') ?? (el as HTMLMaterialMenuItemElement).label;
      });
      const middle = async (page: Page, selector: string) => {
        const { x, y, width, height } = (await (await page.$(selector))!.boundingBox())!;
        expect(width).toBeGreaterThanOrEqual(24);
        return [x + width / 2, y + height / 2] as const;
      };

      it('get wider and move by a menu, without dragging', async () => {
        const page = await table('resizable reorderable');
        const resized = await page.spyOnEvent('materialColumnResize');
        const reordered = await page.spyOnEvent('materialColumnReorder');
        const before = await columns(page);

        await page.focus('th:nth-child(2) .col-resize');
        expect(await focused(page)).toBe('Name: More options');
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => document.activeElement!.matches('material-menu-item'));
        await page.keyboard.press('ArrowDown');
        expect(await focused(page)).toBe('Wider');
        await page.keyboard.press('Enter');
        await page.waitForChanges();
        expect(resized).toHaveReceivedEventTimes(1);
        expect(parseInt((await columns(page))[1].slice(2))).toBe(parseInt(before[1].slice(2)) + 48);

        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('ArrowDown');
        expect(await focused(page)).toBe('Move right');
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => !document.querySelector('material-menu'));
        expect(reordered).toHaveReceivedEventDetail({ column: 'b', from: 1, to: 2 });
        expect((await columns(page)).map((column) => column[0])).toEqual(['a', 'c', 'b']);
        expect(await focused(page)).toBe('Name: More options');
      });

      it('a press opens the menu and closes it, a drag does not', async () => {
        const page = await table('resizable reorderable');
        const sorted = await page.spyOnEvent('materialSort');
        const [x, y] = await middle(page, 'th:nth-child(2) .col-resize');
        await page.mouse.click(x, y);
        await page.waitForSelector('material-menu:popover-open');
        await page.mouse.click(x, y);
        await page.waitForFunction(() => !document.querySelector('material-menu'));

        const before = await columns(page);
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + 30, y, { steps: 3 });
        await page.mouse.up();
        await page.waitForChanges();
        expect(parseInt((await columns(page))[1].slice(2))).toBe(parseInt(before[1].slice(2)) + 30);
        expect(await page.$('material-menu')).toBeNull();
        expect(sorted).not.toHaveReceivedEvent();
      });

      it('a header is read without its button, and none is left when they are fixed', async () => {
        const page = await table('reorderable');
        expect(await page.$$eval('th', (cells) => cells.map((th) => th.ariaLabel))).toEqual(['Id', 'Name', 'Total']);
        await page.$eval('material-data-table', (el) => { (el as HTMLMaterialDataTableElement).reorderable = false; });
        await page.waitForFunction(() => !document.querySelector('.col-resize'));
      });
    });

    it('what gets the focus comes out from under the pinned cells', async () => {
      const cells = (row: number) => Array.from({ length: 9 }, (_, i) => `<td><a href="#${row}-${i}">Cell${row}.${i}</a></td>`).join('');
      const page = await open(`
        <material-data-table sticky-header sticky-start="1" style="width: 400px; max-height: 200px">
          <table><thead><tr>${'<th>Column</th>'.repeat(9)}</tr></thead>
            <tbody>${Array.from({ length: 12 }, (_, i) => `<tr>${cells(i)}</tr>`).join('')}</tbody></table>
        </material-data-table>
      `);
      await page.focus('a[href="#11-8"]');
      const hidden: string[] = [];
      for (let i = 0; i < 100; i++) {
        await page.keyboard.down('Shift');
        await page.keyboard.press('Tab');
        await page.keyboard.up('Shift');
        const covered = await page.evaluate(() => {
          const link = document.activeElement!;
          const { left, right, top, bottom } = link.getBoundingClientRect();
          return [left + 1, (left + right) / 2, right - 1].every((x) =>
            document.elementFromPoint(x, (top + bottom) / 2) !== link) && link.textContent;
        });
        if (covered) hidden.push(covered);
      }
      expect(hidden).toEqual([]);
    });

    it('a virtual row is where it would be with all rows shown', async () => {
      const rows = Array.from({ length: 1000 }, (_, i) => `<tr><td>Row ${i}</td></tr>`).join('');
      const page = await open(`
        <material-data-table virtual style="max-height: 400px">
          <table><thead><tr><th>Name</th></tr></thead><tbody>${rows}</tbody></table>
        </material-data-table>
      `);
      const seen = await page.evaluate(async () => {
        const table = document.querySelector('material-data-table')!;
        const frame = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        const places: number[][] = [];
        for (const top of [0, 5000, 30000, 1e6]) {
          table.scrollTop = top;
          await frame();
          await frame();
          const all = Array.from(table.querySelectorAll('tbody tr:not(.v-spacer)')) as HTMLElement[];
          const shown = all.filter((row) => row.style.display !== 'none');
          const place = (row: Element) => row.getBoundingClientRect().top + table.scrollTop;
          const head = table.querySelector('thead')!;
          // under the header of 48px and a gap, every row is 56px and a gap
          places.push([
            table.scrollHeight,
            Math.round(place(shown[1]) - place(head) - 50 - all.indexOf(shown[1]) * 58),
          ]);
        }
        return places;
      });
      // a gap above the header, too
      const height = 2 + 50 + 1000 * 58;
      expect(seen).toEqual(seen.map(() => [height, 0]));
    });

    it('a virtual row keeps its focus and its place when it scrolls out', async () => {
      const rows = Array.from({ length: 300 }, (_, i) =>
        `<tr><td><input class="cell-edit" aria-label="Row ${i}" value="${i}"></td></tr>`).join('');
      const page = await open(`
        <material-data-table virtual style="max-height: 400px">
          <table><thead><tr><th>Name</th></tr></thead><tbody>${rows}</tbody></table>
        </material-data-table>
      `);
      const seen = await page.evaluate(async () => {
        const table = document.querySelector('material-data-table')!;
        const frame = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        const all = Array.from(table.querySelectorAll('tbody tr:not(.v-spacer)')) as HTMLElement[];
        const scroll = async (top: number) => {
          table.scrollTop = top;
          await frame();
          await frame();
        };
        await scroll(100 * 58);
        const input = all[101].querySelector('input')!;
        input.focus({ preventScroll: true });
        input.value = 'half';
        const place = () => Math.round(all[101].getBoundingClientRect().top + table.scrollTop);
        const before = [place(), table.scrollHeight];
        const result: boolean[] = [];
        for (const top of [0, 1e6, 100 * 58]) {
          await scroll(top);
          result.push(document.activeElement === input && place() === before[0] && table.scrollHeight === before[1]);
        }
        input.blur();
        await scroll(0);
        return [...result, all[101].style.display === 'none', table.querySelectorAll('.v-spacer').length];
      });
      expect(seen).toEqual([true, true, true, true, 2]);
    });
  });
});

describe('material-data-table column filters', () => {
  const MARKUP = `
    <form id="query" method="get">
      <input type="hidden" name="o" value="name">
      <div id="f-name" popover><material-textfield name="name" label="Name" value="bolt"></material-textfield></div>
      <div id="f-state" popover>
        <material-checkbox name="state" value="open" label="Open" checked></material-checkbox>
        <material-checkbox name="state" value="paid" label="Paid"></material-checkbox>
      </div>
      <div id="f-total" popover>
        <material-number-field name="min" label="From"></material-number-field>
        <input name="max" aria-label="To">
      </div>
      <div id="f-other" popover><input name="other" aria-label="Other"></div>
    </form>
    <form id="edit"><material-data-table id="t1" reorderable resizable><table>
      <thead><tr>
        <th data-column="name" data-filter="f-name" data-sort="name"><button type="button">Name</button></th>
        <th data-column="state" data-filter="f-state" data-hide-below="600">State</th>
        <th data-column="total" data-filter="f-total" class="numeric">Total</th>
      </tr></thead>
      <tbody><tr><td><input class="cell-edit" name="cell" value="Bolt"></td><td>open</td><td class="numeric">5</td></tr></tbody>
    </table></material-data-table></form>
    <material-data-table id="t2"><table>
      <thead><tr><th data-column="name" data-filter="f-other">Name</th></tr></thead>
      <tbody><tr><td>x</td></tr></tbody>
    </table></material-data-table>`;

  const open = async (dir = 'ltr') => {
    const page = await newE2EPage();
    await page.setViewport({ width: 900, height: 600 });
    await page.setContent(`<div dir="${dir}">${MARKUP}</div>`);
    await page.addStyleTag({ path: 'src/components/material-data-table/material-data-table.css' });
    await page.evaluate(() => {
      const w = window as any;
      w.log = [];
      document.addEventListener('submit', (e) => {
        if (e.defaultPrevented) return;
        e.preventDefault();
        w.log.push(`${(e.target as Element).id}?${new URLSearchParams(new FormData(e.target as HTMLFormElement) as never)}`);
      });
      document.addEventListener('materialFilter', (e) => w.log.push((e as CustomEvent).detail));
      document.addEventListener('materialSort', () => w.log.push('sort'));
    });
    await new Promise((r) => setTimeout(r, 100));
    return {
      page,
      log: () => page.evaluate(() => (window as any).log.splice(0)),
      label: (id: string, table = 't1') => page.evaluate((i, t) =>
        document.querySelector(`#${t} th[data-filter="${i}"] > .col-filter`)!.getAttribute('aria-label'), id, table),
      press: async (selector: string) => {
        await page.click(selector);
        await page.waitForChanges();
        await new Promise((r) => setTimeout(r, 50));
      },
      key: async (key: string) => {
        await page.keyboard.press(key as 'Enter');
        await page.waitForChanges();
        await new Promise((r) => setTimeout(r, 50));
      },
      isOpen: (id: string) => page.evaluate((i) => document.getElementById(i)!.matches(':popover-open'), id),
      focused: () => page.evaluate(() => {
        const el = document.activeElement!;
        return el.getAttribute('name') || el.closest('[name]')?.getAttribute('name') || `${el.className}:${el.getAttribute('popovertarget')}`;
      }),
    };
  };
  const button = (id: string) => `#t1 th[data-filter="${id}"] > .col-filter`;

  it('says what is filtered', async () => {
    const t = await open();
    expect(await t.label('f-name')).toBe('Filter: Name, bolt');
    expect(await t.label('f-state')).toBe('Filter: State, Open');
    expect(await t.label('f-total')).toBe('Filter: Total');
    expect(await t.label('f-other', 't2')).toBe('Filter: Name');
    await t.page.evaluate(() => document.querySelector('[data-column="total"]')!.setAttribute('data-filter-summary', '5 and more'));
    await t.page.waitForChanges();
    expect(await t.label('f-total')).toBe('Filter: Total, 5 and more');
    expect(await t.page.evaluate(() => document.querySelector('[data-column="name"]')!.getAttribute('aria-label'))).toBe('Name');
  });

  it('opens from the keyboard, Enter applies, and the sorting stays out of it', async () => {
    const t = await open();
    await t.page.focus(button('f-name'));
    await t.key('Enter');
    expect(await t.isOpen('f-name')).toBe(true);
    expect(await t.focused()).toBe('name');
    await t.page.keyboard.type('s');
    await t.key('Enter');
    expect(await t.isOpen('f-name')).toBe(false);
    expect(await t.focused()).toBe('col-filter active:f-name');
    const log = await t.log();
    expect(log).toHaveLength(2);
    expect(log[0]).toMatchObject({ column: 'name' });
    expect(log[1]).toBe(`query?o=name&name=${log[0].values.name[0]}&state=open&min=&max=&other=`);
    expect(log[0].values.name[0]).toContain('s');
  });

  it('Escape takes the changes back, a wrong text too', async () => {
    const t = await open();
    await t.press(button('f-state'));
    await t.press('#f-state [value="paid"]');
    await t.key('Escape');
    expect(await t.isOpen('f-state')).toBe(false);
    expect(await t.page.evaluate(() => (document.querySelector('[value="paid"]') as HTMLInputElement).checked)).toBe(false);

    await t.press(button('f-total'));
    await t.page.keyboard.type('abc');
    await t.key('Tab');
    await t.key('Escape');
    expect(await t.page.evaluate(() => {
      const field = document.querySelector('[name="min"]') as HTMLElement & { error: boolean };
      return [field.error, field.querySelector('material-textfield')!.shadowRoot!.querySelector('input')!.value];
    })).toEqual([false, '']);
    expect(await t.log()).toEqual([]);
  });

  it('Clear is about one column, and the page can keep the form', async () => {
    const t = await open();
    await t.page.evaluate(() => document.addEventListener('materialFilter', (e) => e.preventDefault()));
    await t.press(button('f-state'));
    await t.press('#f-state .md-column-filter-actions > :first-child');
    expect(await t.log()).toEqual([{ column: 'state', values: { state: [] } }]);
    expect(await t.label('f-state')).toBe('Filter: State');
    expect(await t.label('f-name')).toBe('Filter: Name, bolt');
  });

  it('Enter in a native input applies once, and only what is open', async () => {
    const t = await open();
    await t.press(button('f-total'));
    await t.page.focus('[name="max"]');
    await t.page.keyboard.type('9');
    await t.key('Enter');
    expect(await t.log()).toEqual([
      { column: 'total', values: { min: [], max: ['9'] } },
      'query?o=name&name=bolt&state=open&min=&max=9&other=',
    ]);
    expect(await t.label('f-total')).toBe('Filter: Total, 9');
  });

  it('works after the header is replaced, also while the filter is open', async () => {
    const t = await open();
    await t.press(button('f-name'));
    await t.page.evaluate(() => {
      const head = document.querySelector('#t1 thead')!;
      head.innerHTML = '<tr><th data-column="name" data-filter="f-name">Name</th><th>State</th><th>Total</th></tr>';
    });
    await t.page.waitForChanges();
    await t.key('Escape');
    expect(await t.focused()).toBe('col-filter active:f-name');
    await t.key('Enter');
    expect(await t.isOpen('f-name')).toBe(true);
    await t.key('Escape');
    expect(await t.page.evaluate(() => document.querySelectorAll('.md-column-filter-actions').length)).toBe(4);
  });

  it.each(['ltr', 'rtl'])('stays in the window, and is there for a hidden column, %s', async (dir) => {
    const t = await open(dir);
    await t.page.setViewport({ width: 360, height: 500 });
    await new Promise((r) => setTimeout(r, 100));
    await t.press('#t1 .row-more');
    await t.press('#t1 .detail-row .col-filter');
    expect(await t.isOpen('f-state')).toBe(true);
    const box = () => t.page.evaluate(() => {
      const r = document.querySelector(':popover-open')!.getBoundingClientRect();
      return r.width > 200 && r.left >= 0 && r.right <= innerWidth && r.top > 0 && r.bottom <= innerHeight;
    });
    expect(await box()).toBe(true);
    await t.key('Escape');
    await t.press(button('f-total'));
    expect(await box()).toBe(true);
  });
});

describe('material-data-table layout', () => {
  const HEAD = `<th class="cell-select"><input type="checkbox" data-select-all aria-label="All"></th>
    <th data-column="name" data-column-required>Name</th><th data-column="city">City</th>
    <th data-column="date" data-hide-below="500">Date</th><th data-column="total" class="numeric">Total</th>`;
  const BODY = `<tr class="row-group" data-group="a"><td colspan="4">Group A</td><td class="numeric">sum</td></tr>
    <tr><td><input type="checkbox" value="1"></td><td>n1</td><td><input class="cell-edit" name="c" value="c1"></td><td>d1</td><td>t1</td></tr>
    <tr><td><input type="checkbox" value="2"></td><td>n2</td><td>c2</td><td>d2</td><td>t2</td></tr>`;
  const table = (id: string, attrs: string) => `<material-data-table id="${id}" resizable reorderable ${attrs}><table>
    <thead><tr>${HEAD}</tr></thead><tbody>${BODY}</tbody></table></material-data-table>`;

  const open = async (attrs = 'layout=""', dir = 'ltr') => {
    const page = await newE2EPage();
    await page.setViewport({ width: 900, height: 700 });
    await page.setContent(`<div dir="${dir}"><button id="b" data-table-columns="t1">Columns</button>
      ${table('t1', attrs)}${table('t2', 'layout=""')}</div>`);
    await page.addStyleTag({ path: 'src/components/material-data-table/material-data-table.css' });
    await page.evaluate(() => {
      (window as any).log = [];
      document.addEventListener('materialLayoutChange', (e) => (window as any).log.push((e as CustomEvent).detail.layout));
    });
    const settle = async () => {
      await page.waitForChanges();
      await new Promise((r) => setTimeout(r, 60));
    };
    await settle();
    return {
      page,
      settle,
      log: () => page.evaluate(() => (window as any).log.splice(0)),
      // the text of the cells that are seen, with their colspan
      rows: (id = 't1') => page.evaluate((i) =>
        Array.from(document.querySelectorAll<HTMLTableRowElement>(`#${i} tr`)).map((row) =>
          Array.from(row.cells).filter((c) => getComputedStyle(c).display !== 'none' && !c.matches('.cell-more')).map((c) => {
            const box = c.querySelector('input');
            const text = box?.type === 'checkbox' ? '*' : box ? box.value
              : Array.from(c.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent!.trim()).join('');
            return c.colSpan > 1 ? `${text}:${c.colSpan}` : text;
          }).join(' ')), id),
      key: async (key: string) => {
        await page.keyboard.press(key as 'Enter');
        await settle();
      },
      set: async (layout: unknown) => {
        (await page.find('#t1')).setProperty('layout', layout);
        await settle();
      },
    };
  };
  const saved = (...keys: string[]) => JSON.stringify({
    columns: keys.map((key) => (key[0] === '-' ? { key: key.slice(1), hidden: true } : { key })),
  });

  it('comes from the server: order, hidden columns and totals', async () => {
    const t = await open(`layout='${saved('total', 'name', '-date', 'gone', 'city', 'name')}'`);
    expect(await t.rows()).toEqual([
      '* Total Name City', 'Group A sum :2', '* t1 n1 c1', '* t2 n2 c2',
    ]);
    expect(await t.rows('t2')).toEqual(['* Name City Date Total', 'Group A:4 sum', '* n1 c1 d1 t1', '* n2 c2 d2 t2']);
    expect(await t.log()).toEqual([]);
  });

  it('puts new rows, a new header and an empty state into the layout', async () => {
    const t = await open(`layout='${saved('total', '-city', 'name')}'`);
    // "date" is new: it stands after "city", which the server has before it
    expect((await t.rows())[0]).toBe('* Total Date Name');
    await t.page.evaluate(() => {
      document.querySelector('#t1 tbody')!.innerHTML = '<tr><td><input type="checkbox"></td><td>n3</td><td>c3</td><td>d3</td><td>t3</td></tr>';
    });
    await t.settle();
    expect((await t.rows())[1]).toBe('* t3 d3 n3');
    await t.page.evaluate(() => {
      document.querySelector('#t1 table')!.innerHTML = `<thead><tr><th data-column="name">Name</th><th data-column="name">Again</th>
        <th data-column="total">Total</th><th>No key</th></tr></thead><tbody><tr><td class="empty" colspan="4">Nothing</td></tr></tbody>`;
    });
    await t.settle();
    expect(await t.rows()).toEqual(['Name Again Total No key', 'Nothing:4']);
  });

  it.each(['not json', '5', '{"columns":{}}', '{"columns":[null,1,{"key":2}]}'])('is not broken by %s', async (layout) => {
    const t = await open(`layout='${layout}'`);
    expect((await t.rows())[0]).toBe('* Name City Date Total');
  });

  it.each(['ltr', 'rtl'])('is changed with the keyboard alone, %s', async (dir) => {
    const t = await open('layout=""', dir);
    await t.page.focus('#b');
    await t.key('Enter');
    const boxes = () => t.page.evaluate(() => Array.from(document.querySelectorAll<HTMLInputElement & { label: string }>('#t1 .md-column-chooser material-checkbox'))
      .map((b) => `${b.label}${b.checked ? '+' : '-'}${b.disabled ? ' locked' : ''}`));
    expect(await boxes()).toEqual(['Name+ locked', 'City+', 'Date+', 'Total+']);
    await t.key('Space');
    expect(await boxes()).toEqual(['Name+ locked', 'City-', 'Date+', 'Total+']);
    expect(await t.rows()).toEqual(['* Name Date Total', 'Group A:3 sum', '* n1 d1 t1', '* n2 d2 t2']);
    expect(await t.log()).toEqual([{ columns: [{ key: 'name' }, { key: 'city', hidden: true }, { key: 'date' }, { key: 'total' }] }]);
    expect((await t.rows('t2'))[0]).toBe('* Name City Date Total');
    await t.key('Escape');
    expect(await t.page.evaluate(() => [document.activeElement!.id, document.querySelectorAll('.md-column-chooser').length])).toEqual(['b', 0]);

    await t.page.focus('#t1 [data-column="total"] .col-resize');
    await t.key('Enter');
    await t.page.evaluate((d) => {
      const items = Array.from(document.querySelectorAll<HTMLElement & { label: string }>('#t1 material-menu-item'));
      (items.find((i) => i.label === (d === 'rtl' ? 'Move right' : 'Move left')) as HTMLElement).click();
    }, dir);
    await t.settle();
    expect((await t.rows())[0]).toBe('* Name Total Date');
    const [layout] = await t.log();
    expect(layout.columns.map((c: any) => c.key + (c.hidden ? '-' : '')).sort()).toEqual(['city-', 'date', 'name', 'total']);

    await t.page.focus('#b');
    await t.key('Enter');
    await t.page.click('#t1 .md-column-chooser material-button');
    await t.settle();
    expect(await t.rows()).toEqual(['* Name City Date Total', 'Group A:4 sum', '* n1 c1 d1 t1', '* n2 c2 d2 t2']);
    expect(await t.log()).toEqual([{ columns: [] }]);
  });

  it('a second press on the button closes the list', async () => {
    const t = await open();
    const count = () => t.page.evaluate(() => document.querySelectorAll('.md-column-chooser:popover-open').length);
    await t.page.click('#b');
    await t.settle();
    expect(await count()).toBe(1);
    await t.page.click('#b');
    await t.settle();
    expect(await count()).toBe(0);
  });

  it('a column hidden by the user is not in the details of a narrow table', async () => {
    const t = await open(`layout='${saved('name', '-city', 'date', 'total')}'`);
    await t.page.setViewport({ width: 400, height: 700 });
    await t.settle();
    await t.page.click('#t1 tbody .row-more');
    await t.settle();
    expect(await t.page.evaluate(() => document.querySelector('#t1 .detail-row')!.textContent)).toBe('Dated1');
  });

  it('keeps the widths, and gives a shown column a place', async () => {
    const t = await open(`layout='{"columns":[{"key":"name","width":300},{"key":"city","hidden":true}]}'`);
    const width = (key: string) => t.page.evaluate((k) =>
      (document.querySelector(`#t1 [data-column="${k}"]`) as HTMLElement).offsetWidth, key);
    expect(await width('name')).toBeGreaterThanOrEqual(300);
    await t.set({ columns: [{ key: 'name', width: 300 }] });
    expect(await width('city')).toBeGreaterThan(40);
    await t.set('');
    expect(await width('name')).toBeLessThan(300);
  });

  it('does not take the focus from a cell that is edited', async () => {
    const t = await open();
    await t.page.focus('#t1 .cell-edit');
    await t.page.keyboard.type('x');
    await t.set(saved('total', 'city', 'name'));
    expect((await t.rows())[2]).toContain('t1');
    expect(await t.page.evaluate(() => document.activeElement!.className)).toBe('cell-edit');
  });

  it('without the attribute nothing is arranged', async () => {
    const t = await open('');
    await t.page.click('#b');
    await t.settle();
    expect(await t.page.evaluate(() => document.querySelectorAll('.md-column-chooser').length)).toBe(0);
  });
});
