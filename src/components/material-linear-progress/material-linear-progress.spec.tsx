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
import { MaterialLinearProgress } from './material-linear-progress';

describe('material-linear-progress', () => {
  it('renders a progressbar with no aria-value* while indeterminate', async () => {
    const page = await newSpecPage({
      components: [MaterialLinearProgress],
      html: `<material-linear-progress></material-linear-progress>`,
    });
    expect(page.root!.getAttribute('role')).toBe('progressbar');
    expect(page.root!.getAttribute('aria-label')).toBe('Loading');
    expect(page.root!.getAttribute('aria-valuemin')).toBeNull();
    expect(page.root!.getAttribute('aria-valuemax')).toBeNull();
    expect(page.root!.getAttribute('aria-valuenow')).toBeNull();
  });

  it('exposes aria-valuemin/max/now once a determinate value is set', async () => {
    const page = await newSpecPage({
      components: [MaterialLinearProgress],
      html: `<material-linear-progress value="50"></material-linear-progress>`,
    });
    expect(page.root!.getAttribute('aria-valuemin')).toBe('0');
    expect(page.root!.getAttribute('aria-valuemax')).toBe('100');
    expect(page.root!.getAttribute('aria-valuenow')).toBe('50');
  });

  it('clamps out-of-range values to 0..100 for aria-valuenow', async () => {
    const over = await newSpecPage({
      components: [MaterialLinearProgress],
      html: `<material-linear-progress value="150"></material-linear-progress>`,
    });
    expect(over.root!.getAttribute('aria-valuenow')).toBe('100');

    const under = await newSpecPage({
      components: [MaterialLinearProgress],
      html: `<material-linear-progress value="-20"></material-linear-progress>`,
    });
    expect(under.root!.getAttribute('aria-valuenow')).toBe('0');
  });

  it('uses the label prop for aria-label instead of the default', async () => {
    const page = await newSpecPage({
      components: [MaterialLinearProgress],
      html: `<material-linear-progress label="Uploading"></material-linear-progress>`,
    });
    expect(page.root!.getAttribute('aria-label')).toBe('Uploading');
  });

  it('paused reflects as a host attribute', async () => {
    const page = await newSpecPage({
      components: [MaterialLinearProgress],
      html: `<material-linear-progress paused></material-linear-progress>`,
    });
    expect(page.root!.getAttribute('paused')).toBe('');
  });

  it('wavy reflects as a host attribute', async () => {
    const page = await newSpecPage({
      components: [MaterialLinearProgress],
      html: `<material-linear-progress wavy></material-linear-progress>`,
    });
    expect(page.root!.getAttribute('wavy')).toBe('');
  });

  it('draws an active bar sized to value and a stop indicator by default when determinate', async () => {
    const page = await newSpecPage({
      components: [MaterialLinearProgress],
      html: `<material-linear-progress value="50"></material-linear-progress>`,
    });
    const svg = page.root!.shadowRoot!.querySelector('svg')!;
    expect(svg.querySelectorAll('path.active').length).toBe(1);
    expect(svg.querySelectorAll('path.track').length).toBe(1);
    expect(svg.querySelector('path.stop')).not.toBeNull();
  });

  it('stop-indicator="never" hides the stop indicator even when determinate', async () => {
    const page = await newSpecPage({
      components: [MaterialLinearProgress],
      html: `<material-linear-progress value="50" stop-indicator="never"></material-linear-progress>`,
    });
    expect(page.root!.shadowRoot!.querySelector('path.stop')).toBeNull();
  });

  it('stop-indicator="always" shows the stop indicator even while indeterminate', async () => {
    const page = await newSpecPage({
      components: [MaterialLinearProgress],
      html: `<material-linear-progress stop-indicator="always"></material-linear-progress>`,
    });
    expect(page.root!.shadowRoot!.querySelector('path.stop')).not.toBeNull();
  });

  it('renders no stop indicator while indeterminate under the default "auto" mode', async () => {
    const page = await newSpecPage({
      components: [MaterialLinearProgress],
      html: `<material-linear-progress></material-linear-progress>`,
    });
    expect(page.root!.shadowRoot!.querySelector('path.stop')).toBeNull();
  });

  it('draws the lines in the given thickness', async () => {
    const page = await newSpecPage({
      components: [MaterialLinearProgress],
      html: `<material-linear-progress value="50" thickness="8"></material-linear-progress>`,
    });
    const { style } = page.root as HTMLElement;
    expect(style.getPropertyValue('--thickness')).toBe('8px');
    expect(style.getPropertyValue('--height')).toBe('8px');
  });

  it('two lines run along the track while indeterminate', async () => {
    const page = await newSpecPage({
      components: [MaterialLinearProgress],
      html: `<material-linear-progress></material-linear-progress>`,
    });
    const svg = page.root!.shadowRoot!.querySelector('svg')!;
    expect(svg.querySelectorAll('path.active').length).toBe(2);
    expect(svg.querySelectorAll('path.track').length).toBe(3);

    (page.root as any).value = 50;
    await page.waitForChanges();
    expect(svg.querySelectorAll('path.active').length).toBe(1);
    expect(svg.querySelectorAll('path.track').length).toBe(1);
  });

  it('the wave is flat up to 10% and from 95% on', async () => {
    const page = await newSpecPage({
      components: [MaterialLinearProgress],
      html: `<material-linear-progress wavy value="10"></material-linear-progress>`,
    });
    const line = () => page.root!.shadowRoot!.querySelector('path.active')!.getAttribute('d')!;
    expect(line().startsWith('M0 0q10 0 20 0')).toBe(true);

    for (const [value, start] of [[11, 'M0 0q10 6 20 0'], [94, 'M0 0q10 6 20 0'], [95, 'M0 0q10 0 20 0']] as const) {
      (page.root as any).value = value;
      await page.waitForChanges();
      expect(line().startsWith(start)).toBe(true);
    }
  });
});
