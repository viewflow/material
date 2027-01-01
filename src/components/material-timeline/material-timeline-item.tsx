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

import { Component, Element, Host, Prop, State, h } from '@stencil/core';
import { gettext, shortDateTime } from '../../utils/i18n';
import { hasSlotted } from '../../utils/light-dom';

export type TimelineState = 'completed' | 'current' | 'pending' | 'rejected' | 'skipped';

const ICONS: Record<TimelineState, string> = {
  completed: 'check',
  current: 'play_arrow',
  pending: 'hourglass_empty',
  rejected: 'close',
  skipped: 'skip_next',
};

/**
 * One event or step of a `material-timeline`.
 *
 * @slot - A comment or links, always visible.
 * @slot details - What the user can open.
 */
@Component({
  tag: 'material-timeline-item',
  styleUrl: 'material-timeline-item.css',
  shadow: true,
})
export class MaterialTimelineItem {
  @Element() el!: HTMLElement;

  /** What has happened: "Submitted for approval". */
  @Prop() label!: string;
  /** `pending` waits for somebody; several items can wait at once. */
  @Prop({ reflect: true }) state: TimelineState = 'completed';
  /** Your words for the state, such as "Returned". */
  @Prop({ attribute: 'state-text' }) stateText = '';
  /** A step that has not been reached. It is no record of an event. */
  @Prop({ reflect: true }) planned = false;
  /** Who did it, or who has to. */
  @Prop() actor?: string;
  /** When, in ISO 8601: `2027-01-15T10:30:00Z`, or a date alone. */
  @Prop() datetime?: string;
  /** Until when, in the same form. */
  @Prop() due?: string;
  /** Instead of the icon of the state. */
  @Prop() icon?: string;
  /** IANA time zone for the times. Without it, the one of the user. */
  @Prop({ attribute: 'time-zone' }) timeZone?: string;
  /** BCP-47 tag; without it, the language of the page. */
  @Prop() locale = '';
  @Prop({ attribute: 'details-label' }) detailsLabel = '';

  @State() private hasDetails = false;

  componentWillLoad() {
    this.hasDetails = hasSlotted(this.el, 'details');
  }

  private stateName(): string {
    if (this.stateText) return this.stateText;
    if (this.planned) return gettext('Planned');
    switch (this.state) {
      case 'current': return gettext('In progress');
      case 'pending': return gettext('Waiting');
      case 'rejected': return gettext('Rejected');
      case 'skipped': return gettext('Skipped');
      default: return gettext('Completed');
    }
  }

  private time(iso: string) {
    return <time dateTime={iso}>{shortDateTime(iso, this.locale || undefined, this.timeZone)}</time>;
  }

  render() {
    return (
      <Host role="listitem">
        <div class="item">
          <span class="marker" aria-hidden="true">
            {this.icon || (this.planned ? 'more_horiz' : ICONS[this.state] ?? ICONS.completed)}
          </span>
          <div class="body">
            <div class="head">
              <span class="label">{this.label}</span>{' '}
              <span class="state">{this.stateName()}</span>
            </div>
            {(this.actor || this.datetime) && (
              <div class="meta">
                {this.actor}
                {this.actor && this.datetime && ' · '}
                {this.datetime && this.time(this.datetime)}
              </div>
            )}
            {this.due && <div class="meta">{gettext('Due')}: {this.time(this.due)}</div>}
            <div class="text"><slot /></div>
            <details hidden={!this.hasDetails}>
              <summary>
                {this.detailsLabel || gettext('Details')}
                <span class="md-live">: {this.label}</span>
              </summary>
              <slot name="details" onSlotchange={() => (this.hasDetails = hasSlotted(this.el, 'details'))} />
            </details>
          </div>
        </div>
      </Host>
    );
  }
}
