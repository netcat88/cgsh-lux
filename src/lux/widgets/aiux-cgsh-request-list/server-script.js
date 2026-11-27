/* global GlideRecordSecure */
// Lists Code Graph Health Scan analysis requests visible to the user.
// GlideRecordSecure applies the app's team ACLs (assignment group, opener, assignee).
export default function server(data, _options, input) {
  var action = (input && input.action) || 'list';
  if (action !== 'list') return;

  var FILTERS = {
    open: 'analysis_statusINdraft,running,awaiting_user',
    finished: 'analysis_statusINcompleted,partial,truncated',
    all: ''
  };
  var filter = Object.prototype.hasOwnProperty.call(FILTERS, input.filter)
    ? input.filter
    : 'all';
  var limit = parseInt(input.limit, 10);
  if (!(limit > 0 && limit <= 100)) limit = 50;

  try {
    var gr = new GlideRecordSecure('x_snc_code_graph_h_request');
    if (FILTERS[filter]) gr.addEncodedQuery(FILTERS[filter]);
    if (input.mine === true || input.mine === 'true') {
      gr.addQuery('opened_by', gs.getUserID());
    }
    gr.orderByDesc('sys_updated_on');
    gr.setLimit(limit + 1);
    gr.query();

    var items = [];
    while (gr.next() && items.length < limit) {
      items.push({
        sys_id: gr.getUniqueValue(),
        number: gr.getValue('number'),
        artefact: gr.getDisplayValue('artefact'),
        artefact_type: gr.getValue('artefact_type'),
        application: gr.getDisplayValue('application'),
        analysis_status: gr.getValue('analysis_status'),
        mode: gr.getDisplayValue('mode'),
        high: parseInt(gr.getValue('findings_high'), 10) || 0,
        medium: parseInt(gr.getValue('findings_medium'), 10) || 0,
        low: parseInt(gr.getValue('findings_low'), 10) || 0,
        opened_by: gr.getDisplayValue('opened_by'),
        updated: gr.getDisplayValue('sys_updated_on')
      });
    }
    data.items = items;
    data.hasMore = gr.hasNext();
  } catch (e) {
    gs.error('aiux-cgsh-request-list: ' + e.message);
    data.isError = true;
    data.errorMessage = gs.getMessage('The analyses could not be loaded.');
  }
}
