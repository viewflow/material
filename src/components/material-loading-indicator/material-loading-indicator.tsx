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

import { Component, Element, Host, Prop, h } from '@stencil/core';
import { loadingLabel } from '../../utils/progress';

// MD3 Expressive loading indicator: spins while it morphs through seven shapes.
//
// Two configurations:
//   default   — bare active indicator, fill = primary
//   contained — active indicator on a primary-container disk,
//               fill = on-primary-container (used when the indicator sits over
//               other content, or for pull-to-refresh)

export type MaterialLoadingIndicatorVariant = 'default' | 'contained';

const { cos, sin, PI } = Math;

// Soft burst, 9-sided cookie, pentagon, pill, sunny, 4-sided cookie and oval of
// Compose's MaterialShapes: the radius at the angle t, in percent of the size.
const SHAPES: ((t: number) => number)[] = [
  (t) => 29.3 - 3.6 * cos(10 * t),
  (t) => 32 + 0.7 * sin(t) - 1.5 * sin(9 * t),
  (t) =>
    31.2 + 2.2 * sin(t) - 2.1 * sin(5 * t) - 0.3 * cos(10 * t) + 0.4 * (cos(2 * t) + cos(4 * t) + cos(6 * t)),
  (t) => 32.1 - 3 * sin(2 * t) + 0.5 * cos(4 * t),
  (t) => 30.4 + 2.4 * cos(8 * t),
  (t) => 34.8 - 5.4 * cos(4 * t) - 0.6 * cos(8 * t),
  (t) => 31 - 6.9 * sin(2 * t) - 1.1 * cos(4 * t),
];

const outline = (radius: (t: number) => number) =>
  `polygon(${Array.from({ length: 120 }, (_, i) => (i * PI) / 60)
    .map((t) => [cos(t), sin(t)].map((d) => `${(50 + d * radius(t)).toFixed(2)}%`).join(' '))
    .join()})`;

/** `--shape-0` … `--shape-6` for the stylesheet. */
const STYLE = Object.assign({}, ...SHAPES.map((shape, i) => ({ [`--shape-${i}`]: outline(shape) })));

@Component({
  tag: 'material-loading-indicator',
  styleUrl: 'material-loading-indicator.css',
  shadow: true,
})
export class MaterialLoadingIndicator {
  @Element() el!: HTMLElement;

  @Prop({ reflect: true }) variant: MaterialLoadingIndicatorVariant = 'default';
  /** 24–240dp. */
  @Prop() size = 48;
  @Prop() label?: string;
  @Prop({ reflect: true }) paused = false;

  render() {
    return (
      <Host
        role="progressbar"
        aria-label={loadingLabel(this.el, this.label)}
        aria-busy={this.paused ? 'false' : 'true'}
        style={{ width: `${this.size}px`, height: `${this.size}px` }}
      >
        <div class="shape" style={STYLE} />
      </Host>
    );
  }
}
