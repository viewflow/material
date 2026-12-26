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

import { firstDayOfWeek, gettext } from './i18n';

describe('gettext', () => {
  const page = window as unknown as Record<string, unknown>;
  // What JavaScriptCatalog of Django leaves on the page
  const catalog = {
    django: { jsi18n_initialized: true },
    gettext: (text: string) => ({ Close: 'Закрыть' })[text] ?? text,
    get_format: (name: string) => ({ FIRST_DAY_OF_WEEK: 1 })[name],
  };
  afterEach(() => Object.keys(catalog).forEach((name) => delete page[name]));

  it('is English without a catalog', () => {
    expect(gettext('Close')).toBe('Close');
  });

  it('takes the text and the formats from the catalog of the page', () => {
    Object.assign(page, catalog);
    expect(gettext('Close')).toBe('Закрыть');
    expect(firstDayOfWeek('en-US')).toBe(1);
  });

  it('keeps them after jquery.init.js of the admin has made a new window.django', () => {
    Object.assign(page, catalog, { django: { jQuery: () => undefined } });
    expect(gettext('Close')).toBe('Закрыть');
    expect(firstDayOfWeek('en-US')).toBe(1);
  });
});
