import {html, css, nothing} from 'lit';
import {customElement} from 'lit/decorators.js';
import {
  AIUXWidgetElement,
  decorators,
  withWidgetContext
} from '@servicenow/aiux/aiux-components-core';
import {i18n} from '@servicenow/aiux/aiux-services';
import {navigate} from '@servicenow/aiux/aiux-client';
import '@servicenow/aiux/aiux-components-loader';
import '@servicenow/aiux/aiux-components-alert';
import '@servicenow/aiux/aiux-components-icon';
import {api, isConnected} from '../../components/cgsh-api.js';
import {artefactType} from '../../components/cgsh-format.js';

const {name, description, bestFor, chatCompatible, category, discoverable} = decorators;

const TYPES = ['business_rule', 'script_include', 'ui_action', 'script_action', 'client_script'];
const STEPS = ['app', 'artefact', 'entry', 'baseline', 'review'];
const MODE_LABEL = {
  narrated: () => i18n.getMessage('Narrated: runs to the end, pauses only at references outside the application'),
  step_through: () => i18n.getMessage('Step-through: pauses before every jump to another artefact')
};

@customElement('aiux-cgsh-new-analysis')
@name('New code health analysis')
@description('Guided wizard that sets up and starts one bounded Code Graph Health Scan analysis, enforcing the app rulebook one step at a time.')
@bestFor('Starting a new performance analysis of a business rule, script include, UI action, script action, or client script.')
@chatCompatible(false)
@category('custom')
@discoverable(true)
export default class CgshNewAnalysis extends withWidgetContext(AIUXWidgetElement) {
  static aiContext = {
    description: 'Wizard for a new Code Graph Health Scan analysis: application, artefact, entry points, baseline, review, start',
    bestFor: 'When the user wants to analyse a script for performance problems'
  };

  static properties = {
    basePath: {type: String, attribute: 'base-path'},
    _connected: {type: Boolean, state: true},
    _step: {type: String, state: true},
    _busy: {type: Boolean, state: true},
    _msg: {type: Object, state: true},
    _apps: {type: Array, state: true},
    _app: {type: Object, state: true},
    _type: {type: String, state: true},
    _artefacts: {type: Array, state: true},
    _artefact: {type: Object, state: true},
    _requestId: {type: String, state: true},
    _entry: {type: Object, state: true},
    _prior: {type: Object, state: true},
    _review: {type: Object, state: true},
    _mode: {type: String, state: true}
  };

  static styles = css`
    :host {
      display: block;
    }
  `;

  constructor() {
    super();
    this.basePath = '';
    this._connected = null;
    this._step = 'app';
    this._busy = false;
    this._msg = null;
    this._apps = [];
    this._app = null;
    this._type = 'script_include';
    this._artefacts = [];
    this._artefact = null;
    this._requestId = '';
    this._entry = null;
    this._prior = null;
    this._review = null;
    this._mode = '';
    this._search = '';
    this._timer = null;
  }

  async connectedCallback() {
    super.connectedCallback();
    this._connected = await isConnected();
    if (this._connected) this._loadApps();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    clearTimeout(this._timer);
  }

  /** Runs one API call, keeps its envelope message for display, returns the envelope. */
  async _call(fn) {
    this._busy = true;
    try {
      const env = await fn();
      this._msg = env?.message ? {ok: env.ok, text: env.message} : null;
      return env;
    } finally {
      this._busy = false;
    }
  }

  _debounced(fn) {
    clearTimeout(this._timer);
    this._timer = setTimeout(fn, 300);
  }

  async _loadApps() {
    const env = await this._call(() => api.listApplications(this._search));
    this._apps = env?.data?.apps || [];
  }

  async _loadArtefacts() {
    const env = await this._call(() => api.listArtefacts(this._app.sys_id, this._type, this._search));
    this._artefacts = env?.data?.items || [];
  }

  _pickApp(app) {
    this._app = app;
    this._search = '';
    this._step = 'artefact';
    this._loadArtefacts();
    this.setAiContext({step: 'artefact', application: app.name});
  }

