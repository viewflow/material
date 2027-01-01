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

/** An exact decimal number, `units / 10 ** scale`. A JavaScript number keeps
 *  only about 15 digits. */
export interface Decimal {
  units: bigint;
  scale: number;
}

const ZERO = BigInt(0);
const power = (n: number) => BigInt('1' + '0'.repeat(n));

/** Reads "-1234.50" or "1e-7". null = not a number. */
export function decimal(value: string | number | null | undefined): Decimal | null {
  const m = /^([+-]?)(\d*)\.?(\d*)(?:e([+-]?\d{1,3}))?$/i.exec(String(value ?? '').trim());
  if (!m || !(m[2] || m[3])) return null;
  const places = m[3].replace(/0+$/, '');
  const scale = places.length - Number(m[4] ?? 0);
  const units = BigInt(m[2] + places + '0'.repeat(Math.max(0, -scale)));
  return { units: m[1] === '-' ? -units : units, scale: Math.max(0, scale) };
}

/** The units of `d` at another scale. Digits that don't fit are rounded. */
export function unitsAt(d: Decimal, scale: number): bigint {
  if (scale >= d.scale) return d.units * power(scale - d.scale);
  const by = power(d.scale - scale);
  const half = by / BigInt(2);
  return (d.units + (d.units < ZERO ? -half : half)) / by;
}

/** Below zero if a < b, zero if they are equal. */
export function compare(a: Decimal, b: Decimal): number {
  const scale = Math.max(a.scale, b.scale);
  const [x, y] = [unitsAt(a, scale), unitsAt(b, scale)];
  return x < y ? -1 : x > y ? 1 : 0;
}

/** "1234.50" with exactly so many decimal places. */
export function toFixed(d: Decimal, places: number): string {
  const units = unitsAt(d, places);
  const digits = String(units < ZERO ? -units : units).padStart(places + 1, '0');
  const at = digits.length - places;
  return (units < ZERO ? '-' : '') + digits.slice(0, at) + (places ? `.${digits.slice(at)}` : '');
}

/** "1234.5", without the zeros at the end. */
export function toText(d: Decimal): string {
  const text = toFixed(d, d.scale);
  return d.scale ? text.replace(/\.?0+$/, '') : text;
}
