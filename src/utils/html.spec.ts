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

import { MockDocument } from '@stencil/core/mock-doc';
import { setHTML } from './html';

// Without `Element.setHTML` and without a parser: the server. The browser's two
// ways are in material-rich-text.e2e.tsx.
describe('setHTML', () => {
  const clean = (html: string) => {
    const el = new MockDocument().createElement('div') as unknown as HTMLElement;
    setHTML(el, html);
    return el.innerHTML;
  };

  it('keeps the text and its look', () => {
    const html = '<p>Hi <b>there</b>, <a href="/docs/">read</a></p><ul><li>one</li></ul>';
    expect(clean(html)).toBe(html);
  });

  it('drops what runs or loads', () => {
    expect(clean('<p onclick="alert(1)">Hi</p><script>alert(1)</script><iframe src="/x"></iframe>')).toBe('<p>Hi</p>');
    expect(clean('<img src="/a.png" onerror="alert(1)">')).toBe('<img src="/a.png">');
    expect(clean('<a href="java\tscript:alert(1)">x</a>')).toBe('<a>x</a>');
  });
});
