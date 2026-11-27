import {html, css, nothing, isServer} from 'lit';
import {customElement} from 'lit/decorators.js';
import {
  AIUXWidgetElement,
  decorators,
  withWidgetContext
} from '@servicenow/aiux/aiux-components-core';
import {i18n} from '@servicenow/aiux/aiux-services';
import '@servicenow/aiux/aiux-components-tabs';
import '@servicenow/aiux/aiux-components-loader';
import '@servicenow/aiux/aiux-components-alert';
import '@servicenow/aiux/aiux-components-empty-state-content';
import '../../components/aiux-cgsh-code-graph.js';
import '../../components/aiux-cgsh-score-ring.js';
import '../../components/aiux-cgsh-run-console.js';
import {fetchGraph, clearGraph} from '../../components/cgsh-graph-api.js';
import {api, isConnected} from '../../components/cgsh-api.js';
import {
  analysisStatus,
  artefactType,
  severity,
  runtimeStatus,
  isFinished,
  SEVERITY_ORDER
} from '../../components/cgsh-format.js';

const {name, description, bestFor, chatCompatible, category, server, discoverable} =
  decorators;

const LEAF_KINDS = ['boundary', 'unresolved', 'external', 'skipped', 'no_access'];

@customElement('aiux-cgsh-analysis')
@name('Code Graph Health Scan analysis')
@description('Workspace for one analysis request: results, interactive code graph, findings, frozen reports, and the activity trace.')
@bestFor('Reviewing the outcome of one code health analysis request.')
@chatCompatible(false)
@category('custom')
@server('./server-script.js')
@discoverable(true)
export default class CgshAnalysis extends withWidgetContext(AIUXWidgetElement) {
  static aiContext = {
    description: 'One Code Graph Health Scan analysis: status, findings by severity, trigger points, code graph, reports',
    bestFor: 'When the user asks about the findings, hot path, trigger points, or report of the analysis on screen'
  };

  static properties = {
    requestId: {type: String, attribute: 'request-id'},
    basePath: {type: String, attribute: 'base-path'},
    _tab: {type: String, state: true},
    _request: {type: Object, state: true},
    _runs: {type: Array, state: true},
    _graph: {type: Object, state: true},
    _graphError: {type: String, state: true},
    _diff: {type: Object, state: true},
    _reports: {type: Array, state: true},
    _reportIndex: {type: Number, state: true},
    _activity: {type: Object, state: true},
    _loading: {type: Boolean, state: true},
    _error: {type: String, state: true},
    _connected: {type: Boolean, state: true}
  };

  static styles = css`
    :host {
      display: block;
    }
  `;

  constructor() {
    super();
    this.requestId = '';
    this.basePath = '';
    this._tab = 'results';
    this._request = null;
    this._runs = [];
    this._graph = null;
    this._graphError = '';
    this._diff = null;
    this._reports = null;
    this._reportIndex = 0;
    this._activity = null;
    this._loading = false;
    this._error = '';
    this._connected = false;
    this._decisionMsg = null;
  }

  connectedCallback() {
    super.connectedCallback();
    this._load();
    if (!isServer) isConnected().then(c => (this._connected = c));
  }

  /** An action changed the request or its run: drop caches and reload. */
  _onChanged() {
    clearGraph(this.requestId);
    this._graph = null;
    this._diff = null;
    this._reports = null;
    this._activity = null;
    this._load();
  }

  async _decide(finding, decision) {
    const reason = this.renderRoot.querySelector(`#reason-${finding}`)?.value?.trim() || '';
    const env = await api.decideFinding(this.requestId, finding, decision, reason);
    this._decisionMsg = {id: finding, ok: env?.ok, text: env?.message || ''};
    if (env?.ok) this._onChanged();
    else this.requestUpdate();
  }

