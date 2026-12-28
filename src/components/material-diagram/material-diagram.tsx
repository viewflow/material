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

import { Component, h, Host, Prop, State } from '@stencil/core';
import { gettext } from '../../utils/i18n';

/**
 * A preview and a full-screen view of the same drawing. Supply an image,
 * SVG or canvas with intrinsic dimensions and a text alternative nearby.
 *
 * @slot - The drawing, including any rendering supplied by the host.
 * @slot actions - Optional dialog actions, for example a download button.
 */
@Component({
  tag: 'material-diagram',
  styleUrl: 'material-diagram.css',
  shadow: true,
})
export class MaterialDiagram {
  /** Accessible name of the preview and title of the full-screen dialog. */
  @Prop() label!: string;
  @State() private expanded = false;
  private dialog!: HTMLMaterialDialogElement;
  private trigger!: HTMLButtonElement;
  private viewport!: HTMLDivElement;
  private frame!: HTMLDivElement;
  private drawing!: HTMLDivElement;
  private observer?: ResizeObserver;
  private pointers = new Map<number, PointerEvent>();
  private scale = 1;
  private minimum = 1;

  componentDidRender() {
    if (!this.expanded || this.observer) return;
    this.observer = new ResizeObserver(this.fit);
    this.observer.observe(this.viewport);
    this.observer.observe(this.drawing);
    this.viewport.focus({ preventScroll: true });
  }

  connectedCallback() {
    // Native dialogs leave the top layer on removal, even if still marked open.
    if (this.expanded) this.dialog.close();
  }

  disconnectedCallback() {
    this.stop();
  }

  private stop() {
    this.pointers.clear();
    this.observer?.disconnect();
    this.observer = undefined;
  }

  private close = () => {
    this.stop();
    this.expanded = false;
    this.trigger.style.height = '';
    this.trigger.focus({ preventScroll: true });
  };

  private fit = () => {
    const { clientWidth, clientHeight } = this.viewport;
    const { offsetWidth, offsetHeight } = this.drawing;
    if (!clientWidth || !clientHeight || !offsetWidth || !offsetHeight) return;
    this.minimum = Math.min(clientWidth / offsetWidth, clientHeight / offsetHeight);
    this.zoom(this.minimum);
  };

  // The frame gives the scrollbars the scaled size. Keep the same part of
  // the drawing under the pointer (or at the centre for keyboard zoom).
  private zoom(scale: number, x = this.viewport.clientWidth / 2, y = this.viewport.clientHeight / 2) {
    const view = this.viewport;
    const left = (view.scrollLeft + x - this.frame.offsetLeft) / this.scale;
    const top = (view.scrollTop + y - this.frame.offsetTop) / this.scale;
    this.scale = Math.max(this.minimum, Math.min(scale, Math.max(4, this.minimum * 8)));
    this.frame.style.width = this.drawing.offsetWidth * this.scale + 'px';
    this.frame.style.height = this.drawing.offsetHeight * this.scale + 'px';
    this.drawing.style.transform = 'scale(' + this.scale + ')';
    view.scrollLeft = left * this.scale + this.frame.offsetLeft - x;
    view.scrollTop = top * this.scale + this.frame.offsetTop - y;
  }

  private key = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    switch (event.key) {
      case '+': case '=': this.zoom(this.scale * 1.4); break;
      case '-': this.zoom(this.scale / 1.4); break;
      case '0': this.fit(); break;
      default: return; // Arrow keys, Home, End and Page Up/Down scroll natively.
    }
    event.preventDefault();
  };

  private start = (event: PointerEvent) => {
    if (event.button !== 0) return;
    this.viewport.setPointerCapture(event.pointerId);
    this.pointers.set(event.pointerId, event);
  };

  private move = (event: PointerEvent) => {
    const previous = this.pointers.get(event.pointerId);
    if (!previous) return;
    this.pointers.set(event.pointerId, event);
    const other = [...this.pointers.values()].find(point => point.pointerId !== event.pointerId);
    if (other) {
      const distance = (point: PointerEvent) => Math.hypot(point.clientX - other.clientX, point.clientY - other.clientY);
      const rect = this.viewport.getBoundingClientRect();
      this.zoom(this.scale * distance(event) / Math.max(1, distance(previous)),
        (previous.clientX + other.clientX) / 2 - rect.left,
        (previous.clientY + other.clientY) / 2 - rect.top);
    }
    const count = other ? 2 : 1;
    this.viewport.scrollBy((previous.clientX - event.clientX) / count, (previous.clientY - event.clientY) / count);
  };

  private end = (event: PointerEvent) => { this.pointers.delete(event.pointerId); };

  render() {
    return (
      <Host>
        <button type="button" class="preview" aria-label={this.label} aria-haspopup="dialog"
          ref={el => this.trigger = el!} onClick={() => this.dialog.show()}>
          {!this.expanded && <slot />}
          <span aria-hidden="true">fullscreen</span>
        </button>
        <material-dialog variant="full-screen" headline={this.label} ref={el => this.dialog = el!}
          onMaterialDialogOpen={() => {
            this.trigger.style.height = this.trigger.offsetHeight + 'px';
            this.expanded = true;
          }} onMaterialDialogClose={this.close}>
          <slot name="actions" slot="actions" />
          <div class="viewer">
            <div ref={el => this.viewport = el!} class="viewport" dir="ltr"
              role="region" aria-label={this.label} tabIndex={0} onKeyDown={this.key}
              onPointerDown={this.start} onPointerMove={this.move} onLostPointerCapture={this.end}>
              <div ref={el => this.frame = el!} class="frame">
                <div ref={el => this.drawing = el!} class="drawing">{this.expanded && <slot />}</div>
              </div>
            </div>
            <material-toolbar variant="floating">
              <material-icon-button icon="zoom_out" variant="standard" aria-label={gettext('Zoom out')} onClick={() => this.zoom(this.scale / 1.4)} />
              <material-icon-button icon="fit_screen" variant="standard" aria-label={gettext('Fit to screen')} onClick={this.fit} />
              <material-icon-button icon="zoom_in" variant="standard" aria-label={gettext('Zoom in')} onClick={() => this.zoom(this.scale * 1.4)} />
            </material-toolbar>
          </div>
        </material-dialog>
      </Host>
    );
  }
}
