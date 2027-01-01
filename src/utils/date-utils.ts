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

/**
 * Tiny date helpers — strftime-style format/parse plus ISO conversion.
 * Ported from viewflow/components/vf-field-datetime/date-utils.js with the
 * month-name table sourced from our `i18n.ts` shim.
 *
 * Intentionally browser-baseline — no Temporal, no date-fns.
 */

import { monthNames } from './i18n';

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function daysInMonth(year: number, month0: number): number {
  return new Date(year, month0 + 1, 0).getDate();
}

// A local input is a calendar date and a clock reading. Constructing a Date
// would move a skipped hour forward according to the browser's DST rules.
interface DateParts {
  year: number; month: number; day: number;
  hour: number; minute: number; second: number;
}

function parts(value: Date | DateParts): DateParts {
  return value instanceof Date ? {
    year: value.getFullYear(), month: value.getMonth(), day: value.getDate(),
    hour: value.getHours(), minute: value.getMinutes(), second: value.getSeconds(),
  } : value;
}

export function formatDate(format: string, value: Date | DateParts): string {
  const d = parts(value);
  let out = '';
  for (let i = 0; i < format.length; i++) {
    const ch = format[i];
    if (ch !== '%') { out += ch; continue; }
    const spec = format[i + 1];
    switch (spec) {
      case 'd': out += pad2(d.day); break;
      case 'm': out += pad2(d.month + 1); break;
      case 'b': out += monthNames('short')[d.month]; break;
      case 'B': out += monthNames('long')[d.month]; break;
      case 'Y': out += String(d.year); break;
      case 'y': out += pad2(d.year % 100); break;
      case 'I': out += pad2(d.hour % 12 || 12); break;
      case 'H': out += pad2(d.hour); break;
      case 'M': out += pad2(d.minute); break;
      case 'S': out += pad2(d.second); break;
      case 'p': out += d.hour >= 12 ? 'pm' : 'am'; break;
      case '%': out += '%'; break;
      default:
        if (spec) out += `%${spec}`;
    }
    i++;
  }
  return out;
}

const VALUE_SPLIT_RE = /[.\-/:\s,]+/;
const FORMAT_SPEC_RE = /%[a-zA-Z%]/g;

// Natural digit width for a numeric strftime spec — used by the compact
// "single digit block" shortcut (`15052026` → 15/05/2026).
const NATURAL_WIDTH: Record<string, number> = {
  '%d': 2, '%m': 2, '%Y': 4, '%y': 2,
  '%H': 2, '%I': 2, '%M': 2, '%S': 2,
};

function pivotTwoDigitYear(yy: number): number {
  // Python `time.strptime` / Django convention: 00–68 → 20xx, 69–99 → 19xx.
  return yy < 69 ? 2000 + yy : 1900 + yy;
}

function lookupMonthName(part: string): number {
  // "janv.": the separators have taken the dot of the typed one.
  const plain = (name: string) => name.toLowerCase().replace(/\.$/, '');
  const target = plain(part);
  const tables = [monthNames('short'), monthNames('long')];
  for (const tbl of tables) {
    const idx = tbl.findIndex(n => plain(n) === target);
    if (idx !== -1) return idx;
  }
  return -1;
}

interface ParsedFields extends DateParts {
  hour12: boolean; isPM: boolean | null;
}

