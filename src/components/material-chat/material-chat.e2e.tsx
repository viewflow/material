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

import { E2EPage, newE2EPage } from '@stencil/core/testing';

const open = async (html: string) => {
  const page = await newE2EPage();
  await page.setContent(html);
  return page;
};

const send = async (page: E2EPage, ...changes: object[]) => {
  const taken = await page.evaluate(async (list: any[]) => {
    const result: boolean[] = [];
    for (const change of list) result.push(await (document.querySelector('material-chat') as any).update(change));
    return result;
  }, changes);
  await page.waitForChanges();
  await new Promise((done) => setTimeout(done, 50));
  return taken;
};

const answer = (page: E2EPage) => page.evaluate(() => {
  const chat = document.querySelector('material-chat')!;
  const message = chat.querySelector('material-message:last-of-type') as any;
  return [message.status, message.text, chat.shadowRoot!.querySelector('[role=status]')!.textContent];
});

describe('material-chat', () => {
  it('puts an answer together, and announces its start and its end only', async () => {
    const page = await open('<material-chat><material-message from="user">Why?</material-message></material-chat>');
    expect((await answer(page))[2]).toBe('');
    await send(page, { id: 'a', status: 'pending' });
    expect(await answer(page)).toEqual(['pending', '', 'The assistant is answering']);
    await send(page, { id: 'a', append: 'It ' }, { id: 'a', append: 'waits.' });
    expect(await answer(page)).toEqual(['streaming', 'It waits.', 'The assistant is answering']);
    await send(page, { id: 'a', status: 'complete' });
    expect(await answer(page)).toEqual(['complete', 'It waits.', 'It waits.']);
  });

  it('a new message can be found at once', async () => {
    const page = await open('<material-chat></material-chat>');
    expect(await page.evaluate(async () => {
      await (document.querySelector('material-chat') as any).update({ id: 'a', text: 'Hi' });
      return !!document.querySelector('[message-id="a"]');
    })).toBe(true);
  });

  it('a late part does not bring a stopped answer back, a new try does', async () => {
    const page = await open('<material-chat></material-chat>');
    await send(page, { id: 'a', append: 'Half' }, { id: 'a', status: 'stopped' });
    expect(await send(page, { id: 'a', append: ' more' }, { id: 'a', status: 'complete' })).toEqual([false, false]);
    expect(await answer(page)).toEqual(['stopped', 'Half', 'Stopped']);

    const retry = await page.spyOnEvent('materialMessageRetry');
    await page.evaluate(() => (document.querySelector('material-message')!.shadowRoot!.querySelector('material-button') as HTMLElement).click());
    expect(retry).toHaveReceivedEventDetail({ id: 'a' });
    expect(await send(page, { id: 'a', status: 'pending' }, { id: 'a', append: 'All' })).toEqual([true, true]);
    await send(page, { id: 'a', status: 'failed', errorText: 'No connection' });
    expect(await answer(page)).toEqual(['failed', 'All', 'No connection']);
  });

  it('shows text as text, and links only to web addresses', async () => {
    const page = await open('<material-chat></material-chat>');
    await send(page, {
      id: 'a',
      text: '<b id="x">Bold</b> [1] and [2], not [3]',
      sources: [{ title: 'Policy', href: '/policy/', detail: 'page 4' }, { title: 'Bad', href: 'javascript:alert(1)' }],
    });
    const seen = await page.evaluate(() => {
      const root = document.querySelector('material-message')!.shadowRoot!;
      return [
        root.querySelector('.content')!.textContent,
        !!root.querySelector('b'),
        Array.from(root.querySelectorAll('a')).map((a) => a.getAttribute('href')),
        root.querySelector('a')!.getAttribute('aria-label'),
      ];
    });
    expect(seen).toEqual(['<b id="x">Bold</b> 1 and 2, not [3]', false, ['/policy/', '/policy/'], 'Source 1: Policy']);
  });

  it('follows the end, but not while the user reads something above', async () => {
    const page = await open('<div style="height:300px"><material-chat></material-chat></div>');
    const long = 'Line\n'.repeat(40);
    const view = (top?: number) => page.evaluate(async (top) => {
      const root = document.querySelector('material-chat')!.shadowRoot!;
      const box = root.querySelector('.viewport')!;
      if (top !== undefined) box.scrollTop = top;
      await new Promise((done) => setTimeout(done, 100));
      return [Math.round(box.scrollTop), box.scrollHeight - box.clientHeight - box.scrollTop < 2, !!root.querySelector('.jump')];
    }, top);
    await send(page, { id: 'a', append: long }, { id: 'a', append: long });
    expect((await view()).slice(1)).toEqual([true, false]);
    expect(await view(100)).toEqual([100, false, true]);
    await send(page, { id: 'a', append: long });
    expect(await view()).toEqual([100, false, true]);
    await page.evaluate(() => (document.querySelector('material-chat')!.shadowRoot!.querySelector('.jump') as HTMLElement).click());
    expect((await view()).slice(1)).toEqual([true, false]);
    expect(await page.evaluate(() => document.activeElement!.shadowRoot!.activeElement!.className)).toBe('viewport');
    await view(0);
    await send(page, { id: 'b', from: 'user', text: 'Next' });
    expect((await view()).slice(1)).toEqual([true, false]);
  });
});

