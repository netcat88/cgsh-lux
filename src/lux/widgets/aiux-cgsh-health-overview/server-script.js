/* global GlideRecordSecure */
// Portfolio view over the analysis requests the user can see (team ACLs apply):
// status counts, finding totals of the latest runs, and the most frequent performance rules.
export default function server(data, _options, input) {
  if (!input || input.action !== 'overview') return;
  var CAP = 200;
  try {
    var status = {};
    var totals = {high: 0, medium: 0, low: 0, confirmed: 0};
    var runs = [];
    var analyses = [];
    var req = new GlideRecordSecure('x_snc_code_graph_h_request');
    req.orderByDesc('sys_updated_on');
    req.setLimit(CAP);
    req.query();
    while (req.next()) {
      var s = req.getValue('analysis_status') || 'draft';
      status[s] = (status[s] || 0) + 1;
      var h = parseInt(req.getValue('findings_high'), 10) || 0;
      var m = parseInt(req.getValue('findings_medium'), 10) || 0;
      var l = parseInt(req.getValue('findings_low'), 10) || 0;
      totals.high += h;
      totals.medium += m;
      totals.low += l;
      totals.confirmed += parseInt(req.getValue('findings_confirmed'), 10) || 0;
      if (req.getValue('latest_run')) {
        runs.push(req.getValue('latest_run'));
        analyses.push({
          sys_id: req.getUniqueValue(),
          number: req.getValue('number'),
          artefact: req.getDisplayValue('artefact'),
          application: req.getDisplayValue('application'),
          analysis_status: s,
          high: h,
          medium: m,
          low: l,
          updated: req.getDisplayValue('sys_updated_on')
        });
      }
    }

    var rules = {};
    if (runs.length) {
      var f = new GlideRecordSecure('x_snc_code_graph_h_finding');
      f.addQuery('run', 'IN', runs.join(','));
      f.setLimit(2000);
      f.query();
      while (f.next()) {
        var key = f.getValue('rule') || 'none';
        if (!rules[key]) {
          rules[key] = {
            name: f.getDisplayValue('rule') || gs.getMessage('Unknown rule'),
            count: 0,
            high: 0
          };
        }
        rules[key].count++;
        if (f.getValue('severity') === 'high') rules[key].high++;
      }
    }
    var ruleList = [];
    for (var k in rules) {
      if (Object.prototype.hasOwnProperty.call(rules, k)) ruleList.push(rules[k]);
    }
    ruleList.sort(function (a, b) {
      return b.count - a.count;
    });

    data.status = status;
    data.totals = totals;
    data.rules = ruleList.slice(0, 7);
    data.analyses = analyses;
    data.capped = req.hasNext();
  } catch (e) {
    gs.error('aiux-cgsh-health-overview: ' + e.message);
    data.isError = true;
    data.errorMessage = gs.getMessage('The overview could not be loaded.');
  }
}
