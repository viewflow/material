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

// MD3 Linear progress indicator — determinate / indeterminate × flat / wavy.
// Spec: docs/wiki/specs/google-material/progress-indicators/specs.md; the timing
// is that of Compose, which the videos in the guidelines share.

export type StopIndicatorMode = 'auto' | 'always' | 'never';

const SPAN = 6000; // px the paths go on for: more than any screen is wide
const WAVE = 3; // from the middle of the line to its top
const LINE = `M0 0h${SPAN}`;

const wave = (length: number, height: number) =>
  `M0 0q${length / 4} ${2 * height} ${length / 2} 0` + `t${length / 2} 0`.repeat((2 * SPAN) / length - 1);

@Component({
  tag: 'material-linear-progress',
  styleUrl: 'material-linear-progress.css',
  shadow: true,
})
export class MaterialLinearProgress {
  @Element() el!: HTMLElement;

  @Prop() value?: number;
  @Prop({ reflect: true }) wavy = false;
  @Prop() thickness = 4;
  @Prop({ attribute: 'stop-indicator' }) stopIndicator: StopIndicatorMode = 'auto';
  @Prop() label?: string;
  @Prop({ reflect: true }) paused = false;

  render() {
    const { thickness, wavy, stopIndicator } = this;
    const value = percent(this.value);
    const indeterminate = value === undefined;
    const length = indeterminate ? 20 : 40;
    const line = wavy ? wave(length, waveHeight(WAVE, value)) : LINE;
    const active = (name: string) => (
      <path class={name} d={line} pathLength={SPAN} style={{ d: `path("${line}")` }} />
    );
    return (
      <Host
        {...progressAria(this.el, this.label, value)}
        style={{
          '--thickness': `${thickness}px`,
          '--height': `${thickness + (wavy ? 2 * WAVE : 0)}px`,
          '--wave-length': `${length}px`,
        }}
      >
        <svg class={{ indeterminate }} style={progressHead(value)}>
          {indeterminate && <path class="track before" d={LINE} />}
          {indeterminate && <path class="track between" d={LINE} />}
          <path class="track" d={LINE} />
          {indeterminate && active('active second')}
          {active('active')}
          {(stopIndicator === 'always' || (stopIndicator === 'auto' && !indeterminate)) && (
            <path class="stop" d={LINE} />
          )}
        </svg>
      </Host>
    );
  }
}
