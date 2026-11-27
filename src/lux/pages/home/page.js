import {html, css} from 'lit';
import {customElement} from 'lit/decorators.js';
import {AIUXElement, decorators} from '@servicenow/aiux/aiux-components-core';
import {i18n} from '@servicenow/aiux/aiux-services';
import '../../widgets/aiux-cgsh-request-list/index.js';
import '../../widgets/aiux-cgsh-health-overview/index.js';

const {acl, global} = decorators;

@acl([{roles: ['x_snc_code_graph_h.viewer']}])
@global(false)
@customElement('x-snc-cgsh-lux-home-page')
export default class HomePage extends AIUXElement {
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
        <header class="flex flex-col gap-2">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <h1 class="text-3xl font-bold text-text-primary">
              ${i18n.getMessage('Code Graph Health Scan')}
            </h1>
            <a class="aiux-btn aiux-btn-primary" href="${basePath}/requests/new">${i18n.getMessage('New analysis')}</a>
          </div>
          <p class="max-w-3xl text-text-secondary">
            ${i18n.getMessage(
              'Bounded performance analysis of ServiceNow scripts: follow the code that one entry point can reach, find costly patterns, and see which business rules they trigger.'
            )}
          </p>
        </header>
        <aiux-cgsh-health-overview base-path=${basePath}></aiux-cgsh-health-overview>
        <section class="aiux-card border border-base-300 bg-base-100">
          <div class="aiux-card-body gap-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h2 class="aiux-card-title">${i18n.getMessage('Open analyses')}</h2>
              <a class="aiux-link text-sm" href="${basePath}/requests">
                ${i18n.getMessage('View all analyses')}
              </a>
            </div>
            <aiux-cgsh-request-list
              base-path=${basePath}
              initial-filter="open"
              limit="10"
            ></aiux-cgsh-request-list>
          </div>
        </section>
      </div>
    `;
  }
}
