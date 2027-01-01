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

const text = (page: E2EPage) => page.evaluate(() => Array.from(document.querySelectorAll('material-timeline-item'))
  .map((el) => Array.from(el.shadowRoot!.querySelectorAll('.label, .state, .meta')).map((n) => n.textContent).join(' | ')));

describe('material-timeline', () => {
  it('keeps the order, repeated stages and several who wait', async () => {
    const page = await newE2EPage();
    await page.setContent(`<html lang="en"><material-timeline label="History">
      <material-timeline-item label="Submitted" actor="Ann" datetime="2026-12-31T23:30:00Z" time-zone="Asia/Almaty"></material-timeline-item>
      <material-timeline-item label="Manager" state="rejected" state-text="Returned" datetime="2027-01-02"></material-timeline-item>
      <material-timeline-item label="Submitted"></material-timeline-item>
      <material-timeline-item label="Finance" state="pending" actor="Bob" due="2027-01-05"></material-timeline-item>
      <material-timeline-item label="Legal" state="pending"></material-timeline-item>
      <material-timeline-item label="Audit" state="skipped"></material-timeline-item>
      <material-timeline-item label="Payment" planned></material-timeline-item>
    </material-timeline></html>`);
    expect((await text(page)).map((t) => t.replace(/\u202f/g, ' '))).toEqual([
      'Submitted | Completed | Ann · Jan 1, 2027, 4:30 AM',
      'Manager | Returned | Jan 2, 2027',
      'Submitted | Completed',
      'Finance | Waiting | Bob | Due: Jan 5, 2027',
      'Legal | Waiting',
      'Audit | Skipped',
      'Payment | Planned',
    ]);
    const tree = await page.accessibility.snapshot({ interestingOnly: false });
    const find = (node: typeof tree, role: string): (typeof tree)[] => [
      ...(node!.role === role ? [node] : []),
      ...(node!.children ?? []).flatMap((c) => find(c, role)),
    ];
    expect(find(tree, 'list').map((n) => n!.name)).toEqual(['History']);
    expect(find(tree, 'listitem')).toHaveLength(7);
  });

  it('opens the details with the keyboard, and has none without content', async () => {
    const page = await newE2EPage();
    await page.setContent(`<material-timeline>
      <material-timeline-item label="A"></material-timeline-item>
      <material-timeline-item label="B"><p slot="details" id="d">${'longword'.repeat(60)}</p></material-timeline-item>
    </material-timeline>`);
    const shown = () => page.evaluate(() => document.getElementById('d')!.checkVisibility({ contentVisibilityAuto: true } as never));
    expect(await shown()).toBe(false);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await page.waitForChanges();
    expect(await shown()).toBe(true);
    await page.setViewport({ width: 320, height: 600 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.keyboard.press('Enter');
    await page.emulateMediaType('print');
    expect(await page.evaluate(() => document.getElementById('d')!.getBoundingClientRect().height)).toBeGreaterThan(20);
  });

  it('asks for older entries and keeps the focus', async () => {
    const page = await newE2EPage();
    await page.setContent(`<material-timeline more="start"><material-timeline-item label="New"></material-timeline-item></material-timeline>`);
    const more = await page.spyOnEvent('materialTimelineMore');
    const focused = () => page.evaluate(() => document.activeElement!.shadowRoot?.activeElement?.className ?? document.activeElement!.tagName);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await page.evaluate(() => { document.querySelector('material-timeline')!.loading = true; });
    await page.waitForChanges();
    await page.keyboard.press('Enter');
    expect(more).toHaveReceivedEventTimes(1);
    await page.evaluate(() => {
      const list = document.querySelector('material-timeline')!;
      list.insertAdjacentHTML('afterbegin', '<material-timeline-item label="Old"></material-timeline-item>');
      list.loading = false;
    });
    await page.waitForChanges();
    expect(await page.evaluate(() => document.activeElement!.shadowRoot!.activeElement!.tagName)).toBe('MATERIAL-BUTTON');
    await page.evaluate(() => { document.querySelector('material-timeline')!.more = undefined; });
    await page.waitForChanges();
    expect(await focused()).toBe('list');
    expect(await text(page)).toEqual(['Old | Completed', 'New | Completed']);
  });
});