  async _load() {
    this._loading = true;
    this._error = '';
    try {
      const res = await this.server.get({action: 'getRequest', requestId: this.requestId});
      if (res?.isError) {
        this._error = res.errorMessage;
        return;
      }
      this._request = res.request;
      this._runs = res.runs || [];
      if (this._request.latest_run) {
        await Promise.all([this._loadGraph(), this._loadDiff()]);
      }
      this._pushContext();
    } catch {
      this._error = i18n.getMessage('The analysis could not be loaded.');
    } finally {
      this._loading = false;
    }
  }

  async _loadGraph() {
    // The graph REST call uses the browser session; skip it during SSR.
    if (isServer) return;
    try {
      this._graph = await fetchGraph(this.requestId);
      this._graphError = '';
    } catch (e) {
      this._graphError = e.message || i18n.getMessage('The code graph could not be loaded.');
    }
  }

  async _loadDiff() {
    const res = await this.server.get({action: 'getDiff', requestId: this.requestId});
    this._diff = res?.isError ? null : res;
  }

  async _loadReports() {
    const res = await this.server.get({action: 'getReports', requestId: this.requestId});
    this._reports = res?.isError ? [] : res.reports || [];
    this._reportIndex = 0;
  }

  async _selectReport(index) {
    this._reportIndex = index;
    const rep = this._reports[index];
    if (rep && !rep.content) {
      const res = await this.server.get({
        action: 'getReportContent',
        requestId: this.requestId,
        reportId: rep.sys_id
      });
      rep.content = res?.content || '';
      this._reports = [...this._reports];
    }
  }

  async _loadActivity() {
    const res = await this.server.get({action: 'getActivity', requestId: this.requestId});
    this._activity = res?.isError ? {items: [], hasMore: false} : res;
  }

  _onTab(e) {
    this._tab = e.detail.id;
    if (this._tab === 'report' && !this._reports) this._loadReports();
    if (this._tab === 'activity' && !this._activity) this._loadActivity();
    this._pushContext();
  }

  _pushContext() {
    const r = this._request;
    if (!r) return;
    const s = this._graph?.stats;
    this.setAiContext({
      number: r.number,
      artefact: r.artefact,
      analysisStatus: r.analysis_status,
      tab: this._tab,
      findings: s?.findings || null,
      triggerPoints: s?.trigger_points ?? null
    });
  }

  // ---- Header ----

  _renderHeader() {
    const r = this._request;
    const st = analysisStatus(r.analysis_status);
    const run = this._runs.find(x => x.sys_id === r.latest_run);
    const fact = (label, value) =>
      value
        ? html`<div><dt class="text-xs text-text-tertiary">${label}</dt><dd class="text-sm">${value}</dd></div>`
        : nothing;
    return html`
      <header class="flex flex-col gap-3">
        <a class="aiux-link text-sm" href="${this.basePath}/requests">${i18n.getMessage('Back to analyses')}</a>
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div class="flex flex-col gap-1">
            <div class="flex flex-wrap items-center gap-3">
              <h1 class="text-2xl font-bold text-text-primary">${r.artefact}</h1>
              <span class="aiux-badge ${st.badge}">${st.label}</span>
            </div>
            <p class="font-mono text-sm text-text-secondary">${r.number}</p>
          </div>
          ${this._graph?.stats?.findings
            ? html`<aiux-cgsh-score-ring
                .high=${this._graph.stats.findings.high || 0}
                .medium=${this._graph.stats.findings.medium || 0}
                .low=${this._graph.stats.findings.low || 0}
              ></aiux-cgsh-score-ring>`
            : nothing}
        </div>
        <dl class="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-6">
          ${fact(i18n.getMessage('Artefact type'), artefactType(r.artefact_type))}
          ${fact(i18n.getMessage('Application'), r.application)}
          ${fact(i18n.getMessage('Mode'), r.mode)}
          ${fact(i18n.getMessage('Team'), r.assignment_group)}
          ${fact(i18n.getMessage('Opened by'), r.opened_by)}
          ${fact(i18n.getMessage('Latest run'), run ? i18n.getMessage('Run {0}, {1}', [run.run_number, run.status_label]) : '')}
        </dl>
        ${run?.truncated_reason
          ? html`<p class="text-sm text-text-secondary">
              ${i18n.getMessage('Results are truncated: {0}.', [run.truncated_reason])}
            </p>`
          : nothing}
      </header>
    `;
  }