function assignSpec(spec: string, part: string, out: ParsedFields): void {
  switch (spec) {
    case '%d':
      if (!/^\d{1,2}$/.test(part)) throw new Error(`Invalid day "${part}"`);
      out.day = parseInt(part, 10);
      return;
    case '%m':
      if (!/^\d{1,2}$/.test(part)) throw new Error(`Invalid month "${part}"`);
      out.month = parseInt(part, 10) - 1;
      return;
    case '%Y':
      if (!/^\d{4}$/.test(part)) throw new Error(`Invalid year "${part}"`);
      out.year = parseInt(part, 10);
      return;
    case '%y':
      if (!/^\d{2}$/.test(part)) throw new Error(`Invalid 2-digit year "${part}"`);
      out.year = pivotTwoDigitYear(parseInt(part, 10));
      return;
    case '%b':
    case '%B': {
      // Accept either short or long; if the part is purely numeric, fall
      // back to month-number parsing so a `%b` slot still tolerates `5`.
      if (/^\d{1,2}$/.test(part)) {
        out.month = parseInt(part, 10) - 1;
        return;
      }
      const idx = lookupMonthName(part);
      if (idx === -1) throw new Error(`Invalid month name "${part}"`);
      out.month = idx;
      return;
    }
    case '%H':
      if (!/^\d{1,2}$/.test(part)) throw new Error(`Invalid hour "${part}"`);
      out.hour = parseInt(part, 10);
      if (out.hour > 23) throw new Error(`Hour out of range "${part}"`);
      return;
    case '%I':
      if (!/^\d{1,2}$/.test(part)) throw new Error(`Invalid hour "${part}"`);
      out.hour = parseInt(part, 10);
      if (out.hour < 1 || out.hour > 12) throw new Error(`12h hour out of range "${part}"`);
      out.hour12 = true;
      return;
    case '%M':
      if (!/^\d{1,2}$/.test(part)) throw new Error(`Invalid minute "${part}"`);
      out.minute = parseInt(part, 10);
      if (out.minute > 59) throw new Error(`Minute out of range "${part}"`);
      return;
    case '%S':
      if (!/^\d{1,2}$/.test(part)) throw new Error(`Invalid second "${part}"`);
      out.second = parseInt(part, 10);
      if (out.second > 59) throw new Error(`Second out of range "${part}"`);
      return;
    case '%p': {
      const p = part.toLowerCase();
      if (p === 'am' || p === 'a.m.') { out.isPM = false; return; }
      if (p === 'pm' || p === 'p.m.') { out.isPM = true; return; }
      throw new Error(`Invalid AM/PM "${part}"`);
    }
    default:
      // Unknown / unsupported spec — ignore.
      return;
  }
}

export function parseDateTime(format: string, value: string): DateParts {
  const specs = (format.match(FORMAT_SPEC_RE) ?? []).filter(s => s !== '%%');
  if (specs.length === 0) {
    throw new Error(`Format "${format}" has no recognised specs`);
  }

  const trimmed = value.trim();
  if (!trimmed) throw new Error('Empty value');

  // "31/12/26" is no "%y-%m-%d" of 2031: a short year comes first only with the
  // separator of the format.
  const yearFirst = /^%y([^%\w])/.exec(format);
  const separator = /^\d+([^\d])/.exec(trimmed);
  if (yearFirst && separator && yearFirst[1] !== separator[1]) {
    throw new Error(`Date "${value}" does not match format "${format}"`);
  }

  // Normalise dotted period forms (`a.m.` / `p.m.`) before splitting so the
  // dots inside don't confuse the separator regex. Then peel a glued period
  // off the trailing digits (`9:05pm` → `9:05 pm`) for the same reason.
  const pre = trimmed
    .replace(/a\.m\./gi, 'am')
    .replace(/p\.m\./gi, 'pm')
    .replace(/(\d)(am|pm)\b/gi, '$1 $2')
    // ISO 8601 `YYYY-MM-DDTHH:MM` — split the T between digits.
    .replace(/(\d)T(\d)/g, '$1 $2');
  let parts = pre.split(VALUE_SPLIT_RE).filter(Boolean);

  // Compact-digit shortcut: one block whose width matches sum of natural
  // widths (e.g. `15052026` against `%d %m %Y` → 2+2+4 = 8).
  if (parts.length === 1 && /^\d+$/.test(parts[0])) {
    const widths = specs.map(s => NATURAL_WIDTH[s] ?? 0);
    const totalNatural = widths.reduce((a, b) => a + b, 0);
    if (totalNatural > 0 && parts[0].length === totalNatural) {
      const sliced: string[] = [];
      let cursor = 0;
      for (const w of widths) {
        sliced.push(parts[0].slice(cursor, cursor + w));
        cursor += w;
      }
      parts = sliced;
    }
  }

  // Year-omitted shortcut: missing exactly one slot and that slot is the year.
  if (parts.length === specs.length - 1) {
    const yearIdx = specs.findIndex(s => s === '%Y' || s === '%y');
    if (yearIdx !== -1) {
      const yyyy = String(new Date().getFullYear());
      const filled = [...parts];
      filled.splice(yearIdx, 0, specs[yearIdx] === '%Y' ? yyyy : yyyy.slice(-2));
      parts = filled;
    }
  }

  if (parts.length !== specs.length) {
    throw new Error(`Date "${value}" does not match format "${format}"`);
  }

  const out: ParsedFields = {
    day: NaN, month: NaN, year: NaN,
    hour: NaN, minute: NaN, second: 0,
    hour12: false, isPM: null,
  };
  for (let i = 0; i < specs.length; i++) {
    assignSpec(specs[i], parts[i], out);
  }

  // Date components — required when any date spec is in the format. If none
  // are, default to today so a pure-time format (e.g. `%H:%M`) still produces
  // a valid Date.
  const hasDateSpec = specs.some(s => s === '%Y' || s === '%y' || s === '%m'
    || s === '%d' || s === '%b' || s === '%B');
  if (hasDateSpec) {
    if (Number.isNaN(out.day) || Number.isNaN(out.month) || Number.isNaN(out.year)) {
      throw new Error(`Date "${value}" missing components for "${format}"`);
    }
  } else {
    const now = new Date();
    out.year = now.getFullYear();
    out.month = now.getMonth();
    out.day = now.getDate();
  }

  // Time components — default to 00:00:00 when missing.
  if (Number.isNaN(out.hour)) out.hour = 0;
  if (Number.isNaN(out.minute)) out.minute = 0;

  // Resolve 12h with AM/PM. Without explicit period, leave the value as-is
  // (treat 12 as noon when `%I` alone) so manual entry of `12:30` doesn't
  // silently shift to midnight.
  let hour = out.hour;
  if (out.hour12) {
    if (out.isPM === true) {
      hour = hour === 12 ? 12 : hour + 12;
    } else if (out.isPM === false) {
      hour = hour === 12 ? 0 : hour;
    }
  }

  if (hasDateSpec && (out.year < 1 || out.month < 0 || out.month > 11 ||
    out.day < 1 || out.day > daysInMonth(out.year, out.month))) {
    throw new Error(`Date "${value}" is out of range`);
  }
  out.hour = hour;
  return out;
}

