import {html, css, nothing} from 'lit';
import {customElement} from 'lit/decorators.js';
import {AIUXElement} from '@servicenow/aiux/aiux-components-core';
import {i18n} from '@servicenow/aiux/aiux-services';
import '@servicenow/aiux/aiux-components-alert';
import '@servicenow/aiux/aiux-components-icon';
import {api, isConnected} from './cgsh-api.js';
import {isFinished} from './cgsh-format.js';

// Run console for one analysis request: answers the engine's pending decision,
// starts log correlation, exports the report, or cancels. Fires `cgsh-changed` after a successful action.

const OPEN = ['draft', 'running', 'awaiting_user'];

const label = v =>
  v && typeof v === 'object' ? v.label || v.name || [v.artefact, v.function].filter(Boolean).join('.') : v || '';

@customElement('aiux-cgsh-run-console')
export default class CgshRunConsole extends AIUXElement {
  static properties = {
    requestId: {type: String, attribute: 'request-id'},
    status: {type: String},
    run: {type: Object, attribute: false},
    hasLogWindow: {type: Boolean, attribute: 'has-log-window'},
    _connected: {type: Boolean, state: true},
    _busy: {type: Boolean, state: true},
    _result: {type: Object, state: true}
  };

  static styles = css`
    :host {
      display: block;
    }
  `;

  constructor() {
    super();
    this.requestId = '';
    this.status = '';
    this.run = null;
    this.hasLogWindow = false;
    this._connected = null;
    this._busy = false;
    this._result = null;
  }

  async connectedCallback() {
    super.connectedCallback();
    this._connected = await isConnected();
  }

  async _act(fn) {
    this._busy = true;
    try {
      const env = await fn();
      this._result = env;
      if (env?.ok) {
        this.dispatchEvent(new CustomEvent('cgsh-changed', {bubbles: true, composed: true, detail: env.data}));
      }
    } finally {
      this._busy = false;
    }
  }

  _value(id) {
    return this.renderRoot.querySelector(`#${id}`)?.value?.trim() || '';
  }

  _renderPending(p) {
    const isExt = p.type === 'extension';
    const options = isExt
      ? (p.options || []).map(o => (typeof o === 'object' ? o : {id: o, label: o}))
      : [
          {id: 'continue', label: i18n.getMessage('Continue into {0}', [label(p.to)])},
          {id: 'skip', label: i18n.getMessage('Skip this jump')},
          {id: 'stop', label: i18n.getMessage('Stop the analysis')}
        ];
    const title = isExt
      ? p.kind === 'unresolved'
        ? i18n.getMessage('Unresolved reference #{0}', [p.sequence])
        : i18n.getMessage('Reference outside the application #{0}', [p.sequence])
      : i18n.getMessage('Paused before jump #{0}', [p.sequence]);
    return html`<section class="aiux-card border-2 border-warning bg-base-100" aria-labelledby="cgsh-pending-title">
      <div class="aiux-card-body gap-3">
        <div class="flex items-center gap-2">
          <aiux-icon name="triangle-exclamation" size="md" aria-hidden="true"></aiux-icon>
          <h2 id="cgsh-pending-title" class="aiux-card-title text-base">${title}</h2>
          ${isExt && p.cap != null
            ? html`<span class="aiux-badge aiux-badge-sm aiux-badge-outline">${i18n.getMessage('{0} of {1} extensions used', [p.used || 0, p.cap])}</span>`
            : nothing}
        </div>
        <p class="text-sm">
          <span class="font-medium">${label(p.from)}</span>
          <span aria-hidden="true"> → </span><span class="sr-only">${i18n.getMessage('to')}</span>
          <span class="font-medium">${label(p.to) || label(p.target)}</span>
        </p>
        ${p.code ? html`<pre class="overflow-x-auto rounded bg-base-200 p-3 text-xs"><code>${p.code}</code></pre>` : nothing}
        ${isExt && p.kind === 'unresolved'
          ? html`<label class="flex flex-col gap-1 text-sm">
              ${i18n.getMessage('Target script include (Name or Name.method), needed to assert')}
              <input id="cgsh-target" class="aiux-input aiux-input-sm w-full max-w-md font-mono" />
            </label>`
          : nothing}
        <div class="flex flex-wrap gap-2">
          ${options.map(
            (o, i) => html`<button class="aiux-btn aiux-btn-sm ${i === 0 ? 'aiux-btn-primary' : o.id === 'stop' ? 'aiux-btn-error aiux-btn-outline' : 'aiux-btn-outline'}"
              ?disabled=${this._busy}
              @click=${() =>
                this._act(() =>
                  isExt
                    ? api.decideExtension(this.requestId, o.id, this._value('cgsh-target'))
                    : api.decideJump(this.requestId, o.id)
                )}>${o.label}</button>`
          )}
        </div>
      </div>
    </section>`;
  }

