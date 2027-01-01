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
  Method,
  Prop,
  State,
  Watch,
  AttachInternals,
  h,
} from '@stencil/core';
import { controlName, dispatchNativeEvents } from '../../utils/form-events';
import { gettext } from '../../utils/i18n';
import { passFocus } from '../../utils/focus';

// A compact, dependency-free JSON editor rendered as a Material-styled tree.
//
// Deliberately NOT a code editor: no syntax-highlighting engine, no tokenizer.
// Objects/arrays render as collapsible rows (same chevron/indent language as
// material-tree); every leaf is edited with a plain borderless <input>/<select>
// (the .cell-edit pattern from material-data-table), never a nested <material-*>
// widget — so both the bundle and the per-node hydration cost stay flat.
//
// Form-associated: `name` posts the serialized JSON string as ONE field; the
// output is always valid JSON because edits mutate a live model, not text.
//
// Nothing is lost by a wrong key or click: Ctrl+Z takes back an edit, a type
// gives the children back when it returns, and a rejected key or number says why.
//
// Container nodes (objects/arrays) keep stable identity via a WeakMap, so
// collapse state and focus survive re-renders and structural edits.

type Json = null | boolean | number | string | JsonObject | JsonArray;
interface JsonObject { [k: string]: Json }
type JsonArray = Json[];
type JsonType = 'string' | 'number' | 'boolean' | 'null' | 'object' | 'array';

const TYPES: JsonType[] = ['string', 'number', 'boolean', 'null', 'object', 'array'];

const HISTORY = 100;

const hasOwn = (obj: object, key: string) => Object.prototype.hasOwnProperty.call(obj, key);

/** An input with text that is not in the model yet. */
const isDirty = (input?: HTMLInputElement | null): boolean =>
  !!input && input.localName === 'input' && input.value !== input.dataset.was;

function typeOf(v: Json): JsonType {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  const t = typeof v;
  if (t === 'object') return 'object';
  return t as JsonType;
}

// Coerce a value to a new type, preserving what makes sense.
function convert(v: Json, to: JsonType): Json {
  switch (to) {
    case 'string': return v == null ? '' : typeof v === 'object' ? '' : String(v);
    case 'number': { const n = Number(v as any); return Number.isFinite(n) ? n : 0; }
    case 'boolean': return Boolean(v);
    case 'null': return null;
    case 'array': return Array.isArray(v) ? v : [];
    default: return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  }
}

@Component({
  tag: 'material-json-field',
  styleUrl: 'material-json-field.css',
  shadow: true,
  formAssociated: true,
})
export class MaterialJsonField {
  @Element() el!: HTMLElement;
  @AttachInternals() internals!: ElementInternals;

  /** Serialized JSON. Source of truth in/out; posts with the form under `name`. */
  @Prop({ mutable: true }) value = '{}';
  @Prop({ reflect: true }) name?: string;
  @Prop() label?: string;
  @Prop({ mutable: true, reflect: true }) disabled = false;
  @Prop({ reflect: true }) readonly = false;
  @Prop({ reflect: true }) required = false;
  @Prop({ reflect: true }) error = false;
  @Prop() errorText?: string;
  @Prop() helpText?: string;
  @Prop({ attribute: 'aria-label' }) ariaLabel?: string;

  @State() rev = 0;
  /** Why the last edit has not been taken. */
  @State() rejected = '';

  @Event() valueChange!: EventEmitter<{ value: string }>;

  private model: Json = {};
  private parseError = false;
  private writing = false;

  // Stable ids for container nodes → durable collapse state.
  private ids = new WeakMap<object, number>();
  private idSeq = 0;
  private collapsed = new Set<number>();
  /** The row, and the controls to look for in it. */
  private focusAfter: [place: string, ...controls: string[]] | null = null;

  private saved: Json = {};
  private past: Json[] = [];
  private future: Json[] = [];
  /** Children by place and type, while their container has another type. */
  private stash = new Map<string, Json>();
  private initial = '{}';
  private form: HTMLFormElement | null = null;