  async _createRequest() {
    const desc = this.renderRoot.querySelector('#cgsh-desc')?.value || '';
    const env = await this._call(() =>
      api.startRequest(this._app.sys_id, this._type, this._artefact.sys_id, desc)
    );
    if (env?.ok) {
      this._requestId = env.data.request_sys_id;
      this._step = 'entry';
      await this._loadEntry();
    }
  }

  async _loadEntry() {
    const env = await this._call(() => api.listEntryPoints(this._requestId));
    if (env?.ok) this._entry = env.data;
  }

  async _addEntry(field, fn = '') {
    const env = await this._call(() => api.setEntryPoint(this._requestId, field, fn));
    if (env?.ok) await this._loadEntry();
  }

  async _removeEntry(id) {
    const env = await this._call(() => api.removeEntryPoint(this._requestId, id));
    if (env?.ok) await this._loadEntry();
  }

  async _toBaseline() {
    this._step = 'baseline';
    const env = await this._call(() => api.getPriorAnalyses(this._requestId));
    this._prior = env?.data || {found: false};
  }

  async _chooseBaseline(runId) {
    const env = await this._call(() => api.setBaseline(this._requestId, runId));
    if (env?.ok) await this._toReview();
  }

  async _toReview() {
    this._step = 'review';
    const env = await this._call(() => api.getReviewSummary(this._requestId));
    this._review = env?.data || null;
    const modes = this._review?.settings?.allowed_modes || [];
    this._mode = modes.includes(this._mode) ? this._mode : modes[0] || '';
  }

  async _applyLimits() {
    const depth = this.renderRoot.querySelector('#cgsh-depth')?.value;
    const nodes = this.renderRoot.querySelector('#cgsh-nodes')?.value;
    const env = await this._call(() => api.setRequestLimits(this._requestId, depth, nodes));
    if (env?.ok) await this._toReview();
  }

  async _start() {
    const env = await this._call(() => api.startAnalysis(this._requestId, this._mode));
    if (env?.ok) navigate(`/requests/${this._requestId}`);
  }

  // ---- Rendering ----

  _renderSteps() {
    const labels = {
      app: i18n.getMessage('Application'),
      artefact: i18n.getMessage('Artefact'),
      entry: i18n.getMessage('Entry points'),
      baseline: i18n.getMessage('Baseline'),
      review: i18n.getMessage('Review and start')
    };
    const current = STEPS.indexOf(this._step);
    return html`<ol class="aiux-steps w-full">
      ${STEPS.map(
        (s, i) => html`<li class="aiux-step ${i <= current ? 'aiux-step-primary' : ''}"
          aria-current=${i === current ? 'step' : 'false'}>${labels[s]}</li>`
      )}
    </ol>`;
  }

  _renderMessage() {
    if (!this._msg) return nothing;
    return html`<aiux-alert-message
      type=${this._msg.ok ? 'info' : 'warning'}
      message=${this._msg.text}
      .autofocusControls=${false}
    ></aiux-alert-message>`;
  }

  _search_input(placeholder, onSearch) {
    return html`<label class="aiux-input aiux-input-md flex w-full items-center gap-2">
      <aiux-icon name="magnifying-glass" size="sm" aria-hidden="true"></aiux-icon>
      <input type="search" class="grow" placeholder=${placeholder} aria-label=${placeholder}
        @input=${e => {
          this._search = e.target.value;
          this._debounced(onSearch);
        }} />
    </label>`;
  }

  _choiceCard(selected, onClick, title, sub, meta) {
    return html`<button type="button"
      class="aiux-card w-full border text-left transition-colors duration-150 motion-reduce:transition-none ${selected ? 'border-primary bg-primary/10' : 'border-base-300 bg-base-100 hover:border-primary'}"
      aria-pressed=${selected ? 'true' : 'false'} @click=${onClick}>
      <span class="aiux-card-body gap-1 p-4">
        <span class="font-semibold text-text-primary">${title}</span>
        ${sub ? html`<span class="text-xs text-text-tertiary">${sub}</span>` : nothing}
        ${meta ? html`<span class="text-xs text-text-secondary">${meta}</span>` : nothing}
      </span>
    </button>`;
  }

