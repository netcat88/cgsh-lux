import {html, css, nothing} from 'lit';
import {customElement} from 'lit/decorators.js';
import {styleMap} from 'lit/directives/style-map.js';
import {
  AIUXWidgetElement,
  decorators,
  withWidgetContext
} from '@servicenow/aiux/aiux-components-core';
import {i18n} from '@servicenow/aiux/aiux-services';
import '@servicenow/aiux/aiux-components-loader';
import '@servicenow/aiux/aiux-components-alert';
import '@servicenow/aiux/aiux-components-icon';
import '../../components/aiux-cgsh-score-ring.js';
import {healthScore, HEALTH_FORMULA} from '../../components/cgsh-format.js';

const {name, description, bestFor, chatCompatible, category, server, discoverable} =
  decorators;

/** One entry per artefact: analyses arrive newest first, so the first one per artefact is its latest analysis. */
function latestPerArtefact(analyses) {
  const seen = new Set();
  return analyses.filter(a => !seen.has(a.artefact) && seen.add(a.artefact));
}

@customElement('aiux-cgsh-health-overview')
@name('Code Graph Health Scan cockpit')
@description('Portfolio health of the analyses the user can see: health score, finding severity mix, most frequent performance rules, and the riskiest artefacts.')
@bestFor('A landing dashboard for code health across applications.')
@chatCompatible(false)
@category('custom')
@server('./server-script.js')
@discoverable(true)
export default class CgshHealthOverview extends withWidgetContext(AIUXWidgetElement) {
  static aiContext = {
    description: 'Code health cockpit: totals of high, medium, low findings, most frequent performance rules, riskiest analysed artefacts',
    bestFor: 'When the user asks about overall code health, the worst artefacts, or the most common performance problems'
  };

  static properties = {
    basePath: {type: String, attribute: 'base-path'},
    _data: {type: Object, state: true},
    _loading: {type: Boolean, state: true},
    _error: {type: String, state: true}
  };

  static styles = css`
    :host {
      display: block;
    }
  `;

  constructor() {
    super();
    this.basePath = '';
    this._data = null;
    this._loading = false;
    this._error = '';
  }

  connectedCallback() {
    super.connectedCallback();
    this._fetch();
  }

  async _fetch() {
    this._loading = true;
    try {
      const res = await this.server.get({action: 'overview'});
      if (res?.isError) {
        this._error = res.errorMessage;
      } else {
        this._data = res;
        this._error = '';
        const t = res.totals || {};
        this.setAiContext({
          findings: {high: t.high, medium: t.medium, low: t.low},
          runtimeConfirmed: t.confirmed,
          topRules: (res.rules || []).map(r => ({rule: r.name, findings: r.count}))
        });
      }
    } catch {
      this._error = i18n.getMessage('The overview could not be loaded.');
    } finally {
      this._loading = false;
    }
  }

  _tile(label, value, sub, icon) {
    return html`<div class="aiux-card border border-base-300 bg-base-100">
      <div class="aiux-card-body gap-1 p-5">
        <div class="flex items-center gap-2 text-sm text-text-secondary">
          ${icon ? html`<aiux-icon name=${icon} size="sm" aria-hidden="true"></aiux-icon>` : nothing}
          ${label}
        </div>
        <div class="text-3xl font-bold text-text-primary">${value}</div>
        ${sub ? html`<div class="text-xs text-text-tertiary">${sub}</div>` : nothing}
      </div>
    </div>`;
  }

  _renderSeverity(t) {
    const parts = [
      {key: 'high', label: i18n.getMessage('High'), value: t.high, bg: 'bg-error'},
      {key: 'medium', label: i18n.getMessage('Medium'), value: t.medium, bg: 'bg-warning'},
      {key: 'low', label: i18n.getMessage('Low'), value: t.low, bg: 'bg-info'}
    ];
    const total = parts.reduce((s, p) => s + p.value, 0);
    return html`<section class="aiux-card border border-base-300 bg-base-100">
      <div class="aiux-card-body gap-4">
        <h2 class="aiux-card-title text-base">${i18n.getMessage('Finding severity mix')}</h2>
        ${total
          ? html`<div class="flex h-4 w-full gap-0.5 overflow-hidden rounded" role="img"
                aria-label=${parts.map(p => `${p.label} ${p.value}`).join(', ')}>
                ${parts
                  .filter(p => p.value)
                  .map(
                    p => html`<div class="${p.bg} h-full first:rounded-l last:rounded-r"
                      style=${styleMap({width: `${(p.value / total) * 100}%`})}
                      title=${`${p.label}: ${p.value}`}></div>`
                  )}
              </div>
              <ul class="flex flex-wrap gap-5 text-sm">
                ${parts.map(
                  p => html`<li class="flex items-center gap-2">
                    <span class="${p.bg} h-3 w-3 rounded-sm" aria-hidden="true"></span>
                    <span class="text-text-secondary">${p.label}</span>
                    <span class="font-semibold text-text-primary">${p.value}</span>
                  </li>`
                )}
              </ul>`
          : html`<p class="text-sm text-text-tertiary">${i18n.getMessage('No findings in the latest runs.')}</p>`}
      </div>
    </section>`;
  }

