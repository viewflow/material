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

import { trackAnchored } from '../../utils/anchor-position';
import { gettext } from '../../utils/i18n';

export interface DataTableFilterDetail {
  /** th's data-column / data-sort, else its index as a string. */
  column: string;
  /** What the form holds for the controls of this filter, by their names. */
  values: Record<string, string[]>;
}

/** Any control of a form, a native one or one of ours. */
type Control = HTMLElement & Record<string, unknown>;

// A date range has two values and two names.
const CONTROLS = '[name]:not([type="hidden"]), [start-name]';
const VALUES = ['value', 'checked', 'startValue', 'endValue'];

/** The filters of the columns. The page has them as parts of its form,
 *  `<div id="f-customer">…</div>`, and a header names its one with
 *  `data-filter="f-customer"`. They become popovers of that header. */
export class ColumnFilters {
  private panels = new Map<HTMLElement, AbortController>();
  private stopTracking?: () => void;

  constructor(
    private host: HTMLElement,
    private nameOf: (th: HTMLTableCellElement) => string,
    /** Returns false if the page takes care of the filter itself. */
    private emit: (detail: DataTableFilterDetail) => boolean,
  ) {}

  sync(headers: HTMLTableCellElement[]) {
    const found = new Set<HTMLElement>();
    for (const th of headers) {
      const panel = this.panelOf(th);
      let button = th.querySelector<HTMLButtonElement>(':scope > .col-filter');
      if (!panel) {
        button?.remove();
        continue;
      }
      found.add(panel);
      if (!this.panels.has(panel)) this.adopt(panel);
      if (!button) {
        const title = th.ariaLabel || th.textContent!.trim();
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'col-filter';
        button.setAttribute('popovertarget', panel.id);
        // The header is read out with every cell, its button isn't a part of that.
        if (title) th.ariaLabel = title;
        // The numbers stay under their header.
        if (th.classList.contains('numeric')) th.prepend(button);
        else th.append(button);
      }
      this.describe(th, panel, button);
    }
    for (const panel of this.panels.keys()) if (!found.has(panel)) this.release(panel);
  }

  disconnect() {
    for (const panel of this.panels.keys()) this.release(panel);
  }

  private panelOf(th: HTMLTableCellElement): HTMLElement | null {
    const id = th.dataset.filter;
    return id ? (this.host.getRootNode() as Document).getElementById(id) : null;
  }

  private headerOf(panel: HTMLElement): HTMLTableCellElement | undefined {
    return Array.from(this.host.querySelectorAll<HTMLTableCellElement>('thead th[data-filter]'))
      .find((th) => th.dataset.filter === panel.id);
  }

  /** The button that is on the screen: of the header, or in the details of a
   *  row while the column is hidden. */
  private buttonOf(panel: HTMLElement): HTMLElement | undefined {
    return Array.from(this.host.querySelectorAll<HTMLElement>('.col-filter'))
      .find((button) => button.getAttribute('popovertarget') === panel.id && button.offsetParent);
  }

  private release(panel: HTMLElement) {
    this.panels.get(panel)!.abort();
    this.panels.delete(panel);
    if (panel.matches(':popover-open')) panel.hidePopover();
    this.stopTracking?.();
  }

  private describe(th: HTMLTableCellElement, panel: HTMLElement, button: HTMLElement) {
    const summary = th.dataset.filterSummary ?? this.summary(panel);
    const label = [gettext('Filter'), th.ariaLabel].filter(Boolean).join(': ');
    panel.ariaLabel = label;
    button.ariaLabel = summary ? `${label}, ${summary}` : label;
    button.title = summary;
    button.classList.toggle('active', !!summary);
  }

  private refresh(panel: HTMLElement) {
    const th = this.headerOf(panel);
    const button = th?.querySelector<HTMLElement>(':scope > .col-filter');
    if (th && button) this.describe(th, panel, button);
  }

  // --- the values --------------------------------------------------------------

  private controls(panel: HTMLElement): Control[] {
    return Array.from(panel.querySelectorAll<Control>(CONTROLS));
  }

  private formOf(panel: HTMLElement): HTMLFormElement | null {
    const native = panel.querySelector<HTMLInputElement>('input, select, textarea');
    return panel.closest('form') ?? native?.form ?? null;
  }

  private values(panel: HTMLElement): Record<string, string[]> {
    const values: Record<string, string[]> = {};
    const form = this.formOf(panel);
    const data = form && new FormData(form);
    panel.querySelectorAll('[name]').forEach((el) => {
      const name = el.getAttribute('name')!;
      if (data) values[name] = data.getAll(name).map(String).filter(Boolean);
    });
    return values;
  }

