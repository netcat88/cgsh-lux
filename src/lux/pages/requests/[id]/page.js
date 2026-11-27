import {html, css} from 'lit';
import {customElement} from 'lit/decorators.js';
import {AIUXElement, decorators} from '@servicenow/aiux/aiux-components-core';
import '../../../widgets/aiux-cgsh-analysis/index.js';

const {acl, global} = decorators;

@acl([{roles: ['x_snc_code_graph_h.viewer']}])
@global(false)
@customElement('x-snc-cgsh-lux-request-page')
export default class RequestPage extends AIUXElement {
  static styles = css`
    :host {
      display: block;
    }
  `;

  static async loader(ctx) {
    return {basePath: ctx.basePath, id: ctx.params.id};
  }

  render() {
    const {basePath = '', id = ''} = this.loaderData || {};
    return html`
      <div class="mx-auto max-w-7xl p-4 lg:p-8">
        <aiux-cgsh-analysis request-id=${id} base-path=${basePath}></aiux-cgsh-analysis>
      </div>
    `;
  }
}
