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
import { MaterialAppBar } from '../components/material-app-bar/material-app-bar';
import { MaterialCard } from '../components/material-card/material-card';
import { MaterialDialog } from '../components/material-dialog/material-dialog';
import { MaterialSearchAppBar } from '../components/material-search-app-bar/material-search-app-bar';
import { MaterialTooltip } from '../components/material-tooltip/material-tooltip';

// There is no `slotchange` here, and neither is there for the components of a
// server-rendered page: its slots are filled before our code arrives.
describe('what is in a slot from the start', () => {
  const cases: [string, unknown, string, string][] = [
    ['material-app-bar', MaterialAppBar, 'subtitle', '.subtitle.has-content'],
    ['material-card', MaterialCard, 'actions', '[part="actions"]:not([hidden])'],
    ['material-dialog', MaterialDialog, 'actions', '.dlg__actions:not([hidden])'],
    ['material-dialog', MaterialDialog, 'headline', '#dlg-headline'],
    ['material-dialog', MaterialDialog, 'icon', '.dlg__icon:not([hidden])'],
    ['material-search-app-bar', MaterialSearchAppBar, 'inside-trailing', '.inside-trailing.has-content'],
    ['material-search-app-bar', MaterialSearchAppBar, 'search', '.search-container.custom'],
    ['material-tooltip variant="rich"', MaterialTooltip, 'subhead', '[part="subhead"]:not([hidden])'],
    ['material-tooltip variant="rich"', MaterialTooltip, 'actions', '[part="actions"]:not([hidden])'],
  ];
  for (const [tag, component, slot, selector] of cases) {
    it(`${tag} shows its ${slot}`, async () => {
      const shown = async (content: string) => {
        const html = `<${tag}>${content}</${tag.split(' ')[0]}>`;
        const page = await newSpecPage({ components: [component], html });
        return !!page.root!.shadowRoot!.querySelector(selector);
      };
      expect(await shown(`<span slot="${slot}">Text</span>`)).toBe(true);
      expect(await shown('')).toBe(false);
    });
  }
});
