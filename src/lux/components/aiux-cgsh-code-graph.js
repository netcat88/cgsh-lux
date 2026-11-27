import {html, css, nothing} from 'lit';
import {customElement} from 'lit/decorators.js';
import {AIUXElement} from '@servicenow/aiux/aiux-components-core';
import {i18n} from '@servicenow/aiux/aiux-services';
import '@servicenow/aiux/aiux-components-coe-node-map';
import {extensions} from '@servicenow/aiux/aiux-components-coe-node-map';
import '@servicenow/aiux/aiux-components-tabs';
import {severity, runtimeStatus} from './cgsh-format.js';

// Interactive code graph for one analysis run, drawn with aiux-node-map from the
// getGraph payload (GET /api/x_snc_code_graph_h/graph/request/{id}).

const LEAF_KINDS = ['boundary', 'unresolved', 'external', 'skipped', 'no_access'];
const USER_DECISIONS = ['user_add', 'user_asserted'];

const KIND_LABEL = {
  function: () => i18n.getMessage('Function'),
  field: () => i18n.getMessage('Script field'),
  reused: () => i18n.getMessage('Reused'),
  boundary: () => i18n.getMessage('Outside the application'),
  unresolved: () => i18n.getMessage('Unresolved reference'),
  external: () => i18n.getMessage('External call'),
  skipped: () => i18n.getMessage('Skipped by user'),
  no_access: () => i18n.getMessage('No read access')
};

const kindLabel = kind => (KIND_LABEL[kind] ? KIND_LABEL[kind]() : kind || '');

@customElement('aiux-cgsh-code-graph')
export default class CgshCodeGraph extends AIUXElement {
  static properties = {
    graph: {type: Object, attribute: false},
    _view: {type: String, state: true},
    _showLeaves: {type: Boolean, state: true},
    _listView: {type: Boolean, state: true},
    _selected: {type: Object, state: true}
  };

  static styles = css`
    :host {
      display: block;
    }
  `;

  constructor() {
    super();
    this.graph = null;
    this._view = 'full';
    this._showLeaves = true;
    this._listView = false;
    this._selected = null;
  }

  /** Node and edge arrays for the current view, in aiux-node-map shape. */
  _mapData() {
    const g = this.graph || {};
    const hot = new Set([...(g.hot_nodes || []), ...(g.hot_path || [])]);
    const hotPath = g.hot_path || [];
    const hotPairs = new Set(hotPath.slice(1).map((id, i) => `${hotPath[i]}>${id}`));

    let nodes = g.nodes || [];
    if (this._view === 'hot') nodes = nodes.filter(n => hot.has(n.id));
    if (!this._showLeaves) nodes = nodes.filter(n => !LEAF_KINDS.includes(n.kind));
    const ids = new Set(nodes.map(n => n.id));

    const mapNodes = nodes.map(n => ({
      id: n.id,
      label: n.label,
      sublabel: n.artefact_name || kindLabel(n.kind),
      shape: LEAF_KINDS.includes(n.kind) ? 'ellipse' : 'round-rectangle',
      status: severity(n.worst_severity).status || undefined,
      indicators: n.entry ? [{icon: 'info'}] : undefined,
      tooltip: `${n.label} (${kindLabel(n.kind)})`
    }));

    const mapEdges = (g.edges || [])
      .filter(e => e.from && e.to && ids.has(e.from) && ids.has(e.to))
      .map(e => {
        const onHotPath = hotPairs.has(`${e.from}>${e.to}`);
        return {
          id: e.id,
          source: e.from,
          target: e.to,
          label: `#${e.seq} ${e.kind || ''}`.trim(),
          lineStyle:
            USER_DECISIONS.includes(e.decision) || e.kind === 'revisit' ? 'dotted' : 'solid',
          status: onHotPath ? 'error' : undefined,
          thickness: onHotPath ? 3 : 1,
          opacity: e.kind === 'revisit' ? 0.5 : 1
        };
      });
    return {nodes: mapNodes, edges: mapEdges};
  }

  _onNodeClick(e) {
    const node = (this.graph?.nodes || []).find(n => n.id === e.detail.node.id);
    this._selected = node ? {type: 'node', item: node} : null;
  }

  _onEdgeClick(e) {
    const edge = (this.graph?.edges || []).find(x => x.id === e.detail.edge.id);
    this._selected = edge ? {type: 'edge', item: edge} : null;
  }

  _selectNode(id) {
    const node = (this.graph?.nodes || []).find(n => n.id === id);
    if (node) this._selected = {type: 'node', item: node};
  }

  _nodeName(id) {
    return (this.graph?.nodes || []).find(n => n.id === id)?.label || id;
  }

