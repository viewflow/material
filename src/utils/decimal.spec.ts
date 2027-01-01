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

import { compare, decimal, toFixed, toText } from './decimal';

describe('decimal', () => {
  it.each([
    ['9007199254740993.01', '9007199254740993.01', '9007199254740993.01'],
    ['-0009.50', '-9.5', '-9.50'],
    ['100', '100', '100.00'],
    ['-0.00', '0', '0.00'],
    ['.5', '0.5', '0.50'],
    ['1.005', '1.005', '1.01'],
    ['-1.005', '-1.005', '-1.01'],
    ['-0.001', '-0.001', '0.00'],
    ['1e-7', '0.0000001', '0.00'],
    ['1.25E+3', '1250', '1250.00'],
  ])('%s', (value, text, fixed) => {
    expect(toText(decimal(value)!)).toBe(text);
    expect(toFixed(decimal(value)!, 2)).toBe(fixed);
  });

  it.each(['', '.', '-', 'any', 'NaN', '1,5', undefined])('%s is not a number', (value) => {
    expect(decimal(value)).toBe(null);
  });

  it('compares across scales', () => {
    const order = (a: string, b: string) => compare(decimal(a)!, decimal(b)!);
    expect(order('9007199254740993', '9007199254740992.99')).toBe(1);
    expect(order('-2', '-1.5')).toBe(-1);
    expect(order('1.50', '1.5')).toBe(0);
  });
});