  _renderRules(rules) {
    const max = Math.max(1, ...rules.map(r => r.count));
    return html`<section class="aiux-card border border-base-300 bg-base-100">
      <div class="aiux-card-body gap-3">
        <h2 class="aiux-card-title text-base">${i18n.getMessage('Most frequent performance problems')}</h2>
        ${rules.length
          ? html`<ul class="flex flex-col gap-2" aria-hidden="true">
                ${rules.map(
                  r => html`<li class="grid grid-cols-5 items-center gap-3 text-sm" title=${i18n.getMessage('{0}: {1} findings, {2} high', [r.name, r.count, r.high])}>
                    <span class="col-span-2 truncate text-text-secondary">${r.name}</span>
                    <span class="col-span-3 flex items-center gap-2">
                      <span class="h-2.5 rounded-r bg-primary" style=${styleMap({width: `${(r.count / max) * 85}%`})}></span>
                      <span class="font-semibold text-text-primary">${r.count}</span>
                    </span>
                  </li>`
                )}
              </ul>
              <table class="sr-only">
                <caption>${i18n.getMessage('Most frequent performance problems')}</caption>
                <thead><tr><th scope="col">${i18n.getMessage('Rule')}</th><th scope="col">${i18n.getMessage('Findings')}</th><th scope="col">${i18n.getMessage('High')}</th></tr></thead>
                <tbody>${rules.map(r => html`<tr><td>${r.name}</td><td>${r.count}</td><td>${r.high}</td></tr>`)}</tbody>
              </table>`
          : html`<p class="text-sm text-text-tertiary">${i18n.getMessage('No findings in the latest runs.')}</p>`}
      </div>
    </section>`;
  }

  _renderRiskiest(analyses) {
    const ranked = latestPerArtefact(analyses)
      .map(a => ({...a, health: healthScore(a.high, a.medium, a.low)}))
      .sort((a, b) => a.health.score - b.health.score)
      .slice(0, 6);
    if (!ranked.length) return nothing;
    return html`<section class="flex flex-col gap-3">
      <div class="flex flex-col gap-1">
        <h2 class="text-lg font-semibold text-text-primary">${i18n.getMessage('Riskiest analysed artefacts')}</h2>
        <p class="text-xs text-text-tertiary">${HEALTH_FORMULA()}</p>
      </div>
      <ul class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        ${ranked.map(
          a => html`<li>
            <a class="aiux-card h-full border border-base-300 bg-base-100 transition-shadow duration-150 hover:shadow-md motion-reduce:transition-none"
              href="${this.basePath}/requests/${a.sys_id}">
              <div class="aiux-card-body flex-row items-center gap-4 p-4">
                <aiux-cgsh-score-ring size="sm" .high=${a.high} .medium=${a.medium} .low=${a.low}></aiux-cgsh-score-ring>
                <div class="min-w-0 flex-1">
                  <div class="truncate font-semibold text-text-primary">${a.artefact}</div>
                  <div class="truncate text-xs text-text-tertiary">${a.application} · ${a.number}</div>
                  <div class="mt-1 flex gap-1">
                    ${a.high ? html`<span class="aiux-badge aiux-badge-sm aiux-badge-error aiux-badge-soft">${i18n.getMessage('{0} high', [a.high])}</span>` : nothing}
                    ${a.medium ? html`<span class="aiux-badge aiux-badge-sm aiux-badge-warning aiux-badge-soft">${i18n.getMessage('{0} medium', [a.medium])}</span>` : nothing}
                    ${a.low ? html`<span class="aiux-badge aiux-badge-sm aiux-badge-info aiux-badge-soft">${i18n.getMessage('{0} low', [a.low])}</span>` : nothing}
                  </div>
                </div>
              </div>
            </a>
          </li>`
        )}
      </ul>
    </section>`;
  }

  render() {
    if (this._loading && !this._data) {
      return html`<div class="h-48"><aiux-loader size="lg" label=${i18n.getMessage('Loading code health')}></aiux-loader></div>`;
    }
    if (this._error) {
      return html`<aiux-alert-message type="error" alert-title=${i18n.getMessage('Something went wrong')}
        message=${this._error} .autofocusControls=${false}>
        <button class="aiux-btn aiux-btn-sm mt-2" @click=${this._fetch}>${i18n.getMessage('Retry')}</button>
      </aiux-alert-message>`;
    }
    if (!this._data) return nothing;
    const {totals = {}, status = {}, rules = [], analyses = []} = this._data;
    const count = Object.values(status).reduce((s, v) => s + v, 0);
    const open = (status.draft || 0) + (status.running || 0) + (status.awaiting_user || 0);
    const artefacts = latestPerArtefact(analyses);
    const avg = artefacts.length
      ? Math.round(artefacts.reduce((s, a) => s + healthScore(a.high, a.medium, a.low).score, 0) / artefacts.length)
      : null;

    return html`<div class="flex flex-col gap-6">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div class="aiux-card border border-base-300 bg-base-100">
          <div class="aiux-card-body gap-2 p-5">
            <div class="text-sm text-text-secondary" title=${HEALTH_FORMULA()}>${i18n.getMessage('Average health score')}</div>
            ${avg === null
              ? html`<div class="text-3xl font-bold text-text-primary">-</div>`
              : html`<aiux-cgsh-score-ring .score=${avg}></aiux-cgsh-score-ring>`}
          </div>
        </div>
        ${this._tile(i18n.getMessage('Analyses'), count, i18n.getMessage('{0} open', [open]), 'list')}
        ${this._tile(i18n.getMessage('High findings'), totals.high ?? 0, i18n.getMessage('In the latest run of each analysis'), 'triangle-exclamation')}
        ${this._tile(i18n.getMessage('Confirmed at runtime'), totals.confirmed ?? 0, i18n.getMessage('Findings matched by log metrics'), 'check')}
      </div>
      <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
        ${this._renderSeverity(totals)}
        ${this._renderRules(rules)}
      </div>
      ${this._renderRiskiest(analyses)}
      ${this._data.capped
        ? html`<p class="text-xs text-text-tertiary">${i18n.getMessage('Based on the 200 most recently updated analyses.')}</p>`
        : nothing}
    </div>`;
  }
}
