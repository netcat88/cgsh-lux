import {html, css, svg} from 'lit';
import {customElement} from 'lit/decorators.js';
import {styleMap} from 'lit/directives/style-map.js';
import {AIUXElement} from '@servicenow/aiux/aiux-components-core';
import {i18n} from '@servicenow/aiux/aiux-services';
import {healthScore, scoreBand, HEALTH_FORMULA} from './cgsh-format.js';

// Health score ring: hero number in the centre, status-colour arc, band label beside it.
// Arc colours come from the theme tokens through inline style (utility stroke classes do not apply in this SVG).
const STROKE = {
  success: 'var(--color-success)',
  warning: 'var(--color-warning)',
  error: 'var(--color-error)'
};

@customElement('aiux-cgsh-score-ring')
export default class CgshScoreRing extends AIUXElement {
  static properties = {
    high: {type: Number},
    medium: {type: Number},
    low: {type: Number},
    score: {type: Number},
    size: {type: String}
  };

  static styles = css`
    :host {
      display: inline-block;
    }
  `;

  constructor() {
    super();
    this.high = 0;
    this.medium = 0;
    this.low = 0;
    this.score = null;
    this.size = 'md';
  }

  render() {
    const {score, band, label} =
      this.score == null ? healthScore(this.high, this.medium, this.low) : scoreBand(this.score);
    const r = 42;
    const c = 2 * Math.PI * r;
    const dims = this.size === 'sm' ? 'h-14 w-14' : 'h-24 w-24';
    const text = this.size === 'sm' ? 'text-base' : 'text-2xl';
    const track = styleMap({stroke: 'var(--color-base-300)'});
    const arc = styleMap({stroke: STROKE[band]});
    return html`
      <div class="flex items-center gap-3" title=${HEALTH_FORMULA()} role="img"
        aria-label=${i18n.getMessage('Health score {0} of 100: {1}', [score, label])}>
        <div class="relative ${dims}">
          <svg viewBox="0 0 100 100" class="h-full w-full -rotate-90" aria-hidden="true">
            ${svg`<circle cx="50" cy="50" r=${r} fill="none" stroke-width="9" style=${track}></circle>
              <circle cx="50" cy="50" r=${r} fill="none" stroke-width="9" stroke-linecap="round"
                style=${arc} stroke-dasharray=${`${(c * score) / 100} ${c}`}></circle>`}
          </svg>
          <span class="absolute inset-0 flex flex-col items-center justify-center leading-none" aria-hidden="true">
            <span class="font-bold text-text-primary ${text}">${score}</span>
            <span class="text-xs text-text-tertiary">/100</span>
          </span>
        </div>
        <span class="flex flex-col" aria-hidden="true">
          <span class="text-sm font-semibold text-text-primary">${label}</span>
          <span class="text-xs text-text-tertiary">${i18n.getMessage('Health score')}</span>
        </span>
      </div>
    `;
  }
}
