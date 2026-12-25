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
  it('reflects loading/sticky-header state into public host attributes', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <material-data-table loading sticky-header>
        <table><thead><tr><th>Name</th></tr></thead><tbody><tr><td>A</td></tr></tbody></table>
      </material-data-table>
    `);
    const el = await page.find('material-data-table');
    expect(el.getAttribute('aria-busy')).toBe('true');
    expect(el.getAttribute('tabindex')).toBe('0');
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

  describe('with its styles', () => {
    const open = async (html: string) => {
      const page = await newE2EPage();
      await page.setContent(html);
      await page.addStyleTag({ path: 'src/components/material-data-table/material-data-table.css' });
      await page.addStyleTag({ content: '* { transition: none !important }' });
      await page.waitForChanges();
      return page;
    };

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
  });
});
