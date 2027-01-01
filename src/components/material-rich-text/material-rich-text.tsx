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
  AttachInternals,
  h,
} from '@stencil/core';
import { activateOnLabelClick, controlName } from '../../utils/form-events';
import { Field, FieldTone, Supporting, keepFocus, markTabbed } from '../../utils/field';
import { setHTML } from '../../utils/html';
import { gettext } from '../../utils/i18n';
import { Ripple } from '../../utils/ripple';
import { passFocus } from '../../utils/focus';

// Rich text editor for notes and descriptions, with a configurable MD3 toolbar.
//
// Form-associated: posts the HTML string under `name`. The HTML comes from
// the browser's editing engine — the SERVER MUST SANITIZE it before storing
// or re-rendering (Django: nh3/bleach), same as for any user HTML. The editor
// itself doesn't run what is in its `value`.
//
// Built on execCommand: deprecated on paper, but every engine keeps it for
// exactly this use case, it handles selection/undo integration for free,
// and swapping to a Selection-API engine later stays an internal change.

interface ToolbarAction {
  name: string;
  group: 'block' | 'mark' | 'list' | 'link' | 'clear' | 'history';
  icon: string;
  label: string;
  command?: string;
}

const ACTIONS: ToolbarAction[] = [
  { name: 'p', group: 'block', icon: 'format_paragraph', label: 'Paragraph' },
  { name: 'h1', group: 'block', icon: 'format_h1', label: 'Heading 1' },
  { name: 'h2', group: 'block', icon: 'format_h2', label: 'Heading 2' },
  { name: 'h3', group: 'block', icon: 'format_h3', label: 'Heading 3' },
  { name: 'blockquote', group: 'block', icon: 'format_quote', label: 'Block quote' },
  { name: 'bold', group: 'mark', icon: 'format_bold', label: 'Bold' },
  { name: 'italic', group: 'mark', icon: 'format_italic', label: 'Italic' },
  { name: 'underline', group: 'mark', icon: 'format_underlined', label: 'Underline' },
  { name: 'strike', group: 'mark', icon: 'strikethrough_s', label: 'Strikethrough', command: 'strikeThrough' },
  { name: 'ul', group: 'list', icon: 'format_list_bulleted', label: 'Bulleted list', command: 'insertUnorderedList' },
  { name: 'ol', group: 'list', icon: 'format_list_numbered', label: 'Numbered list', command: 'insertOrderedList' },
  { name: 'link', group: 'link', icon: 'link', label: 'Insert link' },
  { name: 'unlink', group: 'link', icon: 'link_off', label: 'Remove link' },
  { name: 'clear', group: 'clear', icon: 'format_clear', label: 'Clear formatting', command: 'removeFormat' },
  { name: 'undo', group: 'history', icon: 'undo', label: 'Undo' },
  { name: 'redo', group: 'history', icon: 'redo', label: 'Redo' },
];
const tools = new Map(ACTIONS.map((action) => [action.name, action] as const));
const DEFAULT_TOOLBAR = 'bold italic underline strike ul ol link unlink clear undo redo';

@Component({
  tag: 'material-rich-text',
  styleUrl: 'material-rich-text.css',
  shadow: true,
  formAssociated: true,
})
export class MaterialRichText {
  @Element() el!: HTMLElement;
  @AttachInternals() internals!: ElementInternals;

  @Prop({ reflect: true }) name?: string;
  @Prop() label?: string;
  @Prop({ attribute: 'aria-label' }) ariaLabel?: string;
  @Prop() placeholder?: string;

  /** HTML string. Server-rendered initial content goes here. */
  @Prop({ mutable: true }) value = '';

  /** Space-separated actions in display order. Add p, h1, h2, h3 or blockquote for blocks. An empty string hides the toolbar. */
  @Prop() toolbar: string = DEFAULT_TOOLBAR;

  @Prop({ mutable: true, reflect: true }) disabled = false;
  @Prop({ reflect: true }) required = false;
  @Prop({ reflect: true, attribute: 'readonly' }) readOnly = false;
  @Prop() helpText?: string;
  @Prop() errorText?: string;
  @Prop({ mutable: true, reflect: true }) error = false;

