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
  AttachInternals,
  h,
} from '@stencil/core';
import { controlName } from '../../utils/form-events';
import { gettext } from '../../utils/i18n';
import { Live } from '../../utils/live';
import { passFocus } from '../../utils/focus';

// Drag-and-drop upload area — the multi-file sibling of material-file-field
// (which stays the compact Django ClearableFileInput wrapper).
//
//   <material-dropzone name="attachments" accept="image/*,.pdf"
//                      max-size="10485760" max-files="8"></material-dropzone>
//
// A real <input type="file" multiple> lives in light DOM under the field's
// `name`, and dropped files are written into it through DataTransfer — so a
// plain Django multipart form receives request.FILES.getlist(name) with ZERO
// JavaScript on the consumer side. Files accumulate across picks/drops;
// removing a row rebuilds the input's FileList.
//
// Sending is the page's job. With `upload` each file goes on its own, and the
// user can cancel or retry it. One listener serves the first try and the next:
//
//   zone.addEventListener('materialFileUpload', ({ detail }) => {
//     const { file, attempt, signal } = detail;
//     send(file, { signal, onProgress: (pct) => zone.setProgress(file, pct, '', attempt) })
//       .then(() => zone.setProgress(file, 'done', '', attempt))
//       .catch((err) => zone.setProgress(file, 'error', err.message, attempt));
//   });
//
// What a stopped attempt still reports is ignored.
//
// Validation: `accept` / `max-size` / `max-files` reject files. A line under
// the area says which and why, unless the page cancels `materialFileReject`
// (reason: type|size|count). The cancelable `materialFileAdd` fires per
// accepted file BEFORE it is added — preventDefault() rejects it with reason
// "custom" (your own rules: duplicate names, image dimensions, …), and then
// the message is yours too.

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

interface DropItem {
  id: number;
  file: File;
  previewUrl?: string;
  /** undefined = idle, 0..100 = uploading, the rest = over. */
  progress?: number | 'done' | 'error' | 'cancelled';
  message?: string;
  attempt: number;
  abort?: AbortController;
}

export type DropRejectReason = 'type' | 'size' | 'count' | 'custom';

@Component({
  tag: 'material-dropzone',
  styleUrl: 'material-dropzone.css',
  shadow: false,
  formAssociated: true,
})
export class MaterialDropzone {
  @Element() el!: HTMLElement;
  @AttachInternals() internals!: ElementInternals;

  @Prop() name!: string;
  /** Same syntax as the native attribute: "image/*,.pdf,application/zip". */
  @Prop() accept?: string;
  @Prop() multiple = true;
  /** Per-file size cap, bytes. */
  @Prop({ attribute: 'max-size' }) maxSize?: number;
  /** Total file count cap. */
  @Prop({ attribute: 'max-files' }) maxFiles?: number;
  /** The page sends each file by itself, on `materialFileUpload`. The rows get
   *  Cancel and Retry, and the form posts only what has not been uploaded. */
  @Prop() upload = false;
  @Prop({ mutable: true, reflect: true }) disabled = false;
  @Prop({ reflect: true }) required = false;
  @Prop() helpText?: string;
  @Prop() errorText?: string;
  @Prop({ mutable: true, reflect: true }) error = false;
  /** What the files are for; read before the text of the area. */
  @Prop({ attribute: 'aria-label' }) ariaLabel?: string;

  /** Localized copy (defaults resolve through gettext / Django jsi18n). */
  @Prop() dropLabel = '';
  @Prop() browseLabel = '';
  @Prop() removeLabel = '';

  @State() items: DropItem[] = [];
  @State() dragOver = false;
  /** Why files were turned away, a line for each reason. */
  @State() refusals: string[] = [];
  @State() status = '';

  @Event() fileChange!: EventEmitter<{ files: File[]; added: File[]; removed: File[] }>;
  @Event({ cancelable: true }) materialFileAdd!: EventEmitter<{ file: File }>;
  @Event({ cancelable: true }) materialFileReject!: EventEmitter<{ file: File; reason: DropRejectReason }>;

  /** With `upload`: send this file. `signal` aborts when the user cancels or
   *  removes it; pass `attempt` back to `setProgress()`. */
  @Event() materialFileUpload!: EventEmitter<{ file: File; attempt: number; signal: AbortSignal }>;