  _renderApp() {
    return html`<div class="flex flex-col gap-4">
      <h2 class="text-lg font-semibold">${i18n.getMessage('Which application do you want to analyse?')}</h2>
      ${this._search_input(i18n.getMessage('Search applications'), () => this._loadApps())}
      <ul class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        ${this._apps.map(
          a => html`<li>${this._choiceCard(false, () => this._pickApp(a), a.name, a.scope,
            [a.recent ? i18n.getMessage('Recently analysed') : '', a.counts].filter(Boolean).join(' · '))}</li>`
        )}
      </ul>
    </div>`;
  }

  _renderArtefact() {
    return html`<div class="flex flex-col gap-4">
      <h2 class="text-lg font-semibold">${i18n.getMessage('Pick one artefact in {0}', [this._app.name])}</h2>
      <div class="flex flex-wrap gap-2" role="group" aria-label=${i18n.getMessage('Artefact type')}>
        ${TYPES.map(
          t => html`<button type="button" class="aiux-btn aiux-btn-sm ${t === this._type ? 'aiux-btn-primary' : 'aiux-btn-outline'}"
            aria-pressed=${t === this._type ? 'true' : 'false'}
            @click=${() => {
              this._type = t;
              this._artefact = null;
              this._loadArtefacts();
            }}>${artefactType(t)}</button>`
        )}
      </div>
      ${this._search_input(i18n.getMessage('Search artefacts'), () => this._loadArtefacts())}
      <ul class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        ${this._artefacts.map(
          a => html`<li>${this._choiceCard(this._artefact?.sys_id === a.sys_id, () => (this._artefact = a), a.name, a.info,
            a.active ? '' : i18n.getMessage('Inactive'))}</li>`
        )}
      </ul>
      ${this._artefact
        ? html`<div class="flex flex-col gap-2 md:flex-row md:items-end">
            <label class="flex grow flex-col gap-1 text-sm">
              ${i18n.getMessage('Short description (optional)')}
              <input id="cgsh-desc" class="aiux-input aiux-input-md w-full" maxlength="160" />
            </label>
            <button class="aiux-btn aiux-btn-primary" ?disabled=${this._busy} @click=${this._createRequest}>
              ${i18n.getMessage('Create request for {0}', [this._artefact.name])}
            </button>
          </div>`
        : nothing}
      <button class="aiux-btn aiux-btn-ghost aiux-btn-sm w-fit" @click=${() => (this._step = 'app')}>
        ${i18n.getMessage('Change application')}
      </button>
    </div>`;
  }

