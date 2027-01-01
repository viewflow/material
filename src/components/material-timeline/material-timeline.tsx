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

import { Component, Element, Event, EventEmitter, Host, Prop, State, Watch, h } from '@stencil/core';
import { gettext } from '../../utils/i18n';
import { Live } from '../../utils/live';

/**
 * What has happened to a record and what is still to come, in the order that
 * your page gives. A stage can come twice, for example after a return.
 *
 * @slot - `material-timeline-item` elements.
 */
@Component({
  tag: 'material-timeline',
  styleUrl: 'material-timeline.css',
  shadow: true,
})
export class MaterialTimeline {
  @Element() el!: HTMLElement;

  /** Name of the list for screen readers. */
  @Prop() label?: string;
  /** There are older entries: a button before or after the items asks for them.
   *  Remove it when all of them are there. */
  @Prop({ reflect: true }) more?: 'start' | 'end';
  @Prop({ attribute: 'more-label' }) moreLabel = '';
  /** Set it while you load the older entries. */
  @Prop() loading = false;

  @State() private status = '';

  /** The user wants the older entries: add them to the list. */
  @Event() materialTimelineMore!: EventEmitter<void>;

  private list?: HTMLElement;
  private hadFocus = false;
  private count = 0;

  @Watch('more')
  handleMore() {
    this.hadFocus = !!this.el.shadowRoot!.activeElement;
  }

  @Watch('loading')
  handleLoading(loading: boolean) {
    if (loading) {
      this.count = this.el.children.length;
      this.status = '';
    } else if (this.el.children.length > this.count) {
      this.status = gettext('Older entries have been added');
    }
  }

  componentDidRender() {
    // The button that had the focus is gone.
    if (this.hadFocus && !this.el.shadowRoot!.activeElement) this.list!.focus({ preventScroll: true });
    this.hadFocus = false;
  }

  render() {
    const button = this.more && (
      <div class="more">
        <material-button
          variant="text"
          label={this.moreLabel || gettext('Show older entries')}
          softDisabled={this.loading}
          onClick={() => !this.loading && this.materialTimelineMore.emit()}
        />
      </div>
    );
    return (
      <Host>
        {this.more === 'start' && button}
        <div
          class="list"
          role="list"
          aria-label={this.label}
          aria-busy={this.loading ? 'true' : undefined}
          tabindex="-1"
          ref={(el) => (this.list = el)}
        >
          <slot />
        </div>
        {this.more === 'end' && button}
        <Live text={this.status} />
      </Host>
    );
  }
}