  private fileInput?: HTMLInputElement;
  private nextId = 1;
  private dragDepth = 0;

  // --- lifecycle -------------------------------------------------------------

  componentWillLoad() {
    passFocus(this.el);
  }

  disconnectedCallback() {
    for (const it of this.items) if (it.previewUrl) URL.revokeObjectURL(it.previewUrl);
  }

  componentDidRender() {
    this.updateValidity();
  }

  formDisabledCallback(d: boolean) {
    this.disabled = d;
  }

  formResetCallback() {
    this.refusals = [];
    this.replaceItems([]);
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

  private updateValidity() {
    if (!this.internals?.setValidity) return;
    const area = this.el.querySelector('.dz-area') as HTMLElement ?? undefined;
    if (this.upload && !this.disabled && this.items.some((i) => typeof i.progress === 'number')) {
      // The form would send the file a second time.
      this.internals.setValidity({ customError: true }, gettext('Wait until the files are uploaded'), area);
      return;
    }
    if (!this.required || this.items.length > 0 || this.disabled) {
      this.internals.setValidity({});
      return;
    }
    this.internals.setValidity(
      { valueMissing: true },
      this.errorText || gettext('Please add a file'),
      area,
    );
  }

  // --- public API -------------------------------------------------------------

  @Method()
  async getFiles(): Promise<File[]> {
    return this.items.map((i) => i.file);
  }

  @Method()
  async clear(): Promise<void> {
    const removed = this.items.map((i) => i.file);
    this.replaceItems([]);
    if (removed.length) this.fileChange.emit({ files: [], added: [], removed });
  }

  /** Drive the per-file progress UI: 0..100, 'done', or 'error' (+ message).
   *  With `attempt`, a report from an earlier attempt is ignored. */
  @Method()
  async setProgress(
    file: File,
    progress: number | 'done' | 'error',
    message?: string,
    attempt?: number,
  ): Promise<void> {
    const item = this.items.find((i) => i.file === file);
    if (!item || (attempt != null && attempt !== item.attempt)) return;
    if (this.upload && typeof item.progress !== 'number') return; // cancelled or over
    const row = this.rowOf(item);
    this.update(item, { progress, message });
    if (progress === 'done' && row?.querySelector('.dz-action')?.matches(':focus')) {
      // Cancel goes away with the focus on it.
      row.querySelector<HTMLElement>('.dz-remove')?.focus();
    }
    if (progress === 'done') this.status = `${file.name}: ${gettext('Uploaded')}`;
    if (progress === 'error') this.status = `${file.name}: ${message || gettext('Upload failed')}`;
  }

  // --- uploading -------------------------------------------------------------

  private rowOf(item: DropItem) {
    return this.el.querySelector(`.dz-row[data-id="${item.id}"]`);
  }

  private update(item: DropItem, change: Partial<DropItem>) {
    this.replaceItems(this.items.map((i) => (i.id === item.id ? { ...i, ...change } : i)));
  }

  private start(item: DropItem) {
    const attempt = item.attempt + 1;
    const abort = new AbortController();
    this.update(item, { attempt, abort, progress: 0, message: undefined });
    this.materialFileUpload.emit({ file: item.file, attempt, signal: abort.signal });
  }

  private cancel(item: DropItem) {
    this.update(item, { progress: 'cancelled', message: undefined });
    this.status = `${item.file.name}: ${gettext('Cancelled')}`;
    item.abort?.abort();
  }

  private retry(item: DropItem) {
    this.status = `${item.file.name}: ${gettext('Uploading')}`;
    this.start(item);
  }

  // --- adding / removing --------------------------------------------------------

  private acceptMatches(file: File): boolean {
    const spec = this.accept?.trim();
    if (!spec) return true;
    const parts = spec.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    const name = file.name.toLowerCase();
    const type = (file.type || '').toLowerCase();
    return parts.some((p) => {
      if (p.startsWith('.')) return name.endsWith(p);
      if (p.endsWith('/*')) return type.startsWith(p.slice(0, -1));
      return type === p;
    });
  }

  private addFiles(list: FileList | File[]) {
    if (this.disabled) return;
    const incoming = Array.from(list);
    const added: File[] = [];
    const maxFiles = this.multiple ? this.maxFiles ?? Infinity : 1;
    const refused: Partial<Record<DropRejectReason, string[]>> = {};

    for (const file of incoming) {
      let reason: DropRejectReason | undefined;
      if (this.items.length + added.length >= maxFiles) reason = 'count';
      else if (!this.acceptMatches(file)) reason = 'type';
      else if (this.maxSize != null && file.size > this.maxSize) reason = 'size';
      else if (this.materialFileAdd.emit({ file }).defaultPrevented) reason = 'custom';

      if (!reason) added.push(file);
      else if (!this.materialFileReject.emit({ file, reason }).defaultPrevented) {
        (refused[reason] ??= []).push(file.name);
      }
    }

    const why = {
      count: () => gettext('Too many files, the limit is %s').replace('%s', String(maxFiles)),
      type: () => gettext('Only %s files are accepted').replace('%s', this.accept!),
      size: () => gettext('The file is too large, the limit is %s').replace('%s', formatSize(this.maxSize!)),
    };
    this.refusals = (['count', 'type', 'size'] as const)
      .filter((reason) => refused[reason])
      .map((reason) => `${refused[reason]!.join(', ')}: ${why[reason]()}`);

    if (!added.length) return;
    this.status = added.map((file) => file.name).join(', ');
    const newItems = added.map((file) => ({
      id: this.nextId++,
      attempt: 0,
      file,
      previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined,
    }));
    this.replaceItems(
      this.multiple ? [...this.items, ...newItems] : newItems,
    );
    this.fileChange.emit({ files: this.items.map((i) => i.file), added, removed: [] });
    if (this.upload) newItems.forEach((item) => this.start(item));
  }

  private removeItem(item: DropItem) {
    if (this.disabled) return;
    this.replaceItems(this.items.filter((i) => i.id !== item.id));
    this.refusals = [];
    // The button that had the focus is gone.
    this.el.querySelector<HTMLElement>('.dz-area')?.focus();
    this.fileChange.emit({
      files: this.items.map((i) => i.file),
      added: [],
      removed: [item.file],
    });
  }

  /** Set state AND mirror the list into the native input so the surrounding
   *  form posts what the rows show, without the files already uploaded. */
  private replaceItems(items: DropItem[]) {
    const gone = this.items.filter((old) => !items.some((i) => i.id === old.id));
    this.items = items;
    for (const old of gone) {
      if (old.previewUrl) URL.revokeObjectURL(old.previewUrl);
      if (typeof old.progress === 'number') old.abort?.abort();
    }
    if (!this.fileInput) return;
    const dt = new DataTransfer();
    for (const i of items) if (!this.upload || i.progress !== 'done') dt.items.add(i.file);
    this.fileInput.files = dt.files;
  }

  // --- interaction ------------------------------------------------------------------

  private openPicker = () => {
    if (this.disabled) return;
    this.fileInput?.click();
  };

  private handleInputChange = (e: Event) => {
    const input = e.target as HTMLInputElement;
    const files = input.files ? Array.from(input.files) : [];
    // The picker REPLACES input.files with just-picked ones; addFiles rebuilds
    // the accumulated list (existing + accepted new) back into the input.
    this.addFiles(files);
    if (!this.items.length && this.fileInput) this.fileInput.value = '';
  };

  private handleDrop = (e: DragEvent) => {
    e.preventDefault();
    this.dragDepth = 0;
    this.dragOver = false;
    if (e.dataTransfer?.files?.length) this.addFiles(e.dataTransfer.files);
  };

  private handleDragEnter = (e: DragEvent) => {
    e.preventDefault();
    if (this.disabled) return;
    this.dragDepth++;
    this.dragOver = true;
  };

  private handleDragLeave = () => {
    this.dragDepth = Math.max(0, this.dragDepth - 1);
    if (this.dragDepth === 0) this.dragOver = false;
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this.openPicker();
    }
  };