  @State() activeStates: Record<string, boolean> = {};
  @State() linkBarOpen = false;
  @State() tabStop = 0;
  @State() empty = true;

  @Event() valueChange!: EventEmitter<{ value: string }>;
  @Event() valueInput!: EventEmitter<{ value: string }>;

  private editor?: HTMLElement;
  private savedRange?: Range;
  private insertingLink = false;
  private focused = false;
  private defaultValue = '';

  private get actions() {
    return Array.from(new Set((this.toolbar ?? DEFAULT_TOOLBAR).split(/\s+/)))
      .map((name) => tools.get(name))
      .filter((action): action is ToolbarAction => !!action);
  }

  componentWillLoad() {
    passFocus(this.el);
    this.defaultValue = this.value;
    this.empty = this.isEmptyHtml(this.value);
  }

  componentDidLoad() {
    if (this.editor) {
      setHTML(this.editor, this.value ?? '');
      this.refreshEmpty();
    }
    this.syncFormValue();
    activateOnLabelClick(this.el, () => this.editor?.focus());
  }

  @Watch('value')
  onValueChange() {
    // External writes only — while the user types, editor DOM is the truth.
    if (this.editor && this.editor.innerHTML !== this.value) {
      setHTML(this.editor, this.value ?? '');
      this.refreshEmpty();
    }
    this.syncFormValue();
  }

  @Watch('disabled')
  @Watch('required')
  onFlagsChange() {
    this.syncFormValue();
  }

  formDisabledCallback(d: boolean) {
    this.disabled = d;
  }

  formResetCallback() {
    this.value = this.defaultValue;
  }

  formStateRestoreCallback(state: string | null) {
    if (state != null) this.value = state;
  }

  /** Treat markup with no text and no media as empty ("<p><br></p>" & co). */
  private isEmptyHtml(html: string): boolean {
    return !html || (!/<(img|hr|table)\b/i.test(html) && !html.replace(/<[^>]*>|&nbsp;|\s/g, ''));
  }

  private refreshEmpty() {
    this.empty = this.isEmptyHtml(this.editor?.innerHTML ?? '');
  }

  private syncFormValue() {
    if (this.disabled) {
      this.internals.setFormValue(null);
      this.internals.setValidity({});
      return;
    }
    const html = this.isEmptyHtml(this.value) ? '' : this.value;
    this.internals.setFormValue(html);
    if (this.required && !html) {
      this.internals.setValidity(
        { valueMissing: true },
        gettext('Please fill in this field'),
        this.editor ?? this.el,
      );
    } else {
      this.internals.setValidity({});
    }
  }

  /** Constraint validation, like a native input. */
  @Method()
  async checkValidity(): Promise<boolean> {
    return this.internals.checkValidity();
  }

  /** Constraint validation that also shows what is wrong. */
  @Method()
  async reportValidity(): Promise<boolean> {
    return this.internals.reportValidity();
  }

  // --- editing ------------------------------------------------------------

  private selection() {
    const root = this.el.shadowRoot as ShadowRoot & { getSelection?(): Selection | null };
    return root.getSelection?.() ?? document.getSelection();
  }

  private editorRange() {
    const selection = this.selection();
    const range = selection?.rangeCount ? selection.getRangeAt(0) : undefined;
    return range && this.editor?.contains(range.commonAncestorContainer) ? range : undefined;
  }

  private focusEditor() {
    const range = this.savedRange;
    this.editor?.focus();
    const selection = this.selection();
    if (selection && range && this.editor?.contains(range.commonAncestorContainer)) {
      selection.removeAllRanges();
      selection.addRange(range);
    }
    this.savedRange = undefined;
  }

