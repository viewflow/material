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

import {
  TimeRule, currentISO, formatDate, fromISODateTime, parseDateTime, parseDateTimeAny, toISO, toISODateTime,
} from './date-utils';
import { dateInputFormats, datetimeInputFormats } from './i18n';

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

describe('typed dates', () => {
  const page = window as unknown as Record<string, unknown>;
  const read = (locale: string, text: string) => {
    try {
      return toISO(parseDateTimeAny(dateInputFormats(locale), text));
    } catch {
      return 'error';
    }
  };
  afterEach(() => {
    delete page.get_format;
    document.documentElement.lang = '';
  });

  it.each([
    ['sv-SE', '31/12/26', 'error'],
    ['sv-SE', '31.12.26', 'error'],
    ['sv-SE', '26-12-31', '2026-12-31'],
    ['sv-SE', '31.12.2026', '2026-12-31'],
    ['en-CA', '31/12/2026', '2026-12-31'],
    ['ja-JP', '26/12/31', '2026-12-31'],
    ['hu-HU', '31/12/26', 'error'],
    ['hu-HU', '2026. 12. 31.', '2026-12-31'],
    ['de-DE', '31.12.26', '2026-12-31'],
    ['en-US', '12/31/26', '2026-12-31'],
  ])('in %s reads %s as %s', (locale, text, iso) => {
    expect(read(locale, text)).toBe(iso);
  });

  it('adds dates with a full year to the formats of Django', () => {
    page.get_format = (name: string) => ({
      DATE_INPUT_FORMATS: ['%Y-%m-%d', '%m/%d/%Y', '%m/%d/%y'],
      DATETIME_INPUT_FORMATS: ['%m/%d/%Y %H:%M'],
    })[name];
    expect(read('en', '31.12.2026')).toBe('2026-12-31');
    expect(read('en', '02/03/2026')).toBe('2026-02-03');
    expect(read('en', '31/12/26')).toBe('error');
    expect(toISODateTime(parseDateTimeAny(datetimeInputFormats('en'), '31.12.2026 09:05'))).toBe('2026-12-31T09:05');
  });

  it.each(['en', 'fr-FR', 'ru-RU', 'pt-BR', 'de-DE', 'es-ES'])('reads the month names that it writes in %s', locale => {
    document.documentElement.lang = locale;
    for (let month = 0; month < 12; month++) {
      const day = new Date(2026, month, 15);
      for (const format of ['%d %b %Y', '%d %B %Y', '%d %b %y', '%d.%m.%y']) {
        expect(toISO(parseDateTime(format, formatDate(format, day)))).toBe(toISO(day));
      }
    }
  });
});

describe('TimeRule', () => {
  it('without seconds', () => {
    const rule = new TimeRule('00:15', '09:00', '17:00');
    expect(rule.picker).toEqual({ precision: '00:15', minimum: '09:00', maximum: '17:00' });
    expect(['09:00', '17:00', '08:45', '17:15'].map((t) => rule.inRange(t))).toEqual([true, true, false, false]);
    expect([rule.snapped('10:08'), rule.snapped('08:00'), rule.snapped('23:59')]).toEqual(['10:15', '09:00', '17:00']);
    expect(rule.picked('10:15', '10:15')).toBe('10:15');
  });

  it('with seconds', () => {
    const rule = new TimeRule('00:00:15', '09:00:20', '17:00');
    expect(rule.picker).toEqual({ precision: '00:01', minimum: '09:00', maximum: '17:00' });
    expect([rule.inRange('09:00:15'), rule.inRange('09:00:30'), rule.inRange('17:00:01')]).toEqual([false, true, false]);
    expect([rule.onStep('10:00:45'), rule.onStep('10:00:50')]).toEqual([true, false]);
    expect(rule.snapped('10:08')).toBe('10:08:00');
    expect(rule.picked('10:15', '10:15:45')).toBe('10:15:45'); // the same minute
    expect(rule.picked('10:16', '10:15:45')).toBe('10:16:00');
    expect(rule.picked('09:00', '')).toBe('09:00:30'); // the first one allowed
  });
});