  // --- render ---------------------------------------------------------------------------

  private static fileIcon(file: File): string {
    const t = file.type;
    if (t.startsWith('image/')) return 'image';
    if (t.startsWith('video/')) return 'movie';
    if (t.startsWith('audio/')) return 'music_note';
    if (t.includes('pdf')) return 'picture_as_pdf';
    if (t.includes('zip') || t.includes('compressed')) return 'folder_zip';
    if (t.includes('sheet') || t.includes('excel') || t.includes('csv')) return 'table';
    if (t.includes('word') || t.startsWith('text/')) return 'description';
    return 'draft';
  }

  private renderRow(item: DropItem) {
    const uploading = typeof item.progress === 'number';
    const action = this.upload && item.progress !== 'done' && item.progress !== undefined;
    return (
      <div class={{ 'dz-row': true, 'is-error': item.progress === 'error' }} key={String(item.id)} data-id={item.id}>
        {item.previewUrl ? (
          <img class="dz-thumb" src={item.previewUrl} alt="" />
        ) : (
          <span class="dz-file-icon" aria-hidden="true">
            {MaterialDropzone.fileIcon(item.file)}
          </span>
        )}
        <div class="dz-meta">
          <span class="dz-name">{item.file.name}</span>
          <span class="dz-sub">
            {item.progress === 'error'
              ? (item.message || gettext('Upload failed'))
              : uploading
                ? `${Math.round(item.progress as number)}%`
                : item.progress === 'cancelled' ? gettext('Cancelled') : formatSize(item.file.size)}
          </span>
          {uploading && (
            <material-linear-progress
              class="dz-progress"
              label={item.file.name}
              value={item.progress as number}
            />
          )}
        </div>
        {item.progress === 'done' && (
          <span class="dz-status done" aria-hidden="true">check_circle</span>
        )}
        {item.progress === 'error' && (
          <span class="dz-status error" aria-hidden="true">error</span>
        )}
        {action && (
          <material-icon-button
            key="action"
            class="dz-action"
            size="xs"
            variant="standard"
            icon={uploading ? 'stop_circle' : 'refresh'}
            aria-label={`${uploading ? gettext('Cancel upload') : gettext('Retry upload')} ${item.file.name}`}
            disabled={this.disabled}
            onClick={() => (uploading ? this.cancel(item) : this.retry(item))}
          />
        )}
        <material-icon-button
          key="remove"
          class="dz-remove"
          size="xs"
          variant="standard"
          icon={this.upload ? 'delete' : 'close'}
          aria-label={`${this.removeLabel || gettext('Remove file')} ${item.file.name}`}
          disabled={this.disabled}
          onClick={() => this.removeItem(item)}
        />
      </div>
    );
  }

