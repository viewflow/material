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

import { h, FunctionalComponent } from '@stencil/core';
import { keepFocus } from './field';
import { gettext } from './i18n';

interface FieldChipProps {
  label: string;
  disabled: boolean;
  onRemove: (e: MouseEvent) => void;
}

/** A selected value inside a field: Google's input chip. The control of the
 *  field takes over the focus when the button goes. */
export const FieldChip: FunctionalComponent<FieldChipProps> = ({ label, disabled, onRemove }) => (
  <span class="chip">
    <span class="chip-label">{label}</span>
    <button
      type="button"
      class="chip-remove"
      aria-label={`${gettext('Remove')} ${label}`}
      disabled={disabled}
      onClick={(e: MouseEvent) => {
        const root = (e.currentTarget as Element).getRootNode() as ShadowRoot;
        if (root.activeElement === e.currentTarget) root.getElementById('input')?.focus();
        onRemove(e);
      }}
      onMouseDown={keepFocus}
    >
      <span class="icon" aria-hidden="true">close</span>
    </button>
  </span>
);