export function parseDateTimeAny(formats: string[], value: string): DateParts {
  let lastErr: unknown;
  for (const f of formats) {
    try { return parseDateTime(f, value); }
    catch (e) { lastErr = e; }
  }
  throw lastErr instanceof Error ? lastErr : new Error(`No format matched "${value}"`);
}

export function toISO(value: Date | DateParts): string {
  const d = parts(value);
  return `${String(d.year).padStart(4, '0')}-${pad2(d.month + 1)}-${pad2(d.day)}`;
}

export function fromISO(s: string): Date | null {
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const y = parseInt(m[1], 10);
  const mo = parseInt(m[2], 10) - 1;
  const d = parseInt(m[3], 10);
  const dt = new Date(y, mo, d, 0, 0, 0);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== d) return null;
  return dt;
}

const clocks = new Map<string, Intl.DateTimeFormat>();

/** Read both parts from the same instant, including when a dialog crosses midnight. */
export function currentISO(timeZone?: string, now = new Date()): string {
  if (!timeZone || timeZone === 'local') return toISODateTime(now);
  const offset = /^([+-])(\d\d):(\d\d)$/.exec(timeZone);
  if (offset) {
    const minutes = (Number(offset[2]) * 60 + Number(offset[3])) * (offset[1] === '-' ? -1 : 1);
    return new Date(now.getTime() + minutes * 60000).toISOString().slice(0, 16);
  }
  let clock = clocks.get(timeZone);
  if (!clock) {
    try {
      clock = new Intl.DateTimeFormat('en', {
        timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
        hourCycle: 'h23', hour: '2-digit', minute: '2-digit',
      });
    } catch {
      return toISODateTime(now);
    }
    clocks.set(timeZone, clock);
  }
  const p: Record<string, string> = {};
  for (const part of clock.formatToParts(now)) p[part.type] = part.value;
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export function todayISO(timeZone?: string): string {
  return currentISO(timeZone).slice(0, 10);
}

/** ISO 24h time `HH:MM`, or `HH:MM:SS`. Date's calendar fields are ignored. */
export function toISOTime(value: Date | DateParts, seconds = false): string {
  const d = parts(value);
  return `${pad2(d.hour)}:${pad2(d.minute)}${seconds ? `:${pad2(d.second)}` : ''}`;
}

/** The seconds since midnight of `H:MM` or `H:MM:SS`. */
export function toSeconds(time: string | undefined): number | null {
  const m = /^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/.exec(time || '');
  return m && (Number(m[1]) * 60 + Number(m[2])) * 60 + Number(m[3] ?? 0);
}

/** A `precision` of `HH:MM:SS` turns the seconds on. */
export const hasSeconds = (precision: string) => /^\d+:\d+:\d+$/.test(precision || '');

/** The limits of a time field, and how a time fits them. In seconds. */
export class TimeRule {
  readonly seconds: boolean;
  readonly step: number;
  private min: number;
  private max: number;

  constructor(private precision: string, private minimum: string, private maximum: string) {
    this.seconds = hasSeconds(precision);
    this.step = toSeconds(precision) || (this.seconds ? 1 : 60);
    this.min = toSeconds(minimum) ?? 0;
    this.max = toSeconds(maximum) ?? 24 * 3600 - 1;
  }

  inRange(time: string): boolean {
    const total = toSeconds(time);
    return total !== null && total >= this.min && total <= this.max;
  }

  onStep(time: string): boolean {
    return toSeconds(time)! % this.step === 0;
  }

  /** The nearest time that the step and the limits allow. */
  snapped(time: string): string {
    return this.time(Math.round((toSeconds(time) ?? 0) / this.step) * this.step);
  }

  /** The picker knows hours and minutes. The seconds stay with their minute,
   *  another minute begins with the first second that is allowed. */
  picked(time: string, before: string): string {
    if (!this.seconds || !time) return time;
    if (before.slice(0, 5) === time) return before.length > 5 ? before : `${before}:00`;
    return this.time(Math.ceil(Math.max(toSeconds(time)!, this.min) / this.step) * this.step);
  }

  /** What the picker gets. */
  get picker() {
    return {
      precision: this.step % 60 ? '00:01' : (this.precision || '').slice(0, 5),
      minimum: (this.minimum || '').slice(0, 5),
      maximum: (this.maximum || '').slice(0, 5),
    };
  }

  private time(total: number): string {
    const s = Math.min(Math.max(total, this.min), this.max);
    const time = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60];
    return time.slice(0, this.seconds ? 3 : 2).map(pad2).join(':');
  }
}