  render() {
    const drop = this.dropLabel || gettext('Drag files here');
    const browse = this.browseLabel || gettext('browse');
    const errorText = this.error && this.errorText;
    const subText = errorText || this.helpText;
    const name = controlName(this);

    return (
      <Host class="block w-full">
        <div
          class={{
            'dz-area': true,
            'drag-over': this.dragOver,
            'disabled': this.disabled,
            'has-error': this.error,
          }}
          role="button"
          tabIndex={this.disabled ? -1 : 0}
          aria-disabled={this.disabled ? 'true' : null}
          aria-label={name && `${name}: ${drop} ${browse}`}
          aria-description={subText}
          onClick={this.openPicker}
          onKeyDown={this.handleKeyDown}
          onDragOver={(e: DragEvent) => e.preventDefault()}
          onDragEnter={this.handleDragEnter}
          onDragLeave={this.handleDragLeave}
          onDrop={this.handleDrop}
        >
          <span class="dz-icon" aria-hidden="true">upload_file</span>
          <span class="dz-text">
            {drop} <span class="dz-browse">{browse}</span>
          </span>
        </div>

        {!errorText && this.helpText && <div class="dz-help">{this.helpText}<slot name="help-link" /></div>}
        <div role="alert">
          {errorText && <div class="dz-help is-error">{errorText}<slot name="help-link" /></div>}
          {this.refusals.map((text) => <div class="dz-help is-error">{text}</div>)}
        </div>
        <Live text={this.status} />

        {this.items.length > 0 && (
          <div class="dz-list">{this.items.map((i) => this.renderRow(i))}</div>
        )}

        <input
          ref={(el) => (this.fileInput = el)}
          type="file"
          name={this.name}
          accept={this.accept}
          multiple={this.multiple}
          disabled={this.disabled}
          hidden
          onChange={this.handleInputChange}
        />
      </Host>
    );
  }
}