  // ---- Results ----

  _section(title, body) {
    return html`<section class="aiux-card border border-base-300 bg-base-100">
      <div class="aiux-card-body gap-2">
        <h2 class="aiux-card-title text-base">${title}</h2>
        ${body}
      </div>
    </section>`;
  }

  _none(text) {
    return html`<p class="text-sm text-text-tertiary">${text}</p>`;
  }

  _renderResults() {
    const g = this._graph;
    const s = g.stats || {};
    const sev = s.findings || {};
    const top = [...(g.findings || [])].sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, 5);
    const triggers = [...(g.triggers || [])]
      .sort((a, b) => Number(!!b.in_loop) - Number(!!a.in_loop) || (b.sync_br_count || 0) - (a.sync_br_count || 0))
      .slice(0, 10);
    const notFollowed = (g.nodes || []).filter(n => LEAF_KINDS.includes(n.kind));
    const runtime = (g.nodes || []).filter(n => n.runtime);
    const nodeName = id => (g.nodes || []).find(n => n.id === id)?.label || '';
    const stat = (label, value) => html`<div class="flex flex-col">
      <span class="text-2xl font-semibold text-text-primary">${value ?? 0}</span>
      <span class="text-xs text-text-tertiary">${label}</span>
    </div>`;
    const counts = this._diff?.counts;

