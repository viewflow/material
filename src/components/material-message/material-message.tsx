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

import { Component, Element, Event, EventEmitter, Host, Prop, State, h } from '@stencil/core';
import { gettext } from '../../utils/i18n';
import { ownChildren } from '../../utils/light-dom';

export type MessageStatus = 'pending' | 'streaming' | 'complete' | 'stopped' | 'failed';

export interface MessageSource {
  title: string;
  href?: string;
  /** The place in the source: "page 4". */
  detail?: string;
  excerpt?: string;
}

/** A link of a source is a web address, never a script. */
const webAddress = (href?: string) => {
  try {
    return href && /^https?:$/.test(new URL(href, 'https://localhost').protocol) ? href : undefined;
  } catch {
    return undefined;
  }
};

/**
 * One message of a `material-chat`. `text` is shown as it is, never as HTML;
 * `[1]` in it links to the first of `sources`.
 *
 * @slot - What follows the text, such as a `material-proposal`, or the whole
 * content as HTML that your server has made safe.
 * @slot actions - Buttons under the message.
 */
@Component({
  tag: 'material-message',
  styleUrl: 'material-message.css',
  shadow: true,
})
export class MaterialMessage {
  @Element() el!: HTMLElement;

  /** Identifies the message in `update()` of `material-chat`. */
  @Prop({ attribute: 'message-id', reflect: true }) messageId?: string;
  @Prop({ reflect: true }) from: 'user' | 'assistant' = 'assistant';
  @Prop({ reflect: true }) status: MessageStatus = 'complete';
  @Prop() text = '';
  @Prop() sources: MessageSource[] = [];
  /** Shown when `status` is `failed`. */
  @Prop({ attribute: 'error-text' }) errorText = '';

  /** "Try again" on a stopped or failed answer. */
  @Event() materialMessageRetry!: EventEmitter<{ id?: string }>;

  @State() private hasContent = false;

  componentWillLoad() {
    this.handleSlot();
  }

  private handleSlot = () => {
    this.hasContent = ownChildren(this.el, ':not([slot])').length > 0;
  };

  private renderText() {
    return this.text.split(/(\[\d+\])/).map((part, i) => {
      const number = i % 2 ? Number(part.slice(1, -1)) : 0;
      const source = this.sources[number - 1];
      if (!source) return part;
      const href = webAddress(source.href);
      const label = `${gettext('Source')} ${number}: ${source.title}`;
      return href
        ? <a class="number" href={href} aria-label={label}>{number}</a>
        : <span class="number" role="img" aria-label={label}>{number}</span>;
    });
  }

  private renderSources() {
    return (
      <ol class="sources" aria-label={gettext('Sources')}>
        {this.sources.map((source, i) => {
          const href = webAddress(source.href);
          return (
            <li>
              <span class="number" aria-hidden="true">{i + 1}</span>
              <span>
                {href ? <a href={href}>{source.title}</a> : source.title}
                {source.detail && <span class="detail"> {source.detail}</span>}
                {source.excerpt && <q>{source.excerpt}</q>}
              </span>
            </li>
          );
        })}
      </ol>
    );
  }

  render() {
    const { status } = this;
    const unfinished = status === 'stopped' || status === 'failed';
    return (
      <Host
        role="article"
        aria-label={this.from === 'user' ? gettext('You') : gettext('Assistant')}
        aria-busy={status === 'pending' || status === 'streaming' ? 'true' : null}
      >
        <div class="content">
          {this.text && <span class="text">{this.renderText()}</span>}
          <div class={{ gap: !!this.text && this.hasContent }}><slot onSlotchange={this.handleSlot} /></div>
          {status === 'pending' && (
            <span class="dots" role="img" aria-label={gettext('The assistant is answering')}><i /><i /><i /></span>
          )}
        </div>
        {this.sources.length > 0 && this.renderSources()}
        {unfinished && (
          <div class={`note ${status}`}>
            <span>
              {status === 'stopped' ? gettext('Stopped') : this.errorText || gettext('The answer could not be loaded')}
            </span>
            <material-button
              variant="text"
              label={gettext('Try again')}
              onClick={() => this.materialMessageRetry.emit({ id: this.messageId })}
            />
          </div>
        )}
        <slot name="actions" />
      </Host>
    );
  }
}