  /** "Open, Paid": as the controls call the values. */
  private summary(panel: HTMLElement): string {
    const words: string[] = [];
    for (const list of Object.values(this.values(panel))) {
      for (const value of list) {
        const choice = Array.from(panel.querySelectorAll<Control>('[value]'))
          .find((el) => el.getAttribute('value') === value && ('checked' in el || /option/.test(el.localName)));
        const label = choice?.label ?? (choice as unknown as HTMLInputElement)?.labels?.[0]?.textContent ?? choice?.textContent;
        words.push(String(label || value).trim());
      }
    }
    return words.join(', ');
  }

  /** Returns the way back to the present values. */
  private snapshot(panel: HTMLElement): () => void {
    const saved = this.controls(panel).map((el) => {
      if (el instanceof globalThis.HTMLSelectElement) {
        const options = Array.from(el.options).map((option) => [option, option.selected] as const);
        return () => options.forEach(([option, selected]) => { option.selected = selected; });
      }
      const values = VALUES.filter((key) => key in el).map((key) => [key, el[key]] as const);
      return () => values.forEach(([key, value]) => {
        // A wrong text is not in the value: only a new value puts it away.
        if (el.localName.includes('-') && typeof value === 'string' && el[key] === value) el[key] = `${value} `;
        el[key] = value;
      });
    });
    return () => saved.forEach((restore) => restore());
  }

  private clear(panel: HTMLElement) {
    for (const el of this.controls(panel)) {
      if (el instanceof globalThis.HTMLSelectElement) {
        el.selectedIndex = el.multiple ? -1 : 0;
      } else if ('checked' in el && !/^(text|search|number|date|time|month|week|datetime-local|email|tel|url)$/.test(String(el.type))) {
        el.checked = false;
      } else {
        for (const key of VALUES) if (key !== 'checked' && key in el) el[key] = Array.isArray(el[key]) ? [] : '';
      }
    }
  }

  // --- the popover --------------------------------------------------------------

  private adopt(panel: HTMLElement) {
    const controller = new AbortController();
    const { signal } = controller;
    this.panels.set(panel, controller);
    panel.popover ||= 'auto';
    panel.classList.add('md-column-filter');
    panel.setAttribute('role', 'dialog');

    let restore: (() => void) | undefined;
    const submit = () => this.formOf(panel)?.requestSubmit();

    if (!panel.querySelector(':scope > .md-column-filter-actions')) {
      const actions = document.createElement('div');
      actions.className = 'md-column-filter-actions';
      const add = (label: string) => {
        const button = Object.assign(document.createElement('material-button'), { variant: 'text', type: 'button', label });
        actions.append(button);
        return button;
      };
      add(gettext('Clear'));
      add(gettext('Apply'));
      panel.append(actions);
    }
    const [clear, apply] = Array.from(panel.querySelectorAll('.md-column-filter-actions > *'));
    clear.addEventListener('click', () => { this.clear(panel); submit(); }, { signal });
    apply.addEventListener('click', submit, { signal });

    panel.addEventListener('beforetoggle', (e) => {
      if (e.target === panel && (e as ToggleEvent).newState === 'open') restore = this.snapshot(panel);
    }, { signal });

    panel.addEventListener('toggle', (e) => {
      if (e.target !== panel) return; // a menu in the panel
      this.stopTracking?.();
      this.stopTracking = undefined;
      if ((e as ToggleEvent).newState === 'open') {
        const button = this.buttonOf(panel);
        if (button) this.stopTracking = trackAnchored(panel, button);
        this.controls(panel)[0]?.focus();
        return;
      }
      restore?.(); // not applied
      restore = undefined;
      // The header may be a new one, the browser doesn't know it.
      const active = document.activeElement;
      if (!active || active === document.body || panel.contains(active)) this.buttonOf(panel)?.focus();
    }, { signal });

    // Enter in a form without a submit button does nothing by itself.
    panel.addEventListener('keydown', (e) => {
      const input = e.composedPath()[0] as HTMLInputElement;
      if (e.key !== 'Enter' || e.defaultPrevented || e.isComposing) return;
      if (input.localName !== 'input' || /checkbox|radio/.test(input.type)) return;
      // Or the same key would press the button that gets the focus back.
      e.preventDefault();
      if (restore) submit(); // a field of ours may have done it
    }, { signal });

    this.formOf(panel)?.addEventListener('submit', (e) => {
      if (!restore) return; // it is not about this column
      restore = undefined;
      const th = this.headerOf(panel);
      if (th && !this.emit({ column: this.nameOf(th), values: this.values(panel) })) e.preventDefault();
      this.refresh(panel);
      panel.hidePopover();
    }, { signal });

    // Our controls have their values only after they have loaded.
    const loaded = this.controls(panel).map((el) => (el as { componentOnReady?(): Promise<unknown> }).componentOnReady?.());
    Promise.all(loaded).then(() => requestAnimationFrame(() => { if (!signal.aborted) this.refresh(panel); }));
  }
}
