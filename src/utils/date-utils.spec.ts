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

import { currentISO, formatDate, fromISODateTime, parseDateTime, toISODateTime } from './date-utils';

describe('wall times', () => {
  it('reads the date and time in the requested zone at midnight', () => {
    const now = new Date('2026-01-01T00:05:00Z');
    expect(currentISO('UTC', now)).toBe('2026-01-01T00:05');
    expect(currentISO('America/Los_Angeles', now)).toBe('2025-12-31T16:05');
    expect(currentISO('+05:45', now)).toBe('2026-01-01T05:50');
    expect(currentISO('-03:30', now)).toBe('2025-12-31T20:35');
  });

  it('uses the offset at the instant of the shortcut', () => {
    const zone = 'America/New_York';
    expect(currentISO(zone, new Date('2026-03-08T06:59Z'))).toBe('2026-03-08T01:59');
    expect(currentISO(zone, new Date('2026-03-08T07:00Z'))).toBe('2026-03-08T03:00');
  });

  it('does not normalize a local time during parsing or display', () => {
    const format = '%d.%m.%Y %H:%M';
    const local = '08.03.2026 02:30';
    const iso = '2026-03-08T02:30';
    expect(toISODateTime(parseDateTime(format, local))).toBe(iso);
    expect(formatDate(format, fromISODateTime(iso)!)).toBe(local);
  });

  it.each(['2026-02-29', '2026-13-01', '2026-00-01', '2026-01-00'])('rejects %s', value => {
    expect(() => parseDateTime('%Y-%m-%d', value)).toThrow();
  });
});
