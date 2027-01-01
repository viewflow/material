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
  BarController, BarElement, CategoryScale, Chart, ChartConfiguration, ChartDataset, Legend,
  LineController, LineElement, LinearScale, PointElement, Tooltip,
} from 'chart.js';
import { gettext } from '../utils/i18n';

// <material-chart>: draws the <table> inside it with Chart.js. A file of its own
// (cdn/material-chart.min.js), so that no other page loads the renderer. Without
// that file, and on paper, the table is there.
//
//   <material-chart type="bar">
//     <table>
//       <caption>Orders by status</caption>
//       <thead><tr><th>Status</th><th data-key="orders">Orders</th></tr></thead>
//       <tbody>
//         <tr data-key="draft"><th>Draft</th><td data-value="1200"><a href="…">1,200</a></td></tr>
//       </tbody>
//     </table>
//   </material-chart>

Chart.register(
  BarController, BarElement, LineController, LineElement, PointElement,
  CategoryScale, LinearScale, Legend, Tooltip,
);

interface Cell {
  value: number | null;
  /** As the table shows it, in the language of the page. */
  text: string;
  el?: HTMLElement;
}

interface Row {
  key: string;
  label: string;
  cells: Cell[];
}

interface Data {
  series: { key: string; label: string }[];
  rows: Row[];
}

export interface ChartSelect {
  /** `data-key` of the row, or its label. */
  key: string;
  /** `data-key` of the column, or its label. */
  series: string;
  value: number | null;
}

// The first is the theme's. Its other roles are too close to each other to tell
// two series apart; these were checked for colour blindness next to it.
const COLORS = [
  ['var(--md-sys-color-primary)', 'var(--md-sys-color-primary)'],
  ['#c4560a', '#d9742b'],
  ['#0a8f78', '#199e70'],
  ['#8a1f5c', '#f2a0c4'],
];
// Colour is never the only difference.
const DASHES = [[], [8, 4], [2, 4], [10, 4, 2, 4]];
const POINTS = ['circle', 'rect', 'triangle', 'rectRot'] as const;

const CSS = `
:host { display: block; color: var(--md-sys-color-on-surface); }
:host([hidden]) { display: none !important; }
figure { margin: 0; }
figcaption { font-size: 1rem; line-height: 1.5rem; font-weight: 500; }
p { margin: 0; font-size: 0.875rem; line-height: 1.25rem; color: var(--md-sys-color-on-surface-variant); }
.plot { position: relative; height: var(--md-chart-height, 18rem); margin-block: 0.75rem; }
.message { display: grid; place-items: center; height: var(--md-chart-height, 18rem); text-align: center; }
.message.error { color: var(--md-sys-color-error); }
summary {
  width: fit-content;
  min-height: 1.5rem;
  border-radius: 0.25rem;
  color: var(--md-sys-color-primary);
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1.5rem;
  cursor: pointer;
}
summary:focus-visible { outline: 3px solid var(--md-sys-color-secondary); outline-offset: 2px; }
.table { overflow-x: auto; }
[hidden] { display: none !important; }
@media print {
  summary { display: none; }
  details::details-content { display: block; content-visibility: visible; block-size: auto; }
}
`;