  _renderEntry() {
    const e = this._entry;
    if (!e) return html`<div class="h-32"><aiux-loader size="md" label=${i18n.getMessage('Loading entry points')}></aiux-loader></div>`;
    const caps = e.caps || {};
    const full = (e.selected || []).length >= (caps.max_entry_points || 0);
    return html`<div class="flex flex-col gap-4">
      <h2 class="text-lg font-semibold">${i18n.getMessage('Where should the analysis start?')}</h2>
      <p class="text-sm text-text-secondary">
        ${i18n.getMessage('Add entry points one at a time: up to {0}. Script includes need named functions (up to {1}).', [caps.max_entry_points, caps.max_functions_per_si])}
      </p>
      <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section class="flex flex-col gap-2">
          <h3 class="font-semibold">${e.functions?.length ? i18n.getMessage('Functions') : i18n.getMessage('Script fields')}</h3>
          <ul class="flex flex-col gap-2">
            ${(e.functions?.length ? e.functions.map(f => ({key: f.name, field: 'script', fn: f.name, sub: i18n.getMessage('Lines {0}-{1}', [f.line_start, f.line_end]), selected: f.selected}))
              : (e.fields || []).map(f => ({key: f.field_name, field: f.field_name, fn: '', sub: i18n.getMessage('{0} lines', [f.lines]), selected: f.selected}))
            ).map(
              c => html`<li class="flex items-center justify-between gap-3 rounded border border-base-300 p-3">
                <span><span class="font-mono text-sm">${c.key}</span> <span class="text-xs text-text-tertiary">${c.sub}</span></span>
                <button class="aiux-btn aiux-btn-sm aiux-btn-outline" ?disabled=${this._busy || c.selected || full}
                  @click=${() => this._addEntry(c.field, c.fn)}>
                  ${c.selected ? i18n.getMessage('Added') : i18n.getMessage('Add')}
                </button>
              </li>`
            )}
          </ul>
        </section>
        <section class="flex flex-col gap-2">
          <h3 class="font-semibold">${i18n.getMessage('Selected ({0})', [(e.selected || []).length])}</h3>
          ${(e.selected || []).length
            ? html`<ul class="flex flex-col gap-2">
                ${e.selected.map(
                  s => html`<li class="flex items-center justify-between gap-3 rounded border border-primary p-3">
                    <span class="font-mono text-sm">${s.function_name ? `${s.field_name}.${s.function_name}` : s.field_name}</span>
                    <button class="aiux-btn aiux-btn-sm aiux-btn-ghost" ?disabled=${this._busy} @click=${() => this._removeEntry(s.sys_id)}>
                      ${i18n.getMessage('Remove')}
                    </button>
                  </li>`
                )}
              </ul>`
            : html`<p class="text-sm text-text-tertiary">${i18n.getMessage('No entry point yet.')}</p>`}
        </section>
      </div>
      <button class="aiux-btn aiux-btn-primary w-fit" ?disabled=${this._busy || !(e.selected || []).length} @click=${this._toBaseline}>
        ${i18n.getMessage('Continue')}
      </button>
    </div>`;
  }

  _renderBaseline() {
    const p = this._prior;
    if (!p) return html`<div class="h-32"><aiux-loader size="md" label=${i18n.getMessage('Checking earlier analyses')}></aiux-loader></div>`;
    return html`<div class="flex flex-col gap-4">
      <h2 class="text-lg font-semibold">${i18n.getMessage('Compare with an earlier analysis?')}</h2>
      ${p.found
        ? html`<div class="aiux-card border border-base-300 bg-base-100">
            <div class="aiux-card-body gap-2">
              <p>${i18n.getMessage('{0}, run {1}, ended {2} ({3} days ago)', [p.request_number, p.run_number, p.ended_at, p.age_days ?? '-'])}</p>
              <p class="text-sm text-text-secondary">
                ${i18n.getMessage('{0} high, {1} medium, {2} low findings', [p.findings?.high || 0, p.findings?.medium || 0, p.findings?.low || 0])}
              </p>
              <div class="aiux-card-actions">
                <button class="aiux-btn aiux-btn-primary" ?disabled=${this._busy} @click=${() => this._chooseBaseline(p.run_sys_id)}>
                  ${i18n.getMessage('Compare with it')}
                </button>
                <button class="aiux-btn aiux-btn-outline" ?disabled=${this._busy} @click=${() => this._chooseBaseline('')}>
                  ${i18n.getMessage('Start fresh')}
                </button>
              </div>
            </div>
          </div>`
        : html`<p class="text-sm text-text-secondary">${i18n.getMessage('No earlier comparable analysis exists.')}</p>
            <button class="aiux-btn aiux-btn-primary w-fit" @click=${this._toReview}>${i18n.getMessage('Continue')}</button>`}
    </div>`;
  }

