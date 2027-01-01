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

import { Component, Element, Host, Method, Prop, State, h } from '@stencil/core';
import { gettext } from '../../utils/i18n';
import { ownChildren, watchChildren } from '../../utils/light-dom';
import { Live } from '../../utils/live';
import type { MessageSource, MessageStatus } from '../material-message/material-message';

export interface ChatUpdate {
  id: string;
  from?: 'user' | 'assistant';
  status?: MessageStatus;
  /** Replaces the text. */
  text?: string;
  /** Goes on with the text: the next part of a stream. */
  append?: string;
  sources?: MessageSource[];
  errorText?: string;
}

const isOver = (status: MessageStatus) => status !== 'pending' && status !== 'streaming';

/** How far from the end still counts as the end, in px. */
const NEAR = 24;

/**
 * A conversation: messages and the field under them. It fills its container, a
 * `material-side-sheet` for example. It does not talk to a server: you listen
 * to `materialPromptSubmit` and pass the answer to `update()`.
 *
 * @slot - `material-message` elements, the oldest first.
 * @slot prompt - A `material-prompt`.
 */
@Component({
  tag: 'material-chat',
  styleUrl: 'material-chat.css',
  shadow: true,
})
export class MaterialChat {
  @Element() el!: HTMLElement;

  /** Names the messages for a screen reader. */
  @Prop({ attribute: 'aria-label' }) ariaLabel?: string;

  @State() private atEnd = true;
  @State() private announced = '';

  private viewport?: HTMLElement;
  private top = 0;
  private messages?: HTMLElement;
  private children?: MutationObserver;
  private sizes?: ResizeObserver;
  private statuses = new WeakMap<Element, MessageStatus>();

  connectedCallback() {
    this.children = watchChildren(this.el, this.handleMessages, ['status']);
    if (this.viewport) this.watchSizes();
  }

  componentDidLoad() {
    for (const message of this.list()) this.statuses.set(message, message.status);
    this.watchSizes();
  }

  disconnectedCallback() {
    this.children?.disconnect();
    this.sizes?.disconnect();
  }

  /** Add a message, or change the one with the same `id`. Returns `false` for
   *  what comes too late: an answer that is stopped, failed, or complete only
   *  starts again with the status `pending`. */
  @Method()
  async update(change: ChatUpdate): Promise<boolean> {
    let message = this.list().find((m) => m.messageId === change.id);
    if (!message) {
      message = document.createElement('material-message');
      message.messageId = change.id;
      message.setAttribute('message-id', change.id); // to be found before it renders
      message.from = change.from ?? 'assistant';
      message.status = change.status ?? (change.append === undefined ? 'complete' : 'streaming');
      message.text = '';
      this.el.append(message);
    } else {
      const status = change.status ?? (change.append === undefined ? message.status : 'streaming');
      if (isOver(message.status) && status !== message.status && status !== 'pending') return false;
      if (status === 'pending') {
        message.text = '';
        message.sources = [];
      }
      message.status = status;
    }
    if (change.text !== undefined) message.text = change.text;
    if (change.append) message.text += change.append;
    if (change.sources) message.sources = change.sources;
    if (change.errorText !== undefined) message.errorText = change.errorText;
    return true;
  }

  private list() {
    return ownChildren<HTMLMaterialMessageElement>(this.el, 'material-message');
  }

  // The parts of a stream are not announced, only its start and its end.
  private handleMessages = () => {
    for (const message of this.list()) {
      const { status, from } = message;
      if (!status || this.statuses.get(message) === status) continue;
      this.statuses.set(message, status);
      if (from === 'user') {
        this.toEnd();
      } else if (status === 'pending') {
        this.announced = gettext('The assistant is answering');
      } else if (isOver(status)) {
        const text = message.text || message.textContent!.trim();
        this.announced = status === 'complete' ? text
          : status === 'stopped' ? gettext('Stopped')
            : message.errorText || gettext('The answer could not be loaded');
      }
    }
  };

  /** New text moves the view only for those who are reading the end. */
  private watchSizes() {
    this.sizes?.disconnect();
    if (typeof ResizeObserver === 'undefined') return;
    this.sizes = new ResizeObserver(() => this.atEnd && this.toEnd());
    this.sizes.observe(this.viewport!);
    this.sizes.observe(this.messages!);
  }

  private toEnd() {
    this.atEnd = true;
    this.viewport?.scrollTo({ top: this.viewport.scrollHeight, behavior: 'instant' });
  }

  private handleScroll = () => {
    const { scrollTop, scrollHeight, clientHeight } = this.viewport!;
    // The end can move away by itself; only the reader goes up.
    if (scrollHeight - clientHeight - scrollTop < NEAR) this.atEnd = true;
    else if (scrollTop < this.top) this.atEnd = false;
    this.top = scrollTop;
  };

  private jump = () => {
    this.viewport!.focus({ preventScroll: true }); // the button goes away
    this.toEnd();
  };

  render() {
    return (
      <Host>
        <div class="box">
          <div
            class="viewport"
            role="log"
            aria-live="off"
            aria-label={this.ariaLabel || gettext('Messages')}
            tabindex="0"
            ref={(el) => (this.viewport = el)}
            onScroll={this.handleScroll}
          >
            <div class="messages" ref={(el) => (this.messages = el)}><slot /></div>
          </div>
          {!this.atEnd && (
            <material-icon-button
              class="jump"
              variant="tonal"
              icon="arrow_downward"
              aria-label={gettext('Go to the latest message')}
              onClick={this.jump}
            />
          )}
        </div>
        <slot name="prompt" />
        <Live text={this.announced} />
      </Host>
    );
  }
}