const text = (el?: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

function readCell(td?: HTMLElement): Cell {
  const shown = text(td);
  const raw = td?.dataset.value ?? shown;
  if (!raw) return { value: null, text: shown, el: td };
  const value = Number(raw);
  if (isNaN(value)) console.warn(`material-chart: "${raw}" is no number, put it into data-value`, td);
  return { value: isNaN(value) ? null : value, text: shown || raw, el: td };
}

function readTable(table: HTMLTableElement | null): Data {
  const head = table?.tHead?.rows[0];
  const series = Array.from(head?.cells ?? []).slice(1)
    .map((th) => ({ key: th.dataset.key ?? text(th), label: text(th) }));
  const rows = Array.from(table?.tBodies ?? []).reduce<Row[]>((all, body) => all.concat(
    Array.from(body.rows).filter((tr) => tr.cells.length > 1).map((tr) => ({
      key: tr.dataset.key ?? text(tr.cells[0]),
      label: text(tr.cells[0]),
      cells: series.map((_, i) => readCell(tr.cells[i + 1])),
    })),
  ), []);
  return { series, rows };
}

/** An element with attributes and children, without the HTML parser. */
function make(tag: string, attributes: Record<string, string> = {}, ...children: Element[]): HTMLElement {
  const el = document.createElement(tag);
  for (const name of Object.keys(attributes)) el.setAttribute(name, attributes[name]);
  el.append(...children);
  return el;
}

class MaterialChart extends HTMLElement {
  static observedAttributes = ['type', 'summary', 'error', 'loading'];

  private root = this.attachShadow({ mode: 'open' });
  private chart?: Chart;
  private data: Data = { series: [], rows: [] };
  private watch?: MutationObserver;
  private theme?: MutationObserver;
  private media: MediaQueryList[] = [];
  private queued = false;

  constructor() {
    super();
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS);
    this.root.adoptedStyleSheets = [sheet];
    this.root.append(make('figure', {},
      make('figcaption', { id: 'caption' }),
      make('p', { id: 'summary' }),
      make('div', { class: 'plot' },
        make('canvas', { role: 'img', 'aria-labelledby': 'caption', 'aria-describedby': 'summary' })),
      make('div', { class: 'message', role: 'status' }),
      make('details', {}, make('summary'), make('div', { class: 'table' }, make('slot'))),
    ));
    this.canvas.addEventListener('click', this.handlePlotClick);
    this.canvas.addEventListener('mousemove', this.handleMove);
    this.addEventListener('click', this.handleTableClick);
  }

  connectedCallback() {
    this.watch = new MutationObserver(this.refresh);
    this.watch.observe(this, {
      childList: true, subtree: true, characterData: true, attributeFilter: ['data-value', 'data-key'],
    });
    // A theme is a class or a style of the page.
    this.theme = new MutationObserver(this.refresh);
    for (const el of [document.documentElement, document.body]) {
      this.theme.observe(el, { attributeFilter: ['class', 'style', 'dir', 'lang', 'data-theme'] });
    }
    this.media = ['(prefers-color-scheme: dark)', '(forced-colors: active)', '(prefers-reduced-motion: reduce)']
      .map((query) => matchMedia(query));
    this.media.forEach((m) => m.addEventListener('change', this.refresh));
    addEventListener('beforeprint', this.resize);
    addEventListener('afterprint', this.resize);
    this.refresh();
  }

  disconnectedCallback() {
    this.watch?.disconnect();
    this.theme?.disconnect();
    this.media.forEach((m) => m.removeEventListener('change', this.refresh));
    removeEventListener('beforeprint', this.resize);
    removeEventListener('afterprint', this.resize);
    this.destroy();
  }

  attributeChangedCallback() {
    this.refresh();
  }

  /** Draws again. Only needed after a change of theme that no class or style tells of. */
  refresh = () => {
    if (this.queued) return;
    this.queued = true;
    queueMicrotask(() => {
      this.queued = false;
      if (this.isConnected) this.draw();
    });
  };

  private resize = () => this.chart?.resize();

  private destroy() {
    this.chart?.destroy();
    this.chart = undefined;
  }

  private find<T extends HTMLElement>(selector: string): T {
    return this.root.querySelector<T>(selector)!;
  }

  private get canvas(): HTMLCanvasElement {
    return this.find('canvas');
  }

  /** What a CSS colour is here and now. High contrast leaves the system's only. */
  private color(value: string, system = 'CanvasText'): string {
    if (matchMedia('(forced-colors: active)').matches) value = system;
    const figure = this.find('figure');
    figure.style.color = value;
    const color = getComputedStyle(figure).color;
    figure.style.color = '';
    return color;
  }

  /** The same colour with a texture of its own for each series. */
  private fill(color: string, surface: string, index: number): string | CanvasPattern {
    if (!index) return color;
    const scale = Math.ceil(devicePixelRatio || 1);
    const tile = document.createElement('canvas');
    tile.width = tile.height = 8 * scale;
    const c = tile.getContext('2d')!;
    c.scale(scale, scale);
    c.fillStyle = color;
    c.fillRect(0, 0, 8, 8);
    c.strokeStyle = c.fillStyle = surface;
    c.lineWidth = 1.5;
    c.beginPath();
    if (index === 2) {
      c.arc(4, 4, 1.5, 0, 7);
      c.fill();
    } else {
      for (const x of [-8, 0, 8]) {
        c.moveTo(x - 1, index === 1 ? 9 : -1);
        c.lineTo(x + 9, index === 1 ? -1 : 9);
      }
      c.stroke();
    }
    const pattern = c.createPattern(tile, 'repeat')!;
    pattern.setTransform(new DOMMatrix().scale(1 / scale));
    return pattern;
  }

  private get locale(): string {
    return (this.closest('[lang]') as HTMLElement | null)?.lang || navigator.language;
  }

  /** "Orders: highest 42 (Approved), lowest 3 (Draft)" */
  private describe(): string {
    return this.data.series.map(({ label }, i) => {
      const known = this.data.rows.filter((row) => row.cells[i].value !== null)
        .sort((a, b) => b.cells[i].value! - a.cells[i].value!);
      if (!known.length) return `${label}: ${gettext('no data')}`;
      const name = (row: Row) => `${row.cells[i].text} (${row.label})`;
      const high = `${label}: ${gettext('highest')} ${name(known[0])}`;
      return known.length > 1 ? `${high}, ${gettext('lowest')} ${name(known[known.length - 1])}` : high;
    }).join('. ');
  }

  private draw() {
    const table = this.querySelector('table');
    this.data = readTable(table);
    const { rows, series } = this.data;
    const error = this.getAttribute('error');
    const loading = this.hasAttribute('loading');
    const empty = !rows.some((row) => row.cells.some((cell) => cell.value !== null));
    const plot = !error && !loading && !empty;

    this.find('figcaption').textContent = text(table?.caption) || table?.getAttribute('aria-label') || '';
    this.find('#summary').textContent = plot ? this.getAttribute('summary') ?? this.describe() : '';
    this.find('summary').textContent = gettext('Show the data');
    this.find('details').hidden = empty;
    this.find('.plot').hidden = !plot;
    const message = this.find('.message');
    message.hidden = plot;
    message.classList.toggle('error', !!error);
    message.textContent = plot ? '' : error || (loading ? gettext('Loading…') : gettext('No data'));
    this.find('figure').setAttribute('aria-busy', String(loading));

    if (!plot) return this.destroy();
    if (series.length > COLORS.length) console.warn(`material-chart: more than ${COLORS.length} series look alike`);

    const config = this.config();
    if (this.chart && (this.chart.config as ChartConfiguration).type === config.type) {
      this.chart.data = config.data;
      this.chart.options = config.options!;
      this.chart.update();
    } else {
      this.destroy();
      this.chart = new Chart(this.canvas, config);
    }
  }

  private config(): ChartConfiguration {
    const { rows, series } = this.data;
    const type = this.getAttribute('type') === 'line' ? 'line' : 'bar';
    const surface = this.color('var(--md-chart-surface, var(--md-sys-color-surface))', 'Canvas');
    const ink = this.color('var(--md-sys-color-on-surface)');
    const muted = this.color('var(--md-sys-color-on-surface-variant)');
    const grid = this.color('var(--md-sys-color-outline-variant)', 'GrayText');
    const tipInk = this.color('var(--md-sys-color-inverse-on-surface)', 'Canvas');
    const level = (color: string) => (color.match(/[\d.]+/g) ?? []).slice(0, 3).reduce((sum, n) => sum + +n, 0);
    const dark = level(surface) < level(ink);
    const { direction, fontFamily } = getComputedStyle(this);
    const rtl = direction === 'rtl';
    const number = new Intl.NumberFormat(this.locale, { maximumFractionDigits: 2 });
    const short = new Intl.NumberFormat(this.locale, { notation: 'compact' } as Intl.NumberFormatOptions);
    const font = { family: fontFamily, size: 12 };

    const datasets = series.map(({ label }, i): ChartDataset => {
      const n = i % COLORS.length;
      const color = this.color(`var(--md-chart-${i + 1}, ${COLORS[n][dark ? 1 : 0]})`);
      const data = rows.map((row) => row.cells[i].value);
      if (type === 'line') {
        return {
          type, label, data,
          borderColor: color, hoverBorderColor: color, backgroundColor: color,
          borderWidth: 2, borderDash: DASHES[n], borderJoinStyle: 'round',
          pointStyle: POINTS[n], pointRadius: 4, pointHoverRadius: 6, pointHitRadius: 12,
          pointBackgroundColor: color, pointHoverBackgroundColor: color,
          pointBorderColor: surface, pointHoverBorderColor: surface, pointBorderWidth: 1,
          spanGaps: false, // no value is not zero
        };
      }
      const fill = this.fill(color, surface, n);
      return {
        type, label, data,
        backgroundColor: fill, hoverBackgroundColor: fill,
        borderRadius: 4, maxBarThickness: 24, categoryPercentage: 0.7, barPercentage: 0.9, minBarLength: 2,
      };
    });

    return {
      type,
      data: { labels: rows.map((row) => row.label), datasets },
      options: {
        locale: this.locale,
        maintainAspectRatio: false,
        animation: matchMedia('(prefers-reduced-motion: reduce)').matches ? false : { duration: 300 },
        animations: { colors: false as const },
        interaction: type === 'line' ? { mode: 'index', intersect: false } : { mode: 'nearest', intersect: true },
        color: ink,
        font,
        scales: {
          x: {
            reverse: rtl,
            grid: { display: false },
            border: { color: grid },
            ticks: { color: muted, font },
          },
          y: {
            beginAtZero: true,
            position: rtl ? 'right' : 'left',
            grid: { color: grid },
            border: { display: false },
            ticks: {
              color: muted,
              font,
              maxTicksLimit: 6,
              precision: rows.every((row) => row.cells.every(({ value }) => Number.isInteger(value ?? 0))) ? 0 : undefined,
              callback: (value) => (Math.abs(+value) < 10000 ? number : short).format(+value),
            },
          },
        },
        plugins: {
          legend: {
            display: series.length > 1,
            align: 'start',
            rtl,
            // A click would hide a series, which the keyboard can't.
            onClick: () => undefined,
            labels: { color: ink, font, padding: 16, usePointStyle: type === 'line', boxWidth: type === 'line' ? 8 : 16, boxHeight: type === 'line' ? 8 : 12 },
          },
          tooltip: {
            rtl,
            backgroundColor: this.color('var(--md-sys-color-inverse-surface)'),
            titleColor: tipInk,
            bodyColor: tipInk,
            titleFont: font,
            bodyFont: font,
            cornerRadius: 4,
            padding: 8,
            displayColors: false,
            callbacks: {
              label: (item) => `${item.dataset.label}: ${this.data.rows[item.dataIndex].cells[item.datasetIndex].text}`,
            },
          },
        },
      },
    } as ChartConfiguration;
  }

  private cellAt(e: MouseEvent): [row: number, series: number] | undefined {
    const mode = this.getAttribute('type') === 'line' ? { radius: 24 } : { radius: 0 };
    const hit = this.chart?.getElementsAtEventForMode(e, 'nearest', { intersect: !mode.radius }, true)[0];
    if (!hit) return undefined;
    // A line answers near its points only.
    const { x, y } = hit.element;
    if (mode.radius && Math.hypot(x - e.offsetX, y - e.offsetY) > mode.radius) return undefined;
    return [hit.index, hit.datasetIndex];
  }

  /** The link or the button that stands for a value in the table. */
  private control(row: number, series: number): HTMLElement | null | undefined {
    const cell = this.data.rows[row].cells[series].el;
    return cell?.querySelector<HTMLElement>('a[href], button')
      ?? cell?.closest('tr')!.cells[0].querySelector<HTMLElement>('a[href], button');
  }

  private select(row: number, series: number): boolean {
    const { key, cells } = this.data.rows[row];
    const detail: ChartSelect = { key, series: this.data.series[series].key, value: cells[series].value };
    return this.dispatchEvent(new CustomEvent('materialChartSelect', { detail, bubbles: true, composed: true, cancelable: true }));
  }

  private handleMove = (e: MouseEvent) => {
    const at = this.cellAt(e);
    this.canvas.style.cursor = at && this.control(at[0], at[1]) ? 'pointer' : '';
  };

  private handlePlotClick = (e: MouseEvent) => {
    const at = this.cellAt(e);
    if (!at || !this.select(at[0], at[1])) return;
    // The link of the table, so both lead to the same place.
    const control = this.control(at[0], at[1]);
    if (!control) return;
    this.fromPlot = true;
    const init = { bubbles: true, cancelable: true, composed: true, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey };
    control.dispatchEvent(new MouseEvent('click', init));
    this.fromPlot = false;
  };

  private fromPlot = false;

  private handleTableClick = (e: Event) => {
    if (this.fromPlot) return;
    const control = (e.target as Element).closest?.('a[href], button');
    const td = control?.closest('td');
    const row = this.data.rows.findIndex((r) => r.cells.some((c) => c.el === td));
    if (!td || row < 0) return;
    if (!this.select(row, this.data.rows[row].cells.findIndex((c) => c.el === td))) e.preventDefault();
  };
}

if (!customElements.get('material-chart')) customElements.define('material-chart', MaterialChart);