  _renderFinished() {
    return html`<section class="aiux-card border border-base-300 bg-base-100">
      <div class="aiux-card-body gap-4">
        <h2 class="aiux-card-title text-base">${i18n.getMessage('Next steps')}</h2>
        ${this.hasLogWindow
          ? nothing
          : html`<div class="flex flex-col gap-2">
              <p class="text-sm text-text-secondary">
                ${i18n.getMessage('Check the findings against runtime metrics (slow scripts, slow queries, transactions, outbound calls). Metrics only, no log text.')}
              </p>
              <div class="flex flex-wrap gap-2">
                ${[1, 7, 30].map(
                  d => html`<button class="aiux-btn aiux-btn-sm aiux-btn-outline" ?disabled=${this._busy}
                    @click=${() => this._act(() => api.correlateLogs(this.requestId, d))}>
                    ${i18n.getMessage('Last {0} days', [d])}
                  </button>`
                )}
              </div>
            </div>`}
        <div class="flex flex-wrap gap-2">
          <button class="aiux-btn aiux-btn-sm aiux-btn-outline" ?disabled=${this._busy}
            @click=${() => this._act(() => api.exportReport(this.requestId, 'markdown'))}>
            ${i18n.getMessage('Export report as Markdown')}
          </button>
          <button class="aiux-btn aiux-btn-sm aiux-btn-outline" ?disabled=${this._busy}
            @click=${() => this._act(() => api.exportReport(this.requestId, 'pdf'))}>
            ${i18n.getMessage('Export report as PDF')}
          </button>
        </div>
      </div>
    </section>`;
  }

  _renderCancel() {
    return html`<details class="text-sm">
      <summary class="cursor-pointer text-text-secondary">${i18n.getMessage('Cancel this analysis')}</summary>
      <div class="mt-2 flex flex-wrap items-end gap-2">
        <label class="flex flex-col gap-1">
          ${i18n.getMessage('Reason')}
          <input id="cgsh-cancel-reason" class="aiux-input aiux-input-sm w-72" />
        </label>
        <button class="aiux-btn aiux-btn-sm aiux-btn-error" ?disabled=${this._busy}
          @click=${() => this._act(() => api.cancelRequest(this.requestId, this._value('cgsh-cancel-reason')))}>
          ${i18n.getMessage('Cancel analysis')}
        </button>
      </div>
    </details>`;
  }

  _renderResult() {
    const r = this._result;
    if (!r?.message) return nothing;
    const ann = r.data?.announcements || [];
    return html`<div class="flex flex-col gap-2" role="status">
      <aiux-alert-message type=${r.ok ? 'success' : 'warning'} message=${r.message} .autofocusControls=${false}></aiux-alert-message>
      ${ann.length
        ? html`<ol class="max-h-48 overflow-y-auto rounded border border-base-300 p-3 font-mono text-xs">
            ${ann.map(a => html`<li>${typeof a === 'object' ? a.text || JSON.stringify(a) : a}</li>`)}
          </ol>`
        : nothing}
    </div>`;
  }

  render() {
    if (this._connected === false) {
      return html`<p class="text-sm text-text-tertiary">
        ${i18n.getMessage('Run actions need the Code Graph Health Scan REST API, which is not installed on this instance. Use the Code Graph Health Scan agent in Now Assist instead.')}
      </p>`;
    }
    if (!this._connected) return nothing;
    const pending = this.run?.pending_decision;
    return html`<div class="flex flex-col gap-4" aria-busy=${this._busy ? 'true' : 'false'}>
      ${this._busy
        ? html`<p class="text-sm text-text-secondary">${i18n.getMessage('Working. The engine runs inside this call and can take up to a few minutes.')}</p>`
        : nothing}
      ${this._renderResult()}
      ${this.status === 'awaiting_user' && pending ? this._renderPending(pending) : nothing}
      ${isFinished(this.status) ? this._renderFinished() : nothing}
      ${OPEN.includes(this.status) ? this._renderCancel() : nothing}
    </div>`;
  }
}