describe('material-prompt', () => {
  it('sends with Enter, not with Shift or in an input method, and sends the form', async () => {
    const page = await open('<form><material-prompt name="q" aria-label="Ask"></material-prompt></form>');
    await page.evaluate(() => {
      (window as any).sent = [];
      document.forms[0].addEventListener('submit', (e) => {
        e.preventDefault();
        (window as any).sent.push(new FormData(document.forms[0]).get('q'));
      });
    });
    const el = await page.find('material-prompt');
    const sent = () => page.evaluate(() => (window as any).sent);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter'); // nothing to send
    await page.keyboard.type('One');
    await page.keyboard.down('Shift');
    await page.keyboard.press('Enter');
    await page.keyboard.up('Shift');
    await page.keyboard.type('two');
    await page.evaluate(() => document.querySelector('material-prompt')!.shadowRoot!.querySelector('textarea')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, composed: true })));
    expect(await sent()).toEqual([]);
    await page.keyboard.press('Enter');
    await page.waitForChanges();
    expect(await sent()).toEqual(['One\ntwo']);
    expect(await el.getProperty('value')).toBe('');

    await page.evaluate(() => document.addEventListener('materialPromptSubmit', (e) => e.preventDefault()));
    await page.keyboard.type('Kept');
    await page.keyboard.press('Enter');
    expect(await el.getProperty('value')).toBe('Kept');
    expect((await sent()).length).toBe(1);
  });

  it('one line of text stands in the middle, also with a larger font', async () => {
    const page = await open('<material-prompt value="Hello"></material-prompt>');
    for (const size of ['14px', '16px', '20px']) {
      await page.evaluate((s) => { document.documentElement.style.fontSize = s; }, size);
      await new Promise((r) => setTimeout(r, 60));
      expect(await page.evaluate(() => {
        const middle = (el: Element) => { const r = el.getBoundingClientRect(); return (r.top + r.bottom) / 2; };
        const host: HTMLElement = document.querySelector('material-prompt') as never;
        const [text, button] = ['textarea', 'material-icon-button'].map((s) => middle(host.shadowRoot!.querySelector(s)!));
        return Math.abs(text - button) < 1 && Math.abs(text - middle(host)) < 1;
      })).toBe(true);
    }
  });

  it('has its full height after a hidden part of the page opens', async () => {
    const page = await open('<div hidden><material-prompt value="one&#10;two"></material-prompt></div>');
    const height = () => page.evaluate(() =>
      document.querySelector('material-prompt')!.shadowRoot!.querySelector('textarea')!.offsetHeight);
    await page.evaluate(() => { document.querySelector('div')!.hidden = false; });
    await new Promise((r) => setTimeout(r, 100));
    expect(await height()).toBe(72);
    await page.evaluate(() => { document.querySelector('div')!.hidden = true; });
    (await page.find('material-prompt')).setProperty('value', '');
    await page.waitForChanges();
    await page.evaluate(() => { document.querySelector('div')!.hidden = false; });
    await new Promise((r) => setTimeout(r, 100));
    expect(await height()).toBe(48);
  });

  it('while it is busy, it stops the answer and keeps the draft', async () => {
    const page = await open('<material-prompt busy></material-prompt>');
    const submitted = await page.spyOnEvent('materialPromptSubmit');
    const stopped = await page.spyOnEvent('materialPromptStop');
    await page.keyboard.press('Tab');
    await page.keyboard.type('Next');
    await page.keyboard.press('Enter');
    expect(submitted).not.toHaveReceivedEvent();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await page.waitForChanges();
    expect(stopped).toHaveReceivedEventTimes(1);
    expect(await (await page.find('material-prompt')).getProperty('value')).toBe('Next');
  });
});
