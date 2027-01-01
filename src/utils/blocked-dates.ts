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

import { gettext } from './i18n';
import { fromISO } from './date-utils';

/** Dates that can't be chosen between `min` and `max`. */
export interface BlockedDates {
  /** 0 = Sunday … 6 = Saturday. */
  weekdays?: number[];
  /** ISO dates, or the reason for each: `{"2027-01-01": "New Year"}`. */
  dates?: string[] | Record<string, string>;
  /** Said for all that have no reason of their own. */
  reason?: string;
}

const parsed = new Map<string, BlockedDates>();

function read(blocked: BlockedDates | string): BlockedDates {
  if (typeof blocked !== 'string') return blocked;
  let value = parsed.get(blocked);
  if (!value) {
    try {
      value = Object(JSON.parse(blocked)) as BlockedDates;
    } catch {
      console.warn('blocked: this is no JSON', blocked);
      value = {};
    }
    parsed.set(blocked, value);
  }
  return value;
}

/** Why an ISO date can't be chosen. '' = it can. */
export function blockedReason(blocked: BlockedDates | string | undefined, iso: string): string {
  const day = blocked && fromISO(iso);
  if (!day) return '';
  const { weekdays, dates, reason } = read(blocked);
  const usual = reason || gettext('Not available');
  if (Array.isArray(dates)) {
    if (dates.includes(iso)) return usual;
  } else if (dates && iso in dates) {
    return dates[iso] || usual;
  }
  return weekdays?.includes(day.getDay()) ? usual : '';
}

/** "01/01/2027: New Year" */
export function blockedError(blocked: BlockedDates | string | undefined, iso: string, shown: string): string {
  const reason = blockedReason(blocked, iso);
  return reason && `${shown}: ${reason}`;
}