  _renderFinding(f) {
    const sev = severity(f.severity);
    return html`<li class="flex flex-col gap-1 border-t border-base-300 pt-2">
      <div class="flex flex-wrap items-center gap-2">
        <span class="aiux-badge aiux-badge-sm ${sev.badge}">${sev.label}</span>
        <span class="font-medium">${f.rule_name || f.rule_id}</span>
        ${f.line ? html`<span class="text-xs text-text-tertiary">${i18n.getMessage('Line {0}', [f.line])}</span>` : nothing}
        ${f.ignored ? html`<span class="aiux-badge aiux-badge-sm aiux-badge-ghost">${i18n.getMessage('Ignored')}</span>` : nothing}
      </div>
      <p class="text-sm">${f.problem}</p>
      ${f.improvement ? html`<p class="text-sm text-text-secondary">${f.improvement}</p>` : nothing}
      ${f.runtime_status ? html`<p class="text-xs text-text-tertiary">${runtimeStatus(f.runtime_status)}</p>` : nothing}
      ${f.code ? html`<pre class="overflow-x-auto rounded bg-base-200 p-2 text-xs"><code>${f.code}</code></pre>` : nothing}
    </li>`;
  }

  _renderNodeDetail(n) {
    const g = this.graph || {};
    const findings = (g.findings || []).filter(f => f.node_id === n.id);
    const triggers = (g.triggers || []).filter(t => t.node_id === n.id);
    const jumpsIn = (g.edges || []).filter(e => e.to === n.id);
    const jumpsOut = (g.edges || []).filter(e => e.from === n.id);
    const jumpList = (list, other) =>
      list.length
        ? html`<ul class="flex flex-col gap-1">
            ${list.map(
              e => html`<li>
                <button class="aiux-link text-left text-sm" @click=${() => this._selectNode(e[other])}>
                  #${e.seq} ${this._nodeName(e[other])}
                </button>
              </li>`
            )}
          </ul>`
        : html`<p class="text-sm text-text-tertiary">${i18n.getMessage('None')}</p>`;

    return html`
      <h3 class="text-lg font-semibold">${n.label}</h3>
      <dl class="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
        <dt class="text-text-tertiary">${i18n.getMessage('Artefact')}</dt><dd>${n.artefact_name || '-'}</dd>
        <dt class="text-text-tertiary">${i18n.getMessage('Kind')}</dt><dd>${kindLabel(n.kind)}</dd>
        <dt class="text-text-tertiary">${i18n.getMessage('Lines')}</dt>
        <dd>${n.line_start ? `${n.line_start}-${n.line_end}` : '-'}</dd>
        <dt class="text-text-tertiary">${i18n.getMessage('Depth')}</dt><dd>${n.depth ?? '-'}</dd>
        <dt class="text-text-tertiary">${i18n.getMessage('Entry point')}</dt>
        <dd>${n.entry ? i18n.getMessage('Yes') : i18n.getMessage('No')}</dd>
        ${n.runtime
          ? html`<dt class="text-text-tertiary">${i18n.getMessage('Runtime')}</dt>
              <dd>${i18n.getMessage('avg {0} ms, {1} runs', [n.runtime.avg_ms ?? '-', n.runtime.hit_count ?? 0])}</dd>`
          : nothing}
      </dl>
      <h4 class="mt-3 font-semibold">${i18n.getMessage('Findings ({0})', [findings.length])}</h4>
      ${findings.length
        ? html`<ul class="flex flex-col gap-2">${findings.map(f => this._renderFinding(f))}</ul>`
        : html`<p class="text-sm text-text-tertiary">${i18n.getMessage('No findings on this node.')}</p>`}
      ${triggers.length
        ? html`<h4 class="mt-3 font-semibold">${i18n.getMessage('Trigger points ({0})', [triggers.length])}</h4>
            <ul class="flex flex-col gap-1 text-sm">
              ${triggers.map(
                t => html`<li>
                  ${t.operation} ${t.table}
                  ${t.in_loop ? html`<span class="aiux-badge aiux-badge-sm aiux-badge-warning">${i18n.getMessage('In loop')}</span>` : nothing}
                  <span class="text-xs text-text-tertiary">
                    ${i18n.getMessage('{0} sync, {1} async business rules (not analysed)', [t.sync_br_count || 0, t.async_br_count || 0])}
                  </span>
                </li>`
              )}
            </ul>`
        : nothing}
      <h4 class="mt-3 font-semibold">${i18n.getMessage('Jumps in')}</h4>
      ${jumpList(jumpsIn, 'from')}
      <h4 class="mt-3 font-semibold">${i18n.getMessage('Jumps out')}</h4>
      ${jumpList(jumpsOut, 'to')}
    `;
  }

