import {html, css, nothing} from 'lit';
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
import {analysisStatus, artefactType} from '../../components/cgsh-format.js';

const {name, description, bestFor, chatCompatible, category, server, discoverable} =
  decorators;

@customElement('aiux-cgsh-request-list')
@name('Code Graph Health Scan analyses')
@description('Lists the Code Graph Health Scan analysis requests the user can see, with status and finding counts.')
@bestFor('Showing open and finished code health analyses on a home or list page.')
@chatCompatible(false)
@category('custom')
@server('./server-script.js')
@discoverable(true)
export default class CgshRequestList extends withWidgetContext(AIUXWidgetElement) {
  static aiContext = {
    description: 'List of Code Graph Health Scan analysis requests with status and high, medium, low finding counts',
    bestFor: 'When the user asks which code analyses exist, which are open, or which have high findings'
  };

  static properties = {
    basePath: {type: String, attribute: 'base-path'},
    limit: {type: Number},
    initialFilter: {type: String, attribute: 'initial-filter'},
    _filter: {type: String, state: true},
    _mine: {type: Boolean, state: true},
    _items: {type: Array, state: true},
    _hasMore: {type: Boolean, state: true},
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
    this.limit = 50;
    this.initialFilter = 'all';
    this._filter = '';
    this._mine = false;
    this._items = [];
    this._hasMore = false;
    this._loading = false;
    this._error = '';
    this._fetching = false;
  }

  connectedCallback() {
    super.connectedCallback();
    this._filter = this._filter || this.initialFilter;
    this._fetch();
  }

  async _fetch() {
    if (this._fetching) return;
    this._fetching = true;
    this._loading = true;
    try {
      const res = await this.server.get({
        action: 'list',
        filter: this._filter,
        mine: this._mine,
        limit: this.limit
      });
      if (res?.isError) {
        this._error = res.errorMessage;
      } else {
        this._items = res?.items || [];
        this._hasMore = !!res?.hasMore;
        this._error = '';
        this.setAiContext({
          filter: this._filter,
          onlyMine: this._mine,
          count: this._items.length,
          numbers: this._items.map(i => i.number)
        });
      }
    } catch {
      this._error = i18n.getMessage('The analyses could not be loaded.');
    } finally {
      this._loading = false;
      this._fetching = false;
    }
  }

  _onTab(e) {
    this._filter = e.detail.id;
    this._fetch();
  }

  _onMine(e) {
    this._mine = e.target.checked;
    this._fetch();
  }

  _renderCounts(item) {
    const parts = [
      [item.high, 'aiux-badge-error', i18n.getMessage('{0} high', [item.high])],
      [item.medium, 'aiux-badge-warning', i18n.getMessage('{0} medium', [item.medium])],
      [item.low, 'aiux-badge-info', i18n.getMessage('{0} low', [item.low])]
    ].filter(p => p[0] > 0);
    if (!parts.length) {
      return html`<span class="text-text-tertiary">${i18n.getMessage('None')}</span>`;
    }
    return html`<span class="flex flex-wrap gap-1">
      ${parts.map(
        ([, cls, label]) =>
          html`<span class="aiux-badge aiux-badge-sm aiux-badge-soft ${cls}">${label}</span>`
      )}
    </span>`;
  }

  _renderBody() {
    if (this._loading) {
      return html`<div class="h-40">
        <aiux-loader size="lg" label=${i18n.getMessage('Loading analyses')}></aiux-loader>
      </div>`;
    }
    if (this._error) {
      return html`<aiux-alert-message
        type="error"
        alert-title=${i18n.getMessage('Something went wrong')}
        message=${this._error}
        .autofocusControls=${false}
      >
        <button class="aiux-btn aiux-btn-sm mt-2" @click=${this._fetch}>
          ${i18n.getMessage('Retry')}
        </button>
      </aiux-alert-message>`;
    }
    if (!this._items.length) {
      return html`<div class="h-48">
        <aiux-empty-state-content
          icon="magnifying-glass-outline"
          heading-text=${i18n.getMessage('No analyses found')}
          body-text=${i18n.getMessage('Analyses you open, or that belong to your team, appear here.')}
        ></aiux-empty-state-content>
      </div>`;
    }
    return html`
      <div class="overflow-x-auto">
        <table class="aiux-table aiux-table-sm w-full">
          <caption class="sr-only">${i18n.getMessage('Analysis requests')}</caption>
          <thead>
            <tr>
              <th scope="col">${i18n.getMessage('Number')}</th>
              <th scope="col">${i18n.getMessage('Artefact')}</th>
              <th scope="col">${i18n.getMessage('Application')}</th>
              <th scope="col">${i18n.getMessage('Status')}</th>
              <th scope="col">${i18n.getMessage('Findings')}</th>
              <th scope="col">${i18n.getMessage('Opened by')}</th>
              <th scope="col">${i18n.getMessage('Updated')}</th>
            </tr>
          </thead>
          <tbody>
            ${this._items.map(item => {
              const st = analysisStatus(item.analysis_status);
              return html`<tr>
                <td>
                  <a class="aiux-link font-mono" href="${this.basePath}/requests/${item.sys_id}">
                    ${item.number}
                  </a>
                </td>
                <td>
                  <div class="font-medium text-text-primary">${item.artefact}</div>
                  <div class="text-xs text-text-tertiary">${artefactType(item.artefact_type)}</div>
                </td>
                <td>${item.application}</td>
                <td><span class="aiux-badge aiux-badge-sm ${st.badge}">${st.label}</span></td>
                <td>${this._renderCounts(item)}</td>
                <td>${item.opened_by}</td>
                <td class="whitespace-nowrap">${item.updated}</td>
              </tr>`;
            })}
          </tbody>
        </table>
      </div>
      ${this._hasMore
        ? html`<p class="mt-2 text-xs text-text-tertiary">
            ${i18n.getMessage('Showing the {0} most recently updated analyses.', [this._items.length])}
          </p>`
        : nothing}
    `;
  }

  render() {
    return html`
      <div class="flex flex-col gap-3">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <aiux-tab-group
            tablist-label=${i18n.getMessage('Filter analyses by status')}
            .activeTab=${this._filter}
            .tabs=${[
              {id: 'all', label: i18n.getMessage('All')},
              {id: 'open', label: i18n.getMessage('Open')},
              {id: 'finished', label: i18n.getMessage('Finished')}
            ]}
            @aiux-tab-group:tab-change=${this._onTab}
          ></aiux-tab-group>
          <label class="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              class="aiux-checkbox aiux-checkbox-sm"
              .checked=${this._mine}
              @change=${this._onMine}
            />
            ${i18n.getMessage('Only mine')}
          </label>
        </div>
        ${this._renderBody()}
      </div>
    `;
  }
}
