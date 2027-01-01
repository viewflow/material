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

/** A click beside the box of a dialog has the dialog itself as its target. */
const isBeside = (e: MouseEvent) => {
  const dialog = e.currentTarget as HTMLElement;
  const box = dialog.getBoundingClientRect();
  return e.target === dialog
    && (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom);
};

/** Listeners for a <dialog>: `dismiss` is called when the backdrop is clicked.
 *  The press has to start there too: the end of a text selection that goes out
 *  of the dialog is not a click on the backdrop. */
export function onBackdropClick(dismiss: () => void) {
  let pressed = false;
  return {
    onPointerDown: (e: PointerEvent) => { pressed = isBeside(e); },
    onClick: (e: MouseEvent) => {
      if (pressed && isBeside(e)) dismiss();
      pressed = false;
    },
  };
}
