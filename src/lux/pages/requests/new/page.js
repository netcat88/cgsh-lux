import {html, css} from 'lit';
import {customElement} from 'lit/decorators.js';
import {AIUXElement, decorators} from '@servicenow/aiux/aiux-components-core';
import {i18n} from '@servicenow/aiux/aiux-services';
import '../../../widgets/aiux-cgsh-new-analysis/index.js';

const {acl, global} = decorators;

@acl([{roles: ['x_snc_code_graph_h.analyst']}])
@global(false)
@customElement('x-snc-cgsh-lux-new-request-page')
export default class NewRequestPage extends AIUXElement {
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
      <div class="mx-auto flex max-w-6xl flex-col gap-6 p-4 lg:p-8">
        <header class="flex flex-col gap-2">
          <a class="aiux-link text-sm" href="${basePath}/requests">${i18n.getMessage('Back to analyses')}</a>
          <h1 class="text-3xl font-bold text-text-primary">${i18n.getMessage('New analysis')}</h1>
          <p class="max-w-3xl text-text-secondary">
            ${i18n.getMessage('One artefact, explicit entry points, limits that can only get stricter. The engine follows only the code those entry points can reach.')}
          </p>
        </header>
        <aiux-cgsh-new-analysis base-path=${basePath}></aiux-cgsh-new-analysis>
      </div>
    `;
  }
}
