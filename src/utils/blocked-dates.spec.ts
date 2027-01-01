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

import { blockedReason } from './blocked-dates';

describe('blockedReason', () => {
  const blocked = { weekdays: [0, 6], dates: { '2027-01-01': 'New Year', '2028-02-29': '' }, reason: 'Closed' };

  it.each([
    ['2027-01-01', 'New Year'],
    ['2027-01-02', 'Closed'], // Saturday
    ['2027-01-04', ''],
    ['2028-02-29', 'Closed'],
    ['2027-02-29', ''], // no such day
    ['', ''],
  ])('%s: "%s"', (iso, reason) => {
    expect(blockedReason(blocked, iso)).toBe(reason);
    expect(blockedReason(JSON.stringify(blocked), iso)).toBe(reason);
  });

  it('takes a list, and no rule', () => {
    expect(blockedReason({ dates: ['2027-05-09'] }, '2027-05-09')).toBe('Not available');
    expect(blockedReason(undefined, '2027-05-09')).toBe('');
    expect(blockedReason('', '2027-05-09')).toBe('');
  });
});
