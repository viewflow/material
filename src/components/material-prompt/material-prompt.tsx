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

import { AttachInternals, Component, Element, Event, EventEmitter, Host, Prop, Watch, h } from '@stencil/core';
import { passFocus } from '../../utils/focus';
import { controlName } from '../../utils/form-events';
import { gettext } from '../../utils/i18n';

/**
 * The field of a `material-chat`. Enter sends, Shift+Enter starts a new line.
 *
 * @slot leading - A button before the text, to attach a file for example.
 * @slot attachments - What goes with the message, above the text.
 */
@Component({
  tag: 'material-prompt',
  styleUrl: 'material-prompt.css',
  shadow: true,
  formAssociated: true,
})
export class MaterialPrompt {
  @Element() el!: HTMLElement;
  @AttachInternals() internals!: ElementInternals;

  @Prop({ reflect: true }) name?: string;
  @Prop({ mutable: true }) value = '';
  @Prop() placeholder?: string;
  @Prop({ attribute: 'aria-label' }) ariaLabel?: string;
  /** An answer is on its way: the button stops it, and the next message can be
   *  typed but not sent. */
  @Prop({ reflect: true }) busy = false;
  @Prop({ mutable: true, reflect: true }) disabled = false;

  /** The form around is sent after it, and the field is cleared. To keep the
   *  text and the form where they are, call `preventDefault()`. */
  @Event({ cancelable: true }) materialPromptSubmit!: EventEmitter<{ value: string }>;
  @Event() materialPromptStop!: EventEmitter<void>;

  private textarea?: HTMLTextAreaElement;
  private defaultValue = '';
  private widthObserver?: ResizeObserver;

  componentWillLoad() {
    passFocus(this.el);
    this.defaultValue = this.value;
  }

  connectedCallback() {
    this.syncFormValue();
    if (this.textarea) this.observeWidth();
  }

  componentDidLoad() {
    this.observeWidth();
  }

  disconnectedCallback() {
    this.widthObserver?.disconnect();
  }

  /** The text wraps in another way, or a closed sheet around it opens: in
   *  there it has no height to measure. */
  private observeWidth() {
    let width = 0;
    this.widthObserver?.disconnect();
    this.widthObserver = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width === width) return;
      width = entry.contentRect.width;
      requestAnimationFrame(() => this.fit());
    });
    this.widthObserver.observe(this.textarea!);
  }

  private fit() {
    const { textarea } = this;
    if (!textarea) return;
    textarea.style.height = 'auto';
    if (textarea.offsetWidth) textarea.style.height = `${textarea.scrollHeight}px`;
  }

  componentDidRender() {
    const { textarea } = this;
    if (!textarea) return;
    if (textarea.value !== this.value) textarea.value = this.value;
    this.fit();
  }

  @Watch('value')
  @Watch('disabled')
  syncFormValue() {
    this.internals.setFormValue(this.disabled ? null : this.value);
  }

  formDisabledCallback(disabled: boolean) {
    this.disabled = disabled;
  }

  formResetCallback() {
    this.value = this.defaultValue;
  }

  formStateRestoreCallback(state: string | null) {
    this.value = state ?? '';
  }

  private submit = () => {
    if (this.busy || this.disabled || !this.value.trim()) return;
    const sent = this.materialPromptSubmit.emit({ value: this.value });
    if (sent.defaultPrevented) return;
    this.internals.form?.requestSubmit();
    this.value = '';
    this.textarea?.focus();
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    // Enter of an input method picks a word; Safari tells so only by the code.
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    this.submit();
  };

  // One button for both, so the focus stays on it.
  private handleButton = () => {
    if (this.busy) this.materialPromptStop.emit();
    else this.submit();
  };

  render() {
    return (
      <Host>
        <slot name="attachments" />
        <div class="row">
          <slot name="leading" />
          <textarea
            id="input"
            rows={1}
            placeholder={this.placeholder}
            disabled={this.disabled}
            aria-label={controlName(this) || this.placeholder || gettext('Message')}
            ref={(el) => (this.textarea = el)}
            onInput={(e) => (this.value = (e.target as HTMLTextAreaElement).value)}
            onKeyDown={this.handleKeyDown}
            {...{ textContent: this.value }}
          />
          <material-icon-button
            icon={this.busy ? 'stop' : 'arrow_upward'}
            aria-label={this.busy ? gettext('Stop') : gettext('Send')}
            disabled={this.disabled}
            softDisabled={!this.busy && !this.value.trim()}
            onClick={this.handleButton}
          />
        </div>
      </Host>
    );
  }
}
