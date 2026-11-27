import {aiuxFetch} from '@servicenow/aiux/aiux-components-core';

// Client for the CGHPAgentTools REST wrapper (handoff/x_snc_code_graph_h): /api/x_snc_code_graph_h/cgsh.
// Every call resolves to the envelope { ok, message_id, message, data, next_actions }.
// When the wrapper is not installed the result is { ok:false, notInstalled:true }.

const BASE = '/api/x_snc_code_graph_h/cgsh';

export async function cgsh(method, path, body) {
  let res;
  try {
    res = await aiuxFetch(BASE + path, {
      method,
      headers: {Accept: 'application/json', 'Content-Type': 'application/json'},
      ...(body ? {body: JSON.stringify(body)} : {})
    });
  } catch (e) {
    return {ok: false, message: e.message || 'Network error', data: {}, next_actions: []};
  }
  const json = await res.json().catch(() => ({}));
  const payload = json?.result ?? json;
  if (res.status === 404 && !payload?.message_id) {
    return {ok: false, notInstalled: true, message: payload?.error?.message || payload?.error || '', data: {}, next_actions: []};
  }
  if (!res.ok) {
    return {ok: false, message: payload?.error?.message || payload?.error || String(res.status), data: {}, next_actions: []};
  }
  return payload;
}

let installed = null;

/** Probes the wrapper once per page load. */
export async function isConnected() {
  if (installed === null) {
    const r = await cgsh('GET', '/requests/mine');
    installed = !r.notInstalled;
  }
  return installed;
}

export const api = {
  listApplications: (search = '', page = 1) =>
    cgsh('GET', `/applications?search=${encodeURIComponent(search)}&page=${page}`),
  listArtefacts: (app, type, search = '', page = 1) =>
    cgsh('GET', `/applications/${app}/artefacts?type=${encodeURIComponent(type)}&search=${encodeURIComponent(search)}&page=${page}`),
  startRequest: (app_sys_id, type, artefact_sys_id, short_description) =>
    cgsh('POST', '/requests', {app_sys_id, type, artefact_sys_id, short_description}),
  listEntryPoints: req => cgsh('GET', `/requests/${req}/entry-points`),
  setEntryPoint: (req, field_name, function_name) =>
    cgsh('POST', `/requests/${req}/entry-points`, {field_name, function_name}),
  removeEntryPoint: (req, ep) => cgsh('DELETE', `/requests/${req}/entry-points/${ep}`),
  getPriorAnalyses: req => cgsh('GET', `/requests/${req}/prior-analyses`),
  setBaseline: (req, run_sys_id) => cgsh('PUT', `/requests/${req}/baseline`, {run_sys_id}),
  getReviewSummary: req => cgsh('GET', `/requests/${req}/review`),
  setRequestLimits: (req, max_depth, max_nodes) =>
    cgsh('PUT', `/requests/${req}/limits`, {max_depth, max_nodes}),
  startAnalysis: (req, mode) => cgsh('POST', `/requests/${req}/start`, {mode}),
  decideJump: (req, decision) => cgsh('POST', `/requests/${req}/jump-decision`, {decision}),
  decideExtension: (req, decision, target) =>
    cgsh('POST', `/requests/${req}/extension-decision`, {decision, target}),
  correlateLogs: (req, window_days) => cgsh('POST', `/requests/${req}/correlate-logs`, {window_days}),
  exportReport: (req, format) => cgsh('POST', `/requests/${req}/report/export`, {format}),
  decideFinding: (req, finding, decision, reason) =>
    cgsh('POST', `/requests/${req}/findings/${finding}/decision`, {decision, reason}),
  cancelRequest: (req, reason) => cgsh('POST', `/requests/${req}/cancel`, {reason})
};
