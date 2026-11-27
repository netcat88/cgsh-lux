/* global GlideRecordSecure */
// Read-only data for one Code Graph Health Scan analysis request.
// GlideRecordSecure applies the app's team ACLs; child records inherit request visibility.
export default function server(data, _options, input) {
  if (!input || !input.action) return;
  var SYS_ID = /^[0-9a-f]{32}$/;
  var requestId = String(input.requestId || '');
  if (!SYS_ID.test(requestId)) {
    data.isError = true;
    data.errorMessage = gs.getMessage('Analysis request not found.');
    return;
  }

  try {
    var req = new GlideRecordSecure('x_snc_code_graph_h_request');
    if (!req.get(requestId) || !req.canRead()) {
      data.isError = true;
      data.errorMessage = gs.getMessage('Analysis request not found.');
      return;
    }
    var latestRun = req.getValue('latest_run') || '';

    if (input.action === 'getRequest') {
      data.request = {
        sys_id: requestId,
        number: req.getValue('number'),
        artefact: req.getDisplayValue('artefact'),
        artefact_type: req.getValue('artefact_type'),
        application: req.getDisplayValue('application'),
        analysis_status: req.getValue('analysis_status'),
        mode: req.getDisplayValue('mode'),
        assignment_group: req.getDisplayValue('assignment_group'),
        opened_by: req.getDisplayValue('opened_by'),
        opened_at: req.getDisplayValue('opened_at'),
        max_depth: req.getValue('max_depth'),
        max_nodes: req.getValue('max_nodes'),
        log_window_days: req.getValue('log_window_days'),
        baseline_run: req.getDisplayValue('baseline_run'),
        latest_run: latestRun
      };
      var runs = [];
      var run = new GlideRecordSecure('x_snc_code_graph_h_run');
      run.addQuery('request', requestId);
      run.orderByDesc('run_number');
      run.setLimit(20);
      run.query();
      while (run.next()) {
        var pending = null;
        if (run.getValue('pending_decision')) {
          try {
            pending = JSON.parse(run.getValue('pending_decision'));
          } catch (ignore) {
            pending = null;
          }
        }
        runs.push({
          phase: run.getValue('phase'),
          progress: run.getValue('progress'),
          pending_decision: pending,
          sys_id: run.getUniqueValue(),
          run_number: run.getValue('run_number'),
          status: run.getValue('status'),
          status_label: run.getDisplayValue('status'),
          truncated_reason: run.getDisplayValue('truncated_reason'),
          started_at: run.getDisplayValue('started_at'),
          ended_at: run.getDisplayValue('ended_at'),
          working_seconds: run.getValue('working_seconds')
        });
      }
      data.runs = runs;
      return;
    }

    if (input.action === 'getDiff') {
      var diff = {};
      var counts = {new: 0, changed: 0, unchanged: 0, resolved: 0, not_compared: 0};
      if (latestRun) {
        var f = new GlideRecordSecure('x_snc_code_graph_h_finding');
        f.addQuery('run', latestRun);
        f.setLimit(500);
        f.query();
        while (f.next()) {
          var status = f.getValue('diff_status') || '';
          diff[f.getUniqueValue()] = {
            diff_status: status,
            decision: f.getDisplayValue('decision')
          };
          if (Object.prototype.hasOwnProperty.call(counts, status)) counts[status]++;
        }
      }
      data.diff = diff;
      data.counts = counts;
      data.hasBaseline = !!req.getValue('baseline_run');
      return;
    }

    if (input.action === 'getReports') {
      var reports = [];
      if (latestRun) {
        var rep = new GlideRecordSecure('x_snc_code_graph_h_report');
        rep.addQuery('run', latestRun);
        rep.orderByDesc('version');
        rep.setLimit(20);
        rep.query();
        while (rep.next()) {
          var files = [];
          var att = new GlideRecordSecure('sys_attachment');
          att.addQuery('table_name', 'x_snc_code_graph_h_report');
          att.addQuery('table_sys_id', rep.getUniqueValue());
          att.orderByDesc('sys_created_on');
          att.setLimit(10);
          att.query();
          while (att.next()) {
            files.push({
              sys_id: att.getUniqueValue(),
              file_name: att.getValue('file_name'),
              content_type: att.getValue('content_type')
            });
          }
          reports.push({
            sys_id: rep.getUniqueValue(),
            version: rep.getValue('version'),
            status: rep.getDisplayValue('status'),
            generated_on: rep.getDisplayValue('generated_on'),
            attachments: files,
            content: reports.length === 0 ? rep.getValue('content') || '' : ''
          });
        }
      }
      data.reports = reports;
      return;
    }

    if (input.action === 'getReportContent') {
      var reportId = String(input.reportId || '');
      var one = new GlideRecordSecure('x_snc_code_graph_h_report');
      data.content =
        SYS_ID.test(reportId) && one.get(reportId) && one.getValue('run') === latestRun
          ? one.getValue('content') || ''
          : '';
      return;
    }

    if (input.action === 'getActivity') {
      var items = [];
      var it = new GlideRecordSecure('x_snc_code_graph_h_interaction');
      it.addQuery('request', requestId);
      it.orderBy('sequence');
      it.setLimit(200);
      it.query();
      while (it.next()) {
        items.push({
          sys_id: it.getUniqueValue(),
          sequence: it.getValue('sequence'),
          type: it.getValue('type'),
          type_label: it.getDisplayValue('type'),
          step: it.getDisplayValue('step'),
          rule: it.getValue('rule'),
          message: it.getValue('agent_message'),
          actor: it.getDisplayValue('actor'),
          created: it.getDisplayValue('sys_created_on')
        });
      }
      data.items = items;
      data.hasMore = it.hasNext();
    }
  } catch (e) {
    gs.error('aiux-cgsh-analysis ' + input.action + ': ' + e.message);
    data.isError = true;
    data.errorMessage = gs.getMessage('The analysis could not be loaded.');
  }
}