/** `%H:%M` → `%H:%M:%S` */
export const withSeconds = (format: string) =>
  format.includes('%S') ? format : format.replace('%M', '%M:%S');

/** Parse `HH:MM` or `HH:MM:SS` (24h, zero-padded). Returns a Date on 1970-01-01 with the
 *  given time, or `null` for malformed / out-of-range input. */
export function fromISOTime(s: string): Date | null {
  if (!s) return null;
  const m = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(s);
  if (!m) return null;
  return new Date(1970, 0, 1, parseInt(m[1], 10), parseInt(m[2], 10), Number(m[3] ?? 0));
}

export function nowISOTime(timeZone?: string): string {
  return currentISO(timeZone).slice(11);
}

/** ISO `YYYY-MM-DDTHH:MM`, or with `:SS` (HTML `datetime-local` shape, no zone). */
export function toISODateTime(d: Date | DateParts, seconds = false): string {
  return `${toISO(d)}T${toISOTime(d, seconds)}`;
}

/** Parse `YYYY-MM-DDTHH:MM` or `…:SS`. Strict — returns null for malformed input. */
export function fromISODateTime(s: string): DateParts | null {
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(s);
  if (!m) return null;
  const y = parseInt(m[1], 10);
  const mo = parseInt(m[2], 10) - 1;
  const day = parseInt(m[3], 10);
  const h = parseInt(m[4], 10);
  const mi = parseInt(m[5], 10);
  if (mo < 0 || mo > 11 || day < 1 || day > daysInMonth(y, mo)) return null;
  return { year: y, month: mo, day, hour: h, minute: mi, second: Number(m[6] ?? 0) };
}

/** Add `n` months to an ISO date (clamping day to the new month's length). */
export function addMonthsISO(iso: string, n: number): string {
  const d = fromISO(iso);
  if (!d) return iso;
  const target = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = daysInMonth(target.getFullYear(), target.getMonth());
  target.setDate(Math.min(d.getDate(), last));
  return toISO(target);
}

/** True iff `iso` falls within [min, max]; unset bounds are treated as open. */
export function inRange(iso: string, min?: string, max?: string): boolean {
  if (min && iso < min) return false;
  if (max && iso > max) return false;
  return true;
}
