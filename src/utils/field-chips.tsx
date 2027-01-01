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
  key?: string;
  label: string;
  disabled: boolean;
  onRemove: (e: MouseEvent) => void;
}

/** A selected value inside a field: Google's input chip. The control of the
 *  field takes over the focus when the button goes. */
export const FieldChip: FunctionalComponent<FieldChipProps> = ({ key, label, disabled, onRemove }) => (
  <span class="chip" key={key}>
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
    />
  </span>
);

interface FieldChipsProps {
  values: string[];
  labelFor: (value: string) => string;
  disabled: boolean;
  /** How many chips to show; the rest waits behind "+N". */
  max?: number;
  expanded: boolean;
  onExpand: (expanded: boolean) => void;
  onRemove: (value: string, e: MouseEvent) => void;
}

/** How many of the values `max` hides. */
export const hiddenChips = (values: string[], max?: number) =>
  (max != null && max >= 0 ? Math.max(0, values.length - max) : 0);

/** All selected values of a field. */
export const FieldChips: FunctionalComponent<FieldChipsProps> = (props) => {
  const { values, expanded, onExpand } = props;
  const hidden = hiddenChips(values, props.max);
  const shown = hidden && !expanded ? values.slice(0, props.max) : values;
  return [
    ...shown.map((v) => (
      <FieldChip
        key={`chip-${v}`}
        label={props.labelFor(v)}
        disabled={props.disabled}
        onRemove={(e) => props.onRemove(v, e)}
      />
    )),
    hidden > 0 && (
      <button
        key="more"
        type="button"
        class="chip chip-more"
        aria-expanded={expanded ? 'true' : 'false'}
        aria-label={expanded ? null : `+${hidden}, ${gettext('show all')}`}
        onClick={(e: MouseEvent) => {
          e.stopPropagation(); // no click for the field, which opens the list
          onExpand(!expanded);
        }}
        onMouseDown={keepFocus}
      >
        {expanded ? gettext('Show less') : `+${hidden}`}
      </button>
    ),
  ];
};

/** What the field says once as many are selected as it takes. */
export const limitText = (max: number) =>
  gettext('No more than %s can be selected').replace('%s', String(max));