  _renderEdgeDetail(e) {
    return html`
      <h3 class="text-lg font-semibold">${i18n.getMessage('Jump #{0}', [e.seq])}</h3>
      <dl class="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
        <dt class="text-text-tertiary">${i18n.getMessage('From')}</dt>
        <dd><button class="aiux-link text-left" @click=${() => this._selectNode(e.from)}>${this._nodeName(e.from)}</button></dd>
        <dt class="text-text-tertiary">${i18n.getMessage('To')}</dt>
        <dd>${e.to ? html`<button class="aiux-link text-left" @click=${() => this._selectNode(e.to)}>${this._nodeName(e.to)}</button>` : '-'}</dd>
        <dt class="text-text-tertiary">${i18n.getMessage('Kind')}</dt><dd>${e.kind || '-'}</dd>
        <dt class="text-text-tertiary">${i18n.getMessage('Link type')}</dt><dd>${e.link_type || '-'}</dd>
        <dt class="text-text-tertiary">${i18n.getMessage('Reachability')}</dt><dd>${e.reachability || '-'}</dd>
        <dt class="text-text-tertiary">${i18n.getMessage('Decision')}</dt><dd>${e.decision || '-'}</dd>
        <dt class="text-text-tertiary">${i18n.getMessage('Line')}</dt><dd>${e.line || '-'}</dd>
      </dl>
      ${e.code ? html`<pre class="mt-2 overflow-x-auto rounded bg-base-200 p-2 text-xs"><code>${e.code}</code></pre>` : nothing}
    `;
  }

  _renderList() {
    const g = this.graph || {};
    const groups = new Map();
    for (const n of g.nodes || []) {
      if (!this._showLeaves && LEAF_KINDS.includes(n.kind)) continue;
      const key = n.artefact_name || i18n.getMessage('Outside analysed artefacts');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(n);
    }
    return html`<ul class="flex flex-col gap-3" aria-label=${i18n.getMessage('Code graph as a list')}>
      ${[...groups.entries()].map(
        ([artefact, nodes]) => html`<li>
          <h3 class="font-semibold">${artefact} (${nodes.length})</h3>
          <ul class="ml-4 flex flex-col gap-1">
            ${nodes.map(n => {
              const sev = severity(n.worst_severity);
              return html`<li class="flex flex-wrap items-center gap-2">
                <button class="aiux-link text-left" @click=${() => this._selectNode(n.id)}>${n.label}</button>
                <span class="text-xs text-text-tertiary">${kindLabel(n.kind)}</span>
                ${n.worst_severity ? html`<span class="aiux-badge aiux-badge-sm ${sev.badge}">${sev.label}</span>` : nothing}
              </li>`;
            })}
          </ul>
        </li>`
      )}
    </ul>`;
  }

  render() {
    const g = this.graph;
    if (!g?.nodes?.length) {
      return html`<p class="text-sm text-text-tertiary">${i18n.getMessage('This analysis has no graph to show.')}</p>`;
    }
    const {nodes, edges} = this._mapData();
    const capped = g.capped && (g.capped.nodes || g.capped.edges || g.capped.findings);

    return html`
      <div class="flex flex-col gap-3">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <aiux-tab-group
            tablist-label=${i18n.getMessage('Graph view')}
            .activeTab=${this._view}
            .tabs=${[
              {id: 'full', label: i18n.getMessage('Full graph')},
              {id: 'hot', label: i18n.getMessage('Hot path'), disabled: !(g.hot_path || []).length}
            ]}
            @aiux-tab-group:tab-change=${e => (this._view = e.detail.id)}
          ></aiux-tab-group>
          <div class="flex flex-wrap gap-4 text-sm">
            <label class="flex cursor-pointer items-center gap-2">
              <input type="checkbox" class="aiux-checkbox aiux-checkbox-sm" .checked=${this._showLeaves}
                @change=${e => (this._showLeaves = e.target.checked)} />
              ${i18n.getMessage('Show references not followed')}
            </label>
            <label class="flex cursor-pointer items-center gap-2">
              <input type="checkbox" class="aiux-checkbox aiux-checkbox-sm" .checked=${this._listView}
                @change=${e => (this._listView = e.target.checked)} />
              ${i18n.getMessage('List view')}
            </label>
          </div>
        </div>
        ${capped
          ? html`<p class="text-sm text-text-secondary">
              ${i18n.getMessage('Large graph: only the first 200 nodes, 400 jumps, and 200 findings are shown. Open the report for the full picture.')}
            </p>`
          : nothing}
        <div class="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div class="lg:col-span-2">
            ${this._listView
              ? this._renderList()
              : html`<aiux-node-map
                  .nodes=${nodes}
                  .edges=${edges}
                  layout="vertical"
                  height="640px"
                  popover-trigger="none"
                  @aiux-node-map:node-click=${this._onNodeClick}
                  @aiux-node-map:edge-click=${this._onEdgeClick}
                >
                  <div slot="top-start">${extensions.search()}</div>
                  <div slot="top-end">${extensions.toolbar()}</div>
                </aiux-node-map>`}
          </div>
          <aside class="aiux-card border border-base-300 bg-base-100" aria-live="polite">
            <div class="aiux-card-body gap-2">
              ${this._selected
                ? this._selected.type === 'node'
                  ? this._renderNodeDetail(this._selected.item)
                  : this._renderEdgeDetail(this._selected.item)
                : html`<p class="text-sm text-text-tertiary">
                    ${i18n.getMessage('Select a node or a jump to see its details.')}
                  </p>`}
            </div>
          </aside>
        </div>
        <p class="text-xs text-text-tertiary">
          ${i18n.getMessage('Colour shows the worst finding severity. Red thick lines are the hot path. Dotted lines are references you added or revisits. The info badge marks entry points.')}
        </p>
      </div>
    `;
  }
}
