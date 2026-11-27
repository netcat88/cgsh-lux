import {html, css} from 'lit';
import {customElement} from 'lit/decorators.js';
import {AIUXElement, decorators} from '@servicenow/aiux/aiux-components-core';
import {i18n} from '@servicenow/aiux/aiux-services';
import '../../widgets/aiux-cgsh-request-list/index.js';

const {acl, global} = decorators;

@acl([{roles: ['x_snc_code_graph_h.viewer']}])
@global(false)
@customElement('x-snc-cgsh-lux-requests-page')
export default class RequestsPage extends AIUXElement {
  static styles = css`
    :host {
      display: block;
    }
  `;

  static async loader(ctx) {
    return {basePath: ctx.basePath};
  }

  render() {
    const {basePath = ''} = this.loaderData || {};
    return html`
      <div class="mx-auto flex max-w-7xl flex-col gap-6 p-4 lg:p-8">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h1 class="text-3xl font-bold text-text-primary">${i18n.getMessage('Analyses')}</h1>
          <a class="aiux-btn aiux-btn-primary" href="${basePath}/requests/new">${i18n.getMessage('New analysis')}</a>
        </div>
        <section class="aiux-card border border-base-300 bg-base-100">
          <div class="aiux-card-body">
            <aiux-cgsh-request-list base-path=${basePath} limit="50"></aiux-cgsh-request-list>
          </div>
        </section>
      </div>
    `;
  }
}