  private idOf(obj: object): number {
    let id = this.ids.get(obj);
    if (id === undefined) { id = ++this.idSeq; this.ids.set(obj, id); }
    return id;
  }

  componentWillLoad() {
    passFocus(this.el);
    this.initial = this.value;
    this.parse(this.value);
    this.syncForm();
  }

  @Watch('value')
  onValueAttr(next: string) {
    if (this.writing) return; // our own write — model already current
    this.parse(next);
    this.syncForm();
    this.rev++;
  }

  @Watch('required')
  @Watch('error')
  @Watch('errorText')
  syncValidity() {
    if (this.error) {
      this.internals.setValidity({ customError: true }, this.errorText || gettext('Invalid'));
    } else if (this.parseError) {
      this.internals.setValidity({ badInput: true }, gettext('Invalid JSON'));
    } else if (this.required && this.isEmpty()) {
      this.internals.setValidity({ valueMissing: true }, gettext('Please fill out this field.'));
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

  private isEmpty(): boolean {
    const m = this.model;
    if (m == null) return true;
    if (typeof m === 'string') return m === '';
    if (Array.isArray(m)) return m.length === 0;
    if (typeof m === 'object') return Object.keys(m).length === 0;
    return false;
  }

  private parse(text: string) {
    try {
      this.model = text?.trim() ? JSON.parse(text) : {};
      this.parseError = false;
    } catch {
      this.parseError = true;
      if (this.model == null) this.model = {};
    }
    this.saved = this.copy(this.model);
    this.past = [];
    this.future = [];
    this.stash.clear();
    this.rejected = '';
  }

  /** A deep copy; its containers stay open or closed as the ones of `v`. */
  private copy(v: Json): Json {
    if (v === null || typeof v !== 'object') return v;
    const copy: JsonObject | JsonArray = Array.isArray(v) ? [] : {};
    for (const k of Object.keys(v)) (copy as JsonObject)[k] = this.copy((v as JsonObject)[k]);
    this.ids.set(copy, this.idOf(v));
    return copy;
  }

  private syncForm() {
    this.internals.setFormValue(this.parseError ? this.value : JSON.stringify(this.model));
    this.syncValidity();
  }

  // Commit a model mutation: re-serialize, update prop, post, emit, re-render.
  private commit(keepStash = false) {
    this.past.push(this.saved);
    if (this.past.length > HISTORY) this.past.shift();
    this.future = [];
    if (!keepStash) this.stash.clear();
    this.publish();
  }

  private travel(from: Json[], to: Json[]) {
    if (!from.length) return;
    to.push(this.saved);
    this.model = from.pop()!;
    this.stash.clear();
    this.publish();
  }

  private publish() {
    this.saved = this.copy(this.model);
    this.rejected = '';
    const next = JSON.stringify(this.model);
    this.writing = true;
    this.value = next;
    this.writing = false;
    this.internals.setFormValue(next);
    this.syncValidity();
    this.valueChange.emit({ value: next });
    this.rev++;
  }

  formResetCallback() {
    const resetValue = this.el.getAttribute('value') || this.initial || '{}';
    this.value = resetValue;
    this.parse(resetValue);
    this.collapsed.clear();
    this.syncForm();
    this.rev++;
  }

  formDisabledCallback(disabled: boolean) { this.disabled = disabled; }

  /** Current value as a parsed object (convenience over parsing `value`). */
  @Method()
  async getJson(): Promise<Json> {
    this.flush();
    return this.model;
  }

  formAssociatedCallback(form: HTMLFormElement | null) {
    this.form?.removeEventListener('formdata', this.handleFormData);
    this.form = form;
    form?.addEventListener('formdata', this.handleFormData);
  }

  // A shortcut can save the form while a value is still being typed.
  private handleFormData = (e: FormDataEvent) => {
    if (this.flush() && this.name) e.formData.set(this.name, this.value);
  };

  /** Take the text of the focused input, as a blur does. */
  private flush(): boolean {
    const input = this.el.shadowRoot?.activeElement as HTMLInputElement | null;
    if (!isDirty(input)) return false;
    const before = this.value;
    dispatchNativeEvents(input!, { change: true });
    return this.value !== before;
  }

  private reject(input: HTMLInputElement, why: string) {
    input.value = input.dataset.was!;
    this.rejected = why;
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    const input = e.composedPath()[0] as HTMLInputElement;
    // The browser undoes what is still being typed.
    const dirty = isDirty(input);
    if (e.key === 'Escape' && dirty) {
      e.preventDefault();
      e.stopPropagation(); // not for the dialog around
      input.value = input.dataset.was!;
    } else if ((e.ctrlKey || e.metaKey) && !e.altKey && !dirty && this.editable()) {
      const key = e.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;
      e.preventDefault();
      if (key === 'z' && !e.shiftKey) this.travel(this.past, this.future);
      else this.travel(this.future, this.past);
    }
  };

  private editable() { return !this.disabled && !this.readonly; }

  // ---- structural operations -------------------------------------------------

  private setChild(container: Json, key: string | number, v: Json) {
    (container as any)[key] = v;
  }

  private addChild = (container: JsonObject | JsonArray) => {
    if (Array.isArray(container)) {
      container.push('');
      this.focusAfter = [`${this.idOf(container)}:${container.length - 1}`, 'input'];
    } else {
      let base = 'key', k = base, i = 1;
      while (hasOwn(container, k)) k = base + ++i;
      container[k] = '';
      this.focusAfter = [`${this.idOf(container)}:${k}`, 'input'];
    }
    if (container && typeof container === 'object') this.collapsed.delete(this.idOf(container));
    this.commit();
  };

  private removeAt = (container: JsonObject | JsonArray, key: string | number) => {
    const keys = Object.keys(container);
    const at = keys.indexOf(String(key));
    if (Array.isArray(container)) container.splice(key as number, 1);
    else delete container[key as string];
    // To the row that takes the place, the one above, or the empty container
    const rest = Object.keys(container);
    this.focusAfter = rest.length
      ? [`${this.idOf(container)}:${rest[Math.min(at, rest.length - 1)]}`, '.del']
      : [`#${this.idOf(container)}`, '.act'];
    this.commit();
  };

  private move = (container: JsonObject | JsonArray, key: string | number, dir: -1 | 1) => {
    if (Array.isArray(container)) {
      const i = key as number, j = i + dir;
      if (j < 0 || j >= container.length) return;
      [container[i], container[j]] = [container[j], container[i]];
      key = j;
    } else {
      const keys = Object.keys(container);
      const i = keys.indexOf(key as string), j = i + dir;
      if (j < 0 || j >= keys.length) return;
      [keys[i], keys[j]] = [keys[j], keys[i]];
      const rebuilt: JsonObject = {};
      for (const k of keys) rebuilt[k] = container[k];
      // mutate in place so the WeakMap id (collapse state) is preserved
      for (const k of Object.keys(container)) delete container[k];
      for (const k of keys) container[k] = rebuilt[k];
    }
    const controls = ['.up:enabled', '.down:enabled'];
    this.focusAfter = [`${this.idOf(container)}:${key}`, ...(dir < 0 ? controls : controls.reverse())];
    this.commit();
  };

  private renameKey = (obj: JsonObject, oldKey: string, input: HTMLInputElement) => {
    const newKey = input.value;
    if (newKey === oldKey) return;
    if (newKey === '') return this.reject(input, gettext('Please fill out this field.'));
    if (hasOwn(obj, newKey)) return this.reject(input, `${gettext('Key already exists')}: ${newKey}`);
    input.dataset.was = newKey;
    const keys = Object.keys(obj);
    const rebuilt: JsonObject = {};
    for (const k of keys) rebuilt[k === oldKey ? newKey : k] = obj[k];
    for (const k of keys) delete obj[k];
    for (const k of Object.keys(rebuilt)) obj[k] = rebuilt[k];
    this.commit();
  };

  private changeType = (container: Json | null, key: string | number | null, to: JsonType) => {
    const cur = container ? (container as any)[key as string] as Json : this.model;
    const place = container ? `${this.idOf(container as object)}:${key}` : 'r';
    if (cur && typeof cur === 'object') this.stash.set(`${place}:${typeOf(cur)}`, cur);
    const next = this.stash.get(`${place}:${to}`) ?? convert(cur, to);
    if (container) this.setChild(container, key as string, next); else this.model = next;
    this.commit(true);
  };

  private setLeaf = (container: Json | null, key: string | number, input: HTMLInputElement | HTMLSelectElement, t: JsonType) => {
    const raw = input.value;
    if (raw === input.dataset.was) return;
    let v: Json = raw;
    if (t === 'boolean') v = raw === 'true';
    if (t === 'number') {
      v = Number(raw);
      if (raw.trim() === '' || !Number.isFinite(v)) {
        return this.reject(input as HTMLInputElement, gettext('Invalid number'));
      }
    }
    input.dataset.was = String(v);
    if (container == null) this.model = v; else this.setChild(container, key, v);
    this.commit();
  };

  componentDidRender() {
    if (this.focusAfter) {
      const [place, ...controls] = this.focusAfter;
      this.focusAfter = null;
      const row = Array.from(this.el.shadowRoot!.querySelectorAll<HTMLElement>('.row'))
        .find(({ dataset }) => dataset.place === place || `#${dataset.id}` === place);
      const target = controls.map((control) => row?.querySelector<HTMLElement>(control)).find(Boolean);
      target?.focus();
      if (target instanceof HTMLInputElement) target.select();
    }
  }

  // ---- rendering -------------------------------------------------------------

  private toggle(id: number) {
    if (this.collapsed.has(id)) this.collapsed.delete(id); else this.collapsed.add(id);
    this.rev++;
  }

  // Renders the row for `val` plus its descendants (unless collapsed).
  private rows(
    val: Json,
    depth: number,
    container: Json | null,
    key: string | number | null,
    keys?: string[],
    index?: number,
  ): any[] {
    const t = typeOf(val);
    const isContainer = t === 'object' || t === 'array';
    const isRoot = container === null;
    const inObject = container != null && !Array.isArray(container);
    const id = isContainer ? this.idOf(val as object) : 0;
    const open = isContainer && !this.collapsed.has(id);
    const rowKey = `${isContainer ? id : `${container ? this.idOf(container as object) : 'r'}:${key}`}`;
    const place = container ? `${this.idOf(container as object)}:${key}` : 'r';
    const ed = this.editable();

    const canUp = keys ? (index as number) > 0 : false;
    const canDown = keys ? (index as number) < keys.length - 1 : false;

    const row = (
      <div class={{ row: true, container: isContainer }} key={rowKey}
           data-place={place} data-id={isContainer ? id : undefined}
           style={{ '--depth': String(depth) }}>
        {isContainer ? (
          <button type="button" class="chevron" aria-expanded={String(open)}
                  aria-label={open ? gettext('Collapse') : gettext('Expand')}
                  onClick={() => this.toggle(id)}>
            <span class={{ 'chevron-icon': true, open }} aria-hidden="true">chevron_right</span>
          </button>
        ) : (
          <span class="chevron-spacer" aria-hidden="true"></span>
        )}

        {/* key / index */}
        {isRoot ? (
          <span class="rootkey">{gettext('root')}</span>
        ) : inObject ? (
          ed ? (
            <input class="k" value={key as string} data-was={key as string}
                   aria-label={gettext('Key')}
                   onChange={(e) => this.renameKey(container as JsonObject, key as string,
                     e.target as HTMLInputElement)} />
          ) : (
            <span class="k static">{key}</span>
          )
        ) : (
          <span class="idx">{key}</span>
        )}
        <span class="colon" aria-hidden="true">:</span>

        {/* type selector */}
        {ed ? (
          <select class="type" aria-label={gettext('Type')}
                  onChange={(e) => {
                    const to = (e.target as HTMLSelectElement).value as JsonType;
                    this.changeType(container, key, to);
                  }}>
            {TYPES.map((tt) => <option value={tt} selected={tt === t}>{tt}</option>)}
          </select>
        ) : (
          <span class="type static">{t}</span>
        )}

        {/* value editor for primitives */}
        {t === 'string' && (ed
          ? <input class="v cell-edit" value={val as string} data-was={val as string} aria-label={gettext('Value')}
              onChange={(e) => this.setLeaf(container, key as any, e.target as HTMLInputElement, 'string')} />
          : <span class="v static str">"{val as string}"</span>)}
        {t === 'number' && (ed
          ? <input class="v cell-edit num" inputMode="decimal" value={String(val)} data-was={String(val)} aria-label={gettext('Value')}
              onChange={(e) => this.setLeaf(container, key as any, e.target as HTMLInputElement, 'number')} />
          : <span class="v static num">{String(val)}</span>)}
        {t === 'boolean' && (ed
          ? <select class="v bool" aria-label={gettext('Value')}
              onChange={(e) => this.setLeaf(container, key as any, e.target as HTMLSelectElement, 'boolean')}>
              <option value="true" selected={val === true}>true</option>
              <option value="false" selected={val === false}>false</option>
            </select>
          : <span class="v static bool">{String(val)}</span>)}
        {t === 'null' && <span class="v static null">null</span>}
        {isContainer && (
          <span class="summary" aria-hidden="true">
            {t === 'array' ? `[${(val as JsonArray).length}]` : `{${Object.keys(val as JsonObject).length}}`}
          </span>
        )}

        {/* actions */}
        {ed && (
          <span class="actions">
            {isContainer && (
              <button type="button" class="act" aria-label={gettext('Add item')}
                      onClick={() => this.addChild(val as JsonObject | JsonArray)}>add</button>
            )}
            {!isRoot && (
              <button type="button" class="act up" aria-label={gettext('Move up')} disabled={!canUp}
                      onClick={() => this.move(container as any, key as any, -1)}>arrow_upward</button>
            )}
            {!isRoot && (
              <button type="button" class="act down" aria-label={gettext('Move down')} disabled={!canDown}
                      onClick={() => this.move(container as any, key as any, 1)}>arrow_downward</button>
            )}
            {!isRoot && (
              <button type="button" class="act del" aria-label={gettext('Remove')}
                      onClick={() => this.removeAt(container as any, key as any)}>close</button>
            )}
          </span>
        )}
      </div>
    );

    const out = [row];
    if (isContainer && open) {
      if (t === 'array') {
        const arr = val as JsonArray;
        arr.forEach((child, i) =>
          out.push(...this.rows(child, depth + 1, arr, i, arr.map((_, k) => String(k)), i)));
      } else {
        const obj = val as JsonObject;
        const ks = Object.keys(obj);
        ks.forEach((k, i) => out.push(...this.rows(obj[k], depth + 1, obj, k, ks, i)));
      }
    }
    return out;
  }

  render() {
    const subText = this.error ? this.errorText : (this.parseError ? gettext('Invalid JSON') : this.helpText);
    return (
      <Host onKeyDown={this.handleKeyDown}>
        {this.label && <span class="field-label" id="label">{this.label}</span>}
        <div class={{ tree: true, error: this.error || this.parseError, disabled: this.disabled }}
             role="group"
             aria-labelledby={this.label ? 'label' : null}
             aria-label={!this.label ? (controlName(this) || gettext('JSON editor')) : null}
             aria-describedby={subText ? 'description' : null}>
          {this.parseError
            ? <div class="parse-error">{gettext('Invalid JSON')}</div>
            : this.rows(this.model, 0, null, null)}
        </div>
        <span class="supporting is-error" role="alert">{this.rejected}</span>
        {subText && (
          <span class={{ 'supporting': true, 'is-error': !!(this.error || this.parseError) }} id="description">
            {subText}<slot name="help-link" />
          </span>
        )}
      </Host>
    );
  }
}
