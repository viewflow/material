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
import { percent, progressAria, progressHead, waveHeight } from '../../utils/progress';

// MD3 Circular progress indicator — determinate / indeterminate × flat / wavy.
// Spec: docs/wiki/specs/google-material/progress-indicators/specs.md; the timing
// is that of Compose, which the videos in the guidelines share.

const GAP = 4;
const WAVE = 1.6; // from the middle of the line to its top
const WAVE_LENGTH = 15;

/** A circle around 0, 0 whose radius dips `waves` times, by twice the `height`. */
const ring = (radius: number, waves: number, height = 0) =>
  'M' +
  Array.from({ length: waves * 12 }, (_, i) => {
    const angle = (i * Math.PI) / waves / 6;
    const r = radius - height * (1 - Math.cos(waves * angle));
    return `${(r * Math.cos(angle)).toFixed(2)} ${(r * Math.sin(angle)).toFixed(2)}`;
  }).join('L') +
  'Z';

@Component({
  tag: 'material-circular-progress',
  styleUrl: 'material-circular-progress.css',
  shadow: true,
})
export class MaterialCircularProgress {
  @Element() el!: HTMLElement;

  @Prop() value?: number;
  @Prop({ reflect: true }) wavy = false;
  @Prop() thickness = 4;
  /** Diameter in dp. By default 36 (flat) or 44 (wavy) and the thickness. */
  @Prop() size?: number;
  @Prop() label?: string;
  @Prop({ reflect: true }) paused = false;

  render() {
    const { thickness, wavy } = this;
    const value = percent(this.value);
    const size = this.size ?? (wavy ? 44 : 36) + thickness;
    const radius = Math.max(0, size - thickness) / 2;
    const way = 2 * Math.PI * radius;
    const waves = Math.max(5, Math.round(way / WAVE_LENGTH));
    const line = ring(radius, waves, wavy ? waveHeight(WAVE, value) : 0);
    return (
      <Host
        {...progressAria(this.el, this.label, value)}
        style={{
          'width': `${size}px`,
          'height': `${size}px`,
          '--thickness': `${thickness}px`,
          '--gap': `${((thickness + GAP) / way) * 100}px`,
          '--wave-length': `${100 / waves}px`,
          '--wave-turn': `${-360 / waves}deg`,
        }}
      >
        <svg
          viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`}
          class={{ indeterminate: value === undefined }}
          style={progressHead(value)}
        >
          <path class="track" d={ring(radius, waves)} pathLength="100" />
          <path class="active" d={line} pathLength="100" style={{ d: `path("${line}")` }} />
        </svg>
      </Host>
    );
  }
}