    return html`<div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
      ${this._section(
        i18n.getMessage('Status'),
        html`<div class="flex flex-wrap gap-6">
          ${stat(i18n.getMessage('High'), sev.high)}
          ${stat(i18n.getMessage('Medium'), sev.medium)}
          ${stat(i18n.getMessage('Low'), sev.low)}
          ${stat(i18n.getMessage('Confirmed at runtime'), s.confirmed)}
          ${stat(i18n.getMessage('Functions'), s.functions)}
          ${stat(i18n.getMessage('Jumps'), s.jumps)}
          ${stat(i18n.getMessage('Trigger points'), s.trigger_points)}
        </div>`
      )}
      ${this._section(
        i18n.getMessage('Top improvements'),
        top.length
          ? html`<ol class="flex flex-col gap-2">
              ${top.map(f => {
                const sv = severity(f.severity);
                return html`<li class="flex flex-col gap-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="aiux-badge aiux-badge-sm ${sv.badge}">${sv.label}</span>
                    <span class="font-medium">${f.rule_name || f.rule_id}</span>
                    <span class="text-xs text-text-tertiary">${nodeName(f.node_id)}${f.line ? ` · ${i18n.getMessage('Line {0}', [f.line])}` : ''}</span>
                  </div>
                  <p class="text-sm">${f.improvement || f.problem}</p>
                </li>`;
              })}
            </ol>`
          : this._none(i18n.getMessage('No findings.'))
      )}
      ${this._section(
        i18n.getMessage('Trigger points'),
        triggers.length
          ? html`<ul class="flex flex-col gap-1 text-sm">
              ${triggers.map(
                t => html`<li class="flex flex-wrap items-center gap-2">
                  <span class="font-medium">${t.operation} ${t.table}</span>
                  <span class="text-xs text-text-tertiary">${nodeName(t.node_id)}${t.line ? ` · ${i18n.getMessage('Line {0}', [t.line])}` : ''}</span>
                  ${t.in_loop ? html`<span class="aiux-badge aiux-badge-sm aiux-badge-warning">${i18n.getMessage('In loop')}</span>` : nothing}
                  <span class="text-xs">${i18n.getMessage('{0} sync, {1} async business rules (not analysed)', [t.sync_br_count || 0, t.async_br_count || 0])}</span>
                </li>`
              )}
            </ul>`
          : this._none(i18n.getMessage('No trigger points.'))
      )}
      ${this._section(
        i18n.getMessage('Not followed'),
        notFollowed.length
          ? html`<ul class="flex flex-col gap-1 text-sm">
              ${notFollowed.slice(0, 10).map(n => html`<li>${n.label} <span class="text-xs text-text-tertiary">${n.node_type || n.kind}</span></li>`)}
            </ul>`
          : this._none(i18n.getMessage('Every reference was followed.'))
      )}
      ${this._section(
        i18n.getMessage('Runtime evidence'),
        runtime.length
          ? html`<ul class="flex flex-col gap-1 text-sm">
              ${runtime.slice(0, 15).map(
                n => html`<li>
                  <span class="font-medium">${n.label}</span>
                  <span class="text-xs text-text-tertiary">
                    ${i18n.getMessage('avg {0} ms, {1} runs, {2} errors', [n.runtime.avg_ms ?? '-', n.runtime.hit_count ?? 0, n.runtime.error_count ?? 0])}
                    ${n.runtime.status ? ` · ${runtimeStatus(n.runtime.status)}` : ''}
                  </span>
                </li>`
              )}
            </ul>`
          : this._none(i18n.getMessage('No runtime evidence. Log correlation was skipped or found no matches.'))
      )}
      ${this._section(
        i18n.getMessage('Comparison with baseline'),
        this._diff?.hasBaseline && counts
          ? html`<div class="flex flex-wrap gap-6">
              ${stat(i18n.getMessage('New'), counts.new)}
              ${stat(i18n.getMessage('Changed'), counts.changed)}
              ${stat(i18n.getMessage('Unchanged'), counts.unchanged)}
              ${stat(i18n.getMessage('Resolved'), counts.resolved)}
            </div>`
          : this._none(i18n.getMessage('No baseline was set for this analysis.'))
      )}
    </div>`;
  }

  // ---- Findings ----

  _renderFindings() {
    const g = this._graph;
    const nodeName = id => (g.nodes || []).find(n => n.id === id)?.label || '';
    const diff = this._diff?.diff || {};
    const findings = [...(g.findings || [])].sort(
      (a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity) || (a.line || 0) - (b.line || 0)
    );
    if (!findings.length) return this._none(i18n.getMessage('No findings.'));
    return html`<ul class="flex flex-col gap-2">
      ${findings.map(f => {
        const sv = severity(f.severity);
        const d = diff[f.finding_sys_id] || {};
        return html`<li class="aiux-card border border-base-300 bg-base-100">
          <details class="aiux-card-body gap-2 p-4">
            <summary class="flex cursor-pointer flex-wrap items-center gap-2">
              <span class="aiux-badge aiux-badge-sm ${sv.badge}">${sv.label}</span>
              <span class="font-medium">${f.rule_name || f.rule_id}</span>
              <span class="text-xs text-text-tertiary">${nodeName(f.node_id)}${f.line ? ` · ${i18n.getMessage('Line {0}', [f.line])}` : ''}</span>
              ${d.diff_status ? html`<span class="aiux-badge aiux-badge-sm aiux-badge-outline">${d.diff_status}</span>` : nothing}
              ${f.runtime_status === 'confirmed' ? html`<span class="aiux-badge aiux-badge-sm aiux-badge-error aiux-badge-soft">${runtimeStatus('confirmed')}</span>` : nothing}
              ${f.ignored || d.decision ? html`<span class="aiux-badge aiux-badge-sm aiux-badge-ghost">${d.decision || i18n.getMessage('Ignored')}</span>` : nothing}
            </summary>
            <dl class="flex flex-col gap-2 text-sm">
              <div><dt class="font-semibold">${i18n.getMessage('Problem')}</dt><dd>${f.problem}</dd></div>
              ${f.impact ? html`<div><dt class="font-semibold">${i18n.getMessage('Impact')}</dt><dd>${f.impact}</dd></div>` : nothing}
              ${f.improvement ? html`<div><dt class="font-semibold">${i18n.getMessage('Improvement')}</dt><dd>${f.improvement}</dd></div>` : nothing}
              ${f.runtime_status ? html`<div><dt class="font-semibold">${i18n.getMessage('Runtime')}</dt><dd>${runtimeStatus(f.runtime_status)}</dd></div>` : nothing}
            </dl>
            ${f.code ? html`<pre class="overflow-x-auto rounded bg-base-200 p-2 text-xs"><code>${f.code}</code></pre>` : nothing}
            ${this._connected ? this._renderDecision(f) : nothing}
          </details>
        </li>`;
      })}
    </ul>`;
  }

  _renderDecision(f) {
    const id = f.finding_sys_id;
    const msg = this._decisionMsg?.id === id ? this._decisionMsg : null;
    return html`<div class="flex flex-col gap-2 border-t border-base-300 pt-3">
      <p class="text-xs text-text-tertiary">
        ${i18n.getMessage('Team decision (leads of the request team). It also applies to later analyses of the same code.')}
      </p>
      <div class="flex flex-wrap items-end gap-2">
        <label class="flex flex-col gap-1 text-sm">
          ${i18n.getMessage('Reason (required to ignore)')}
          <input id="reason-${id}" class="aiux-input aiux-input-sm w-72" maxlength="1000" />
        </label>
        <button class="aiux-btn aiux-btn-sm aiux-btn-outline" @click=${() => this._decide(id, 'accepted')}>${i18n.getMessage('Accept')}</button>
        <button class="aiux-btn aiux-btn-sm aiux-btn-outline" @click=${() => this._decide(id, 'ignored')}>${i18n.getMessage('Ignore')}</button>
        <button class="aiux-btn aiux-btn-sm aiux-btn-outline" @click=${() => this._decide(id, 'fixed')}>${i18n.getMessage('Mark fixed')}</button>
      </div>
      ${msg ? html`<p role="status" class="text-sm ${msg.ok ? 'text-success' : 'text-warning'}">${msg.text}</p>` : nothing}
    </div>`;
  }

  // ---- Report ----

  _renderReport() {
    if (!this._reports) {
      return html`<div class="h-40"><aiux-loader size="lg" label=${i18n.getMessage('Loading reports')}></aiux-loader></div>`;
    }
    if (!this._reports.length) return this._none(i18n.getMessage('No report has been generated for this analysis yet.'));
    const rep = this._reports[this._reportIndex];
    return html`<div class="flex flex-col gap-3">
      <div class="flex flex-wrap items-center gap-3">
        <label class="flex items-center gap-2 text-sm">
          ${i18n.getMessage('Version')}
          <select class="aiux-select aiux-select-sm" @change=${e => this._selectReport(Number(e.target.value))}>
            ${this._reports.map(
              (r, i) => html`<option value=${i} ?selected=${i === this._reportIndex}>
                ${i18n.getMessage('Version {0} ({1}, {2})', [r.version, r.status, r.generated_on])}
              </option>`
            )}
          </select>
        </label>
        ${rep.attachments.map(
          a => html`<a class="aiux-btn aiux-btn-sm aiux-btn-outline" href="/sys_attachment.do?sys_id=${a.sys_id}">
            ${i18n.getMessage('Download {0}', [a.file_name])}
          </a>`
        )}
      </div>
      ${rep.content
        ? html`<iframe
            class="h-screen w-full rounded border border-base-300 bg-base-100"
            title=${i18n.getMessage('Report version {0}', [rep.version])}
            sandbox=""
            .srcdoc=${rep.content}
          ></iframe>`
        : html`<div class="h-40"><aiux-loader size="lg" label=${i18n.getMessage('Loading report')}></aiux-loader></div>`}
    </div>`;
  }

  // ---- Activity ----

  _renderActivity() {
    if (!this._activity) {
      return html`<div class="h-40"><aiux-loader size="lg" label=${i18n.getMessage('Loading activity')}></aiux-loader></div>`;
    }
    const items = this._activity.items || [];
    if (!items.length) return this._none(i18n.getMessage('No activity recorded.'));
    return html`<ol class="flex flex-col gap-2">
      ${items.map(
        it => html`<li class="flex flex-col gap-1 border-b border-base-300 pb-2">
          <div class="flex flex-wrap items-center gap-2 text-sm">
            <span class="font-mono text-xs text-text-tertiary">#${it.sequence}</span>
            <span class="font-medium">${it.type_label}</span>
            ${it.type === 'rule_violation_blocked' ? html`<span class="aiux-badge aiux-badge-sm aiux-badge-error aiux-badge-soft">${i18n.getMessage('Blocked')}</span>` : nothing}
            ${it.rule ? html`<span class="aiux-badge aiux-badge-sm aiux-badge-outline">${it.rule}</span>` : nothing}
            <span class="text-xs text-text-tertiary">${it.step} · ${it.actor} · ${it.created}</span>
          </div>
          ${it.message ? html`<p class="text-sm text-text-secondary">${it.message}</p>` : nothing}
        </li>`
      )}
    </ol>
    ${this._activity.hasMore ? this._none(i18n.getMessage('Showing the first 200 entries.')) : nothing}`;
  }

  // ---- Layout ----

  _renderTabBody() {
    if (this._tab === 'report') return this._renderReport();
    if (this._tab === 'activity') return this._renderActivity();
    if (!isFinished(this._request.analysis_status) || !this._request.latest_run) {
      return html`<div class="h-48">
        <aiux-empty-state-content
          icon="circle-info-outline"
          heading-text=${i18n.getMessage('No results yet')}
          body-text=${i18n.getMessage('Results appear here when the analysis has finished.')}
        ></aiux-empty-state-content>
      </div>`;
    }
    if (this._graphError) {
      return html`<aiux-alert-message type="error" alert-title=${i18n.getMessage('Could not load the code graph')}
        message=${this._graphError} .autofocusControls=${false}></aiux-alert-message>`;
    }
    if (!this._graph) {
      return html`<div class="h-40"><aiux-loader size="lg" label=${i18n.getMessage('Loading results')}></aiux-loader></div>`;
    }
    if (this._tab === 'graph') return html`<aiux-cgsh-code-graph .graph=${this._graph}></aiux-cgsh-code-graph>`;
    if (this._tab === 'findings') return this._renderFindings();
    return this._renderResults();
  }

  render() {
    if (this._loading && !this._request) {
      return html`<div class="h-64"><aiux-loader size="lg" label=${i18n.getMessage('Loading analysis')}></aiux-loader></div>`;
    }
    if (this._error) {
      return html`<aiux-alert-message type="error" alert-title=${i18n.getMessage('Something went wrong')}
        message=${this._error} .autofocusControls=${false}>
        <button class="aiux-btn aiux-btn-sm mt-2" @click=${this._load}>${i18n.getMessage('Retry')}</button>
      </aiux-alert-message>`;
    }
    if (!this._request) return nothing;
    const total = this._graph?.findings?.length;
    const latest = this._runs.find(x => x.sys_id === this._request.latest_run) || null;
    return html`<div class="flex flex-col gap-6">
      ${this._renderHeader()}
      <aiux-cgsh-run-console
        request-id=${this.requestId}
        status=${this._request.analysis_status}
        .run=${latest}
        ?has-log-window=${!!this._request.log_window_days}
        @cgsh-changed=${this._onChanged}
      ></aiux-cgsh-run-console>
      <aiux-tab-group
        tablist-label=${i18n.getMessage('Analysis sections')}
        .activeTab=${this._tab}
        .tabs=${[
          {id: 'results', label: i18n.getMessage('Results')},
          {id: 'graph', label: i18n.getMessage('Code graph')},
          {id: 'findings', label: total != null ? i18n.getMessage('Findings ({0})', [total]) : i18n.getMessage('Findings')},
          {id: 'report', label: i18n.getMessage('Report')},
          {id: 'activity', label: i18n.getMessage('Activity')}
        ]}
        @aiux-tab-group:tab-change=${this._onTab}
      ></aiux-tab-group>
      <div>${this._renderTabBody()}</div>
    </div>`;
  }
}
