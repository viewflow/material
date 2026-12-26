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

// What runs by itself or loads something, and what no text needs.
const UNSAFE = ['script', 'style', 'iframe', 'frame', 'object', 'embed', 'base', 'link', 'meta', 'svg', 'math'];

type SetHTML = (html: string, options: { sanitizer: { removeElements: string[]; comments: boolean } }) => void;

/** Puts in HTML that somebody else has written. The server has to clean it, but
 *  what it has missed doesn't run here: no scripts, no handlers. */
export function setHTML(el: HTMLElement & { setHTML?: SetHTML }, html: string) {
  if (el.setHTML) {
    el.setHTML(html, { sanitizer: { removeElements: UNSAFE, comments: true } });
    return;
  }
  // Nothing loads or runs in a document of its own. The server has no parser
  // and runs nothing anyway.
  const body = typeof DOMParser === 'undefined'
    ? Object.assign(document.createElement('div'), { innerHTML: html })
    : new DOMParser().parseFromString(html, 'text/html').body;
  body.querySelectorAll(UNSAFE.join()).forEach((node) => node.remove());
  body.querySelectorAll('*').forEach((node) => {
    for (const { name, value } of Array.from(node.attributes)) {
      if (/^on/i.test(name) || /^javascript:/i.test(value.replace(/[\u0000-\u0020]/g, ''))) {
        node.removeAttribute(name);
      }
    }
  });
  el.textContent = '';
  while (body.firstChild) el.appendChild(body.firstChild);
}
