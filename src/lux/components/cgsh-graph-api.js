import {aiuxFetch} from '@servicenow/aiux/aiux-components-core';

// Client for the existing read-only endpoint GET /api/x_snc_code_graph_h/graph/request/{id}?run=
// (CGHPGraphService.getGraph). Runs as the signed-in user; team visibility is enforced server-side.

const SYS_ID = /^[0-9a-f]{32}$/;
const cache = new Map();

/** Drops cached graph payloads of one request (after an action changed its run). */
export function clearGraph(requestId) {
  for (const key of [...cache.keys()]) if (key.startsWith(`${requestId}:`)) cache.delete(key);
}

/**
 * Returns the graph payload ({request, run, report, stats, nodes, edges, triggers, findings, hot_path, ...}).
 * Throws an Error with the server's message on 4xx/5xx.
 */
export function fetchGraph(requestId, runId = '') {
  if (!SYS_ID.test(requestId || '') || (runId && !SYS_ID.test(runId))) {
    return Promise.reject(new Error('Invalid request'));
  }
  const key = `${requestId}:${runId}`;
  if (!cache.has(key)) {
    const url =
      `/api/x_snc_code_graph_h/graph/request/${requestId}` +
      (runId ? `?run=${runId}` : '');
    const pending = aiuxFetch(url, {headers: {Accept: 'application/json'}})
      .then(async res => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body?.error || body?.result?.error || String(res.status));
        return body?.result ?? body;
      })
      .catch(err => {
        cache.delete(key);
        throw err;
      });
    cache.set(key, pending);
  }
  return cache.get(key);
}
