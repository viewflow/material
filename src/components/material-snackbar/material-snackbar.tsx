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

import {
  Component,
  Element,
  Event,
  EventEmitter,
  Host,
  Listen,
  Method,
  Prop,
  State,
  Watch,
  h,
} from '@stencil/core';
import { Live, withAction } from '../../utils/live';
import { Ripple } from '../../utils/ripple';
import { gettext } from '../../utils/i18n';

export type MaterialSnackbarCloseReason =
  | 'timeout'
  | 'action'
  | 'close'
  | 'replaced'
  | 'programmatic';

// MD3 snackbar. Single-line by default, two-line when content wraps.
// Auto-dismisses after `duration` ms unless duration === 0 (sticky) or an
// action button is present (per a11y guidelines, actionable snackbars
// remain until the user acts). Never while the pointer is over it or the focus
// is on one of its buttons. Escape dismisses it too.
//
// Most apps should not place this element directly — use
// <material-snackbar-host> which owns positioning and the queue.

@Component({
  tag: 'material-snackbar',
  styleUrl: 'material-snackbar.css',
  shadow: true,
})
export class MaterialSnackbar {
  @Element() el!: HTMLElement;

  /** Supporting text. Default slot also accepted; slot wins when both are set. */
  @Prop() message?: string;

  /** When set, renders a trailing text button. */
  @Prop() actionLabel?: string;

  /** When true, renders a trailing close icon button next to (or instead of)
   *  the action button. */
  @Prop() closable = false;

  /** Auto-dismiss timeout in ms. `0` disables auto-dismiss. Ignored when
   *  an action is present (action-bearing snackbars stay until acted on). */
  @Prop() duration = 5000;

  /** Reflects open state. Toggling drives the enter/exit animation. */
  @Prop({ mutable: true, reflect: true }) open = false;

  /** Set by `material-snackbar-host`, which has a live region of its own: this
   *  element then skips its one, to avoid a double announcement. */
  @Prop() hosted = false;

  @State() private hasSlotted = false;

  @Event() materialSnackbarOpen!: EventEmitter<void>;
  @Event({ cancelable: true }) materialSnackbarAction!: EventEmitter<void>;
  @Event() materialSnackbarClose!: EventEmitter<{ reason: MaterialSnackbarCloseReason }>;

  private timer?: number;
  private cameFrom?: HTMLElement;
  private closeReason: MaterialSnackbarCloseReason = 'programmatic';

  disconnectedCallback() {
    this.clearTimer();
    document.removeEventListener('keydown', this.onDocKeyDown, true);
  }

  @Watch('open')
  onOpenChange(open: boolean) {
    if (open) {
      this.materialSnackbarOpen.emit();
      this.scheduleAutoDismiss();
      document.addEventListener('keydown', this.onDocKeyDown, true);
    } else {
      this.clearTimer();
      if (this.el.shadowRoot?.activeElement) this.cameFrom?.focus();
      document.removeEventListener('keydown', this.onDocKeyDown, true);
      this.materialSnackbarClose.emit({ reason: this.closeReason });
      this.closeReason = 'programmatic';
    }
  }

  /** Where the focus goes back to: the buttons are about to disappear. */
  @Listen('focusin')
  onFocusIn(e: FocusEvent) {
    if (e.relatedTarget) this.cameFrom = e.relatedTarget as HTMLElement;
  }

  private onDocKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && this.open) this.close('close');
  };

  /** Restart the auto-dismiss countdown — e.g. after a same-id content update
   *  where the duration value is unchanged and the `duration` watcher wouldn't
   *  otherwise fire. */
  @Method()
  async resetAutoDismiss(): Promise<void> {
    if (this.open) this.scheduleAutoDismiss();
  }

  @Watch('duration')
  onDurationChange() {
    if (this.open) this.scheduleAutoDismiss();
  }

  /** Open the snackbar. */
  @Method()
  async show(): Promise<void> {
    this.open = true;
  }

  /** Close the snackbar with an optional reason. */
  @Method()
  async close(reason: MaterialSnackbarCloseReason = 'programmatic'): Promise<void> {
    if (!this.open) return;
    this.closeReason = reason;
    this.open = false;
  }

  private scheduleAutoDismiss() {
    this.clearTimer();
    // Action-bearing snackbars don't auto-dismiss (a11y guideline).
    if (this.actionLabel) return;
    if (!this.duration || this.duration <= 0) return;
    this.timer = window.setTimeout(() => {
      if (this.el.matches(':hover, :focus-within')) this.scheduleAutoDismiss();
      else this.close('timeout');
    }, this.duration);
  }

  private clearTimer() {
    if (this.timer !== undefined) {
      clearTimeout(this.timer);
      this.timer = undefined;
    }
  }

  private onSlotChange = (ev: Event) => {
    this.hasSlotted = (ev.target as HTMLSlotElement).assignedNodes().length > 0;
  };

  private handleAction = (ev: MouseEvent) => {
    ev.stopPropagation();
    const evt = this.materialSnackbarAction.emit();
    if (evt.defaultPrevented) return;
    this.close('action');
  };

  private handleClose = (ev: MouseEvent) => {
    ev.stopPropagation();
    this.close('close');
  };

  render() {
    // Standalone announcement: the host owns its own live region when hosted.
    const message = this.message || this.el.textContent?.trim();
    return (
      <Host>
        {!this.hosted && <Live text={this.open ? withAction(message, this.actionLabel) : ''} />}
        <div class="sb" part="container" role="presentation">
          <div class="sb__label">
            <slot onSlotchange={this.onSlotChange}>{!this.hasSlotted && this.message}</slot>
          </div>
          {(this.actionLabel || this.closable) && (
            <div class="sb__actions">
              {this.actionLabel && (
                <button
                  type="button"
                  class="sb__action"
                  part="action"
                  data-ripple
                  onClick={this.handleAction}
                >
                  <Ripple />
                  {this.actionLabel}
                </button>
              )}
              {this.closable && (
                <button
                  type="button"
                  class="sb__close"
                  part="close"
                  aria-label={gettext('Close')}
                  data-ripple
                  onClick={this.handleClose}
                >
                  <Ripple />
                  <span class="sb__close-icon" aria-hidden="true">close</span>
                </button>
              )}
            </div>
          )}
        </div>
      </Host>
    );
  }
}