  private exec(action: ToolbarAction) {
    if (this.disabled || this.readOnly) return;
    if (action.name === 'link') {
      this.linkBarOpen = !this.linkBarOpen;
      if (this.linkBarOpen) {
        this.savedRange = this.editorRange()?.cloneRange() ?? this.savedRange;
      } else {
        this.focusEditor();
      }
      return;
    }
    this.linkBarOpen = false;
    this.focusEditor();
    if (action.group === 'block') document.execCommand('formatBlock', false, action.name);
    else document.execCommand(action.command ?? action.name);
    this.pullFromEditor(false);
    this.refreshStates();
  }

  private pullFromEditor(change: boolean) {
    const html = this.editor?.innerHTML ?? '';
    this.value = html;
    this.refreshEmpty();
    this.syncFormValue();
    (change ? this.valueChange : this.valueInput).emit({ value: html });
  }

  private handleInput = () => {
    // createLink fires input before we can set the target and rel attributes.
    if (!this.insertingLink) this.pullFromEditor(false);
  };

  private handleFocus = (e: FocusEvent) => {
    markTabbed(e);
    this.savedRange = undefined;
    this.focused = true;
    this.refreshStates();
  };

  private handleBlur = (e: FocusEvent) => {
    const next = e.relatedTarget as Node | null;
    if (next && this.el.shadowRoot?.contains(next)) {
      // Tab to the toolbar or URL input without losing the selected text.
      this.savedRange = this.editorRange()?.cloneRange() ?? this.savedRange;
      return;
    }
    this.savedRange = undefined;
    this.focused = false;
    this.linkBarOpen = false;
    this.pullFromEditor(true);
  };

  @Listen('selectionchange', { target: 'document' })
  onSelectionChange() {
    if (this.el.shadowRoot?.activeElement === this.editor) this.refreshStates();
  }

  private refreshStates() {
    const states: Record<string, boolean> = {};
    const block = document.queryCommandValue('formatBlock').toLowerCase();
    for (const a of this.actions) {
      if (a.group === 'block') states[a.name] = block === a.name;
      if (a.group === 'mark' || a.group === 'list') states[a.name] = document.queryCommandState(a.command ?? a.name);
    }
    this.activeStates = states;
  }

  // --- links ----------------------------------------------------------------

  @Listen('focusout')
  onExit(e: FocusEvent) {
    // Focus can leave the component from the toolbar or its link form.
    this.linkBarOpen = false;
    if (this.focused) this.handleBlur(e);
  }

  private applyLink = (event: Event) => {
    event.preventDefault();
    if (this.disabled || this.readOnly) return;
    const data = new FormData(event.currentTarget as HTMLFormElement);
    const url = String(data.get('url')).trim();
    if (!/^(https?:\/\/|mailto:|tel:)/i.test(url)) return;

    this.focusEditor();
    this.linkBarOpen = false;
    this.insertingLink = true;
    try {
      this.insertLink(url, data.has('newTab'));
    } finally {
      this.insertingLink = false;
    }
    this.pullFromEditor(false);
  };

  private insertLink(url: string, newTab: boolean) {
    const configure = (link: HTMLAnchorElement) => {
      if (newTab) {
        link.target = '_blank';
        link.relList.add('noopener', 'noreferrer');
      } else {
        link.removeAttribute('target');
      }
    };
    const range = this.editorRange();
    if (range && !range.collapsed) {
      document.execCommand('createLink', false, url);
      // A selection across paragraphs can produce more than one anchor.
      const linked = this.editorRange();
      this.editor?.querySelectorAll('a').forEach((link) => {
        if (linked?.intersectsNode(link) && link.getAttribute('href') === url) configure(link);
      });
    } else {
      const link = document.createElement('a');
      link.href = url;
      link.textContent = url;
      configure(link);
      document.execCommand('insertHTML', false, link.outerHTML);
      // Chromium can copy the surrounding paragraph's font size onto the link.
      const inserted = this.editorRange()?.endContainer.parentElement?.closest('a');
      if (inserted?.href === link.href) inserted.removeAttribute('style');
    }
  }

