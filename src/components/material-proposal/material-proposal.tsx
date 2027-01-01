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
import { hasSlotted } from '../../utils/light-dom';
import { Live } from '../../utils/live';

export type ProposalStatus =
  'proposed' | 'awaiting' | 'running' | 'completed' | 'declined' | 'failed' | 'expired';

export interface ProposalParameter {
  label: string;
  value: string;
}

/**
 * What an assistant wants to do, for the user to approve or decline. It runs
 * nothing itself: your application does, and then sets `status`. Everything in
 * the properties is shown as text, never as HTML.
 *
 * @slot - More about the action: what it changes, or a form with what is missing.
 * @slot actions - A link or a button before Decline and Approve, to review the record for example.
 */
@Component({
  tag: 'material-proposal',
  styleUrl: 'material-proposal.css',
  shadow: true,
})
export class MaterialProposal {
  @Element() el!: HTMLElement;

  /** Comes with the events. */
  @Prop({ attribute: 'proposal-id', reflect: true }) proposalId?: string;
  /** The action as a question: "Send for review?" */
  @Prop() label!: string;
  @Prop() icon?: string;
  /** Who proposes it. */
  @Prop() origin?: string;
  @Prop() parameters: ProposalParameter[] = [];
  /** `proposed` has no buttons yet, `awaiting` asks. An approved action is
   *  `running` until you know that it is `completed` or `failed`. */
  @Prop({ reflect: true }) status: ProposalStatus = 'awaiting';
  /** How it went, instead of the usual words for the status. */
  @Prop({ attribute: 'status-text' }) statusText = '';
  /** Offer to run a failed action again. Only if it is safe to do it twice. */
  @Prop() retryable = false;
  @Prop({ attribute: 'approve-label' }) approveLabel = '';
  @Prop({ attribute: 'decline-label' }) declineLabel = '';

  /** The user has decided and your application has not answered yet. */
  @State() private decided = false;

  @Event() materialProposalApprove!: EventEmitter<{ id?: string }>;
  @Event() materialProposalDecline!: EventEmitter<{ id?: string }>;

  private card?: HTMLElement;
  private hadFocus = false;

  @Watch('status')
  handleStatus() {
    this.decided = false;
    // The buttons go away: what has asked keeps the focus.
    this.hadFocus = !!this.el.shadowRoot!.activeElement;
  }

  componentDidRender() {
    if (this.hadFocus && !this.el.shadowRoot!.activeElement) this.card!.focus({ preventScroll: true });
    this.hadFocus = false;
  }

  private decide(approved: boolean) {
    if (this.decided) return;
    this.decided = true;
    (approved ? this.materialProposalApprove : this.materialProposalDecline).emit({ id: this.proposalId });
  }

  private result(): [icon: string, text: string] | undefined {
    switch (this.status) {
      case 'running': return ['', gettext('In progress…')];
      case 'completed': return ['check_circle', gettext('Done')];
      case 'declined': return ['block', gettext('Declined')];
      case 'failed': return ['error', gettext('The action has failed')];
      case 'expired': return ['schedule', gettext('No longer available')];
    }
  }

  render() {
    const [icon, usual] = this.result() ?? [];
    const asks = this.status === 'awaiting';
    const fails = this.status === 'failed' && this.retryable;
    const text = usual && (this.statusText || usual);
    const button = (variant: 'text' | 'filled', label: string, approve: boolean) => (
      <material-button
        variant={variant}
        label={label}
        softDisabled={this.decided}
        onClick={() => this.decide(approve)}
      />
    );
    return (
      <Host>
        <div class="card" role="group" aria-labelledby="label" tabindex="-1" ref={(el) => (this.card = el)}>
          <div class="head">
            {this.icon && <span class="icon" aria-hidden="true">{this.icon}</span>}
            <div>
              <div id="label" class="label">{this.label}</div>
              {this.origin && <div class="origin">{this.origin}</div>}
            </div>
          </div>
          {this.parameters.length > 0 && (
            <dl>
              {this.parameters.map(({ label, value }) => <div><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
          )}
          <slot />
          {text && (
            <div class={`result ${this.status}`}>
              {icon
                ? <span class="icon" aria-hidden="true">{icon}</span>
                : <material-circular-progress size={20} thickness={3} aria-hidden="true" />}
              {text}
            </div>
          )}
          <div class={{ actions: true, filled: asks || fails || hasSlotted(this.el, 'actions') }}>
            <slot name="actions" />
            {asks && [
              button('text', this.declineLabel || gettext('Decline'), false),
              button('filled', this.approveLabel || gettext('Approve'), true),
            ]}
            {fails && button('text', gettext('Try again'), true)}
          </div>
        </div>
        <Live text={text} />
      </Host>
    );
  }
}