  _renderReview() {
    const r = this._review;
    if (!r) return html`<div class="h-32"><aiux-loader size="md" label=${i18n.getMessage('Loading review')}></aiux-loader></div>`;
    const v = r.settings?.values || {};
    const ready = r.readiness?.ok;
    return html`<div class="flex flex-col gap-4">
      <h2 class="text-lg font-semibold">${i18n.getMessage('Review {0}', [r.request?.number])}</h2>
      <dl class="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div><dt class="text-xs text-text-tertiary">${i18n.getMessage('Artefact')}</dt><dd>${r.request?.artefact}</dd></div>
        <div><dt class="text-xs text-text-tertiary">${i18n.getMessage('Entry points')}</dt>
          <dd>${(r.entry_points || []).map(e => (e.function_name ? `${e.field_name}.${e.function_name}` : e.field_name)).join(', ')}</dd></div>
        <div><dt class="text-xs text-text-tertiary">${i18n.getMessage('Profile')}</dt><dd>${r.settings?.profile}</dd></div>
        <div><dt class="text-xs text-text-tertiary">${i18n.getMessage('Time budget')}</dt><dd>${i18n.getMessage('{0} s', [v.max_run_seconds])}</dd></div>
      </dl>
      <section class="flex flex-col gap-2">
        <h3 class="font-semibold">${i18n.getMessage('Limits (can only be made stricter)')}</h3>
        <div class="flex flex-wrap items-end gap-3">
          <label class="flex flex-col gap-1 text-sm">${i18n.getMessage('Max depth (ceiling {0})', [v.max_depth])}
            <input id="cgsh-depth" type="number" min="1" max=${v.max_depth} class="aiux-input aiux-input-sm w-28" .value=${String(r.request?.max_depth || v.max_depth || '')} /></label>
          <label class="flex flex-col gap-1 text-sm">${i18n.getMessage('Max nodes (ceiling {0})', [v.max_nodes])}
            <input id="cgsh-nodes" type="number" min="5" max=${v.max_nodes} class="aiux-input aiux-input-sm w-28" .value=${String(r.request?.max_nodes || v.max_nodes || '')} /></label>
          <button class="aiux-btn aiux-btn-sm aiux-btn-outline" ?disabled=${this._busy} @click=${this._applyLimits}>${i18n.getMessage('Apply limits')}</button>
        </div>
      </section>
      <fieldset class="flex flex-col gap-2">
        <legend class="font-semibold">${i18n.getMessage('Mode')}</legend>
        ${(r.settings?.allowed_modes || []).map(
          m => html`<label class="flex cursor-pointer items-start gap-2 text-sm">
            <input type="radio" name="cgsh-mode" class="aiux-radio aiux-radio-sm mt-0.5" .checked=${this._mode === m} @change=${() => (this._mode = m)} />
            ${MODE_LABEL[m] ? MODE_LABEL[m]() : m}
          </label>`
        )}
      </fieldset>
      ${ready
        ? nothing
        : html`<ul class="list-disc pl-5 text-sm text-error">${(r.readiness?.errors || []).map(e => html`<li>${e.message || e}</li>`)}</ul>`}
      <button class="aiux-btn aiux-btn-primary aiux-btn-lg w-fit" ?disabled=${this._busy || !ready || !this._mode} @click=${this._start}>
        <aiux-icon name="play" size="sm" aria-hidden="true"></aiux-icon>
        ${i18n.getMessage('Start analysis')}
      </button>
      ${this._busy && this._step === 'review'
        ? html`<p class="text-sm text-text-secondary">${i18n.getMessage('The engine is crawling the code. This can take up to a few minutes.')}</p>`
        : nothing}
    </div>`;
  }

  render() {
    if (this._connected === null) {
      return html`<div class="h-32"><aiux-loader size="md" label=${i18n.getMessage('Connecting')}></aiux-loader></div>`;
    }
    if (!this._connected) {
      return html`<aiux-alert-message type="info"
        alert-title=${i18n.getMessage('Guided analysis is not connected yet')}
        message=${i18n.getMessage('This instance does not have the Code Graph Health Scan REST API that this wizard uses. Until it is installed, start analyses from the Code Graph Health Scan agent in Now Assist.')}
        .autofocusControls=${false}></aiux-alert-message>`;
    }
    const body = {
      app: () => this._renderApp(),
      artefact: () => this._renderArtefact(),
      entry: () => this._renderEntry(),
      baseline: () => this._renderBaseline(),
      review: () => this._renderReview()
    }[this._step]();
    return html`<div class="flex flex-col gap-6" aria-busy=${this._busy ? 'true' : 'false'}>
      ${this._renderSteps()}
      ${this._renderMessage()}
      ${body}
    </div>`;
  }
}