  private handleToolbarKey = (event: KeyboardEvent) => {
    const toolbar = event.currentTarget as HTMLElement;
    const buttons = Array.from(toolbar.querySelectorAll('button'));
    const index = buttons.indexOf(event.target as HTMLButtonElement);
    const step = getComputedStyle(toolbar).direction === 'rtl' ? -1 : 1;
    let next: number;
    switch (event.key) {
      case 'Home': next = 0; break;
      case 'End': next = buttons.length - 1; break;
      case 'ArrowRight': next = index + step; break;
      case 'ArrowLeft': next = index - step; break;
      default: return;
    }
    event.preventDefault();
    this.tabStop = (next + buttons.length) % buttons.length;
    buttons[this.tabStop].focus();
  };

  private toolbarButton(a: ToolbarAction, active: boolean) {
    const isLink = a.name === 'link';
    const toggle = a.group === 'block' || a.group === 'mark' || a.group === 'list';
    const pressed = isLink ? this.linkBarOpen : !!this.activeStates[a.name];
    return (
      <button
        key={a.name}
        type="button"
        class={pressed ? 'tb-btn pressed' : 'tb-btn'}
        tabIndex={active ? 0 : -1}
        aria-pressed={toggle ? String(pressed) : undefined}
        aria-expanded={isLink ? String(this.linkBarOpen) : undefined}
        title={gettext(a.label)}
        disabled={this.disabled || this.readOnly}
        onMouseDown={keepFocus}
        onClick={() => this.exec(a)}
        data-ripple
      >
        <Ripple />
        <span class="tb-icon" aria-hidden="true">{a.icon}</span>
      </button>
    );
  }

  render() {
    const actions = this.actions;
    const subText = this.error ? this.errorText : this.helpText;
    const tone: FieldTone = this.disabled ? 'disabled' : this.error ? 'error' : 'idle';

    return (
      <Host>
        <Field variant="outlined" tone={tone} label={this.label} required={this.required} floated>
          {actions.length > 0 && (
            <div class="toolbar" role="toolbar" aria-label={gettext('Formatting')} onKeyDown={this.handleToolbarKey}>
              {actions.map((a, i) => [
                i > 0 && a.group !== actions[i - 1].group && (
                  <span class={a.group === 'history' ? 'tb-spacer' : 'tb-divider'} aria-hidden="true"></span>
                ),
                this.toolbarButton(a, i === Math.min(this.tabStop, actions.length - 1)),
              ])}
            </div>
          )}

          {this.linkBarOpen && !this.disabled && !this.readOnly && (
            <form class="link-bar" onSubmit={this.applyLink} onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                this.linkBarOpen = false;
                this.focusEditor();
              }
            }}>
              <input
                class="link-input"
                name="url"
                type="url"
                required
                pattern="(https?://|mailto:|tel:).+"
                placeholder="https://…"
                aria-label={gettext('Link URL')}
                ref={(input) => input?.focus()}
              />
              <material-checkbox name="newTab" label={gettext('Open in a new tab')} />
              <button type="submit" class="tb-btn" title={gettext('Apply link')}>
                <span class="tb-icon" aria-hidden="true">check</span>
              </button>
            </form>
          )}

          <div class="editor-wrap">
            <div
              id="input"
              class="editor"
              ref={(el) => (this.editor = el)}
              contentEditable={!this.disabled && !this.readOnly}
              role="textbox"
              aria-multiline="true"
              tabindex={this.readOnly ? 0 : undefined}
              aria-label={controlName(this)}
              aria-labelledby={this.label && !this.ariaLabel ? 'label' : undefined}
              aria-readonly={this.readOnly ? 'true' : undefined}
              aria-disabled={this.disabled ? 'true' : undefined}
              aria-required={this.required ? 'true' : undefined}
              aria-invalid={this.error ? 'true' : undefined}
              aria-describedby={subText ? 'description' : undefined}
              aria-placeholder={this.placeholder}
              onInput={this.handleInput}
              onFocus={this.handleFocus}
              onBlur={this.handleBlur}
            ></div>
            {this.empty && this.placeholder && (
              <span class="placeholder" aria-hidden="true">{this.placeholder}</span>
            )}
          </div>
        </Field>
        <Supporting tone={tone} text={subText} alert={this.error} />
      </Host>
    );
  }
}
