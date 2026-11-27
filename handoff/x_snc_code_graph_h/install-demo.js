/* global GlideRecord, gs */
// Demo-only install of the Code Graph Health Scan REST wrapper on a development instance.
// Run as a background script (global). Idempotent: existing records (matched by name) are skipped.
// The master copy is the Fluent source in this folder; a deploy from the app's Fluent project removes these records.
var SCOPE = '3ea29ff83b341b908d00512a85e45a8c';
var VIEWER_ROLE = 'f944416dd28745719ffd47e57bad0ec1';
var SI_SCRIPT = "/* global Class, gs, CGHPAgentTools */\n/**\n * Code Graph Health Scan REST wrapper: exposes the CGHPAgentTools operations over\n * /api/x_snc_code_graph_h/cgsh for the Lux experience.\n * No business logic here: rulebook, role, team and rate checks stay in CGHPAgentTools.\n * Runs as the calling user. The response body is the CGHPAgentTools envelope unchanged:\n * { ok, message_id, message, data, next_actions }. Rule refusals are HTTP 200 with ok:false.\n */\nvar CGHPRestApi = Class.create();\nCGHPRestApi.prototype = {\n    GENERIC: 'Something went wrong. Details were logged.',\n    SYS_ID: /^[0-9a-f]{32}$/,\n\n    /**\n     * Operation table: CGHPAgentTools method -> argument sources, in call order.\n     * 'p:x' = path parameter (must be a sys_id), 'q:x' = query parameter, 'b:x' = JSON body field.\n     */\n    OPS: {\n        listApplications: ['q:search', 'q:page'],\n        listArtefacts: ['p:app_sys_id', 'q:type', 'q:search', 'q:page'],\n        getMyRequests: [],\n        startRequest: ['b:app_sys_id', 'b:type', 'b:artefact_sys_id', 'b:short_description'],\n        listEntryPoints: ['p:request_sys_id'],\n        setEntryPoint: ['p:request_sys_id', 'b:field_name', 'b:function_name'],\n        removeEntryPoint: ['p:request_sys_id', 'p:entry_point_sys_id'],\n        getPriorAnalyses: ['p:request_sys_id'],\n        setBaseline: ['p:request_sys_id', 'b:run_sys_id'],\n        getReviewSummary: ['p:request_sys_id'],\n        setRequestLimits: ['p:request_sys_id', 'b:max_depth', 'b:max_nodes'],\n        startAnalysis: ['p:request_sys_id', 'b:mode'],\n        decideJump: ['p:request_sys_id', 'b:decision'],\n        decideExtension: ['p:request_sys_id', 'b:decision', 'b:target'],\n        correlateLogs: ['p:request_sys_id', 'b:window_days'],\n        getResults: ['p:request_sys_id'],\n        getReport: ['p:request_sys_id'],\n        exportReport: ['p:request_sys_id', 'b:format'],\n        decideFinding: ['p:request_sys_id', 'p:finding_sys_id', 'b:decision', 'b:reason'],\n        cancelRequest: ['p:request_sys_id', 'b:reason'],\n    },\n\n    initialize: function () {},\n\n    handle: function (request, response, op) {\n        try {\n            if (!gs.hasRole('x_snc_code_graph_h.viewer')) {\n                this._send(response, 403, { error: 'You do not have access to Code Graph Health Scan.' });\n                return;\n            }\n            var spec = this.OPS[op];\n            if (!spec) throw new Error('Unknown operation ' + op);\n\n            var body = spec.join(',').indexOf('b:') !== -1 ? this._body(request) : {};\n            var args = [];\n            for (var i = 0; i < spec.length; i++) {\n                var src = spec[i].charAt(0);\n                var key = spec[i].substring(2);\n                if (src === 'p') {\n                    var id = this._first(request.pathParams[key]);\n                    if (!this.SYS_ID.test(id)) {\n                        this._send(response, 400, { error: 'Invalid ' + key + '.' });\n                        return;\n                    }\n                    args.push(id);\n                } else if (src === 'q') {\n                    args.push(this._first(request.queryParams[key]));\n                } else {\n                    args.push(body[key] === undefined ? null : body[key]);\n                }\n            }\n\n            var tools = new CGHPAgentTools();\n            this._send(response, 200, tools[op].apply(tools, args));\n        } catch (e) {\n            try {\n                gs.error('Code Graph Health Scan REST ' + op + ' failed: ' + String(e));\n            } catch (ignore) {\n                // logging must never break the error response\n            }\n            this._send(response, 500, { error: this.GENERIC });\n        }\n    },\n\n    _body: function (request) {\n        try {\n            var data = request.body ? request.body.data : null;\n            return data && typeof data === 'object' ? data : {};\n        } catch (e) {\n            return {};\n        }\n    },\n\n    _first: function (v) {\n        if (v === null || v === undefined) return '';\n        if (typeof v === 'object' && typeof v.length === 'number') v = v.length ? v[0] : '';\n        return String(v === null || v === undefined ? '' : v).replace(/^\\s+|\\s+$/g, '');\n    },\n\n    _send: function (response, status, body) {\n        response.setContentType('application/json');\n        response.setStatus(status);\n        response.setBody(body);\n    },\n\n    type: 'CGHPRestApi',\n};\n";
var OPS = [{"name": "List applications", "method": "GET", "path": "/applications", "op": "listApplications"}, {"name": "List artefacts", "method": "GET", "path": "/applications/{app_sys_id}/artefacts", "op": "listArtefacts"}, {"name": "My open requests", "method": "GET", "path": "/requests/mine", "op": "getMyRequests"}, {"name": "Create request", "method": "POST", "path": "/requests", "op": "startRequest"}, {"name": "List entry points", "method": "GET", "path": "/requests/{request_sys_id}/entry-points", "op": "listEntryPoints"}, {"name": "Add entry point", "method": "POST", "path": "/requests/{request_sys_id}/entry-points", "op": "setEntryPoint"}, {"name": "Remove entry point", "method": "DELETE", "path": "/requests/{request_sys_id}/entry-points/{entry_point_sys_id}", "op": "removeEntryPoint"}, {"name": "Prior analyses", "method": "GET", "path": "/requests/{request_sys_id}/prior-analyses", "op": "getPriorAnalyses"}, {"name": "Set baseline", "method": "PUT", "path": "/requests/{request_sys_id}/baseline", "op": "setBaseline"}, {"name": "Review summary", "method": "GET", "path": "/requests/{request_sys_id}/review", "op": "getReviewSummary"}, {"name": "Set request limits", "method": "PUT", "path": "/requests/{request_sys_id}/limits", "op": "setRequestLimits"}, {"name": "Start analysis", "method": "POST", "path": "/requests/{request_sys_id}/start", "op": "startAnalysis"}, {"name": "Decide jump", "method": "POST", "path": "/requests/{request_sys_id}/jump-decision", "op": "decideJump"}, {"name": "Decide extension", "method": "POST", "path": "/requests/{request_sys_id}/extension-decision", "op": "decideExtension"}, {"name": "Correlate logs", "method": "POST", "path": "/requests/{request_sys_id}/correlate-logs", "op": "correlateLogs"}, {"name": "Get results", "method": "GET", "path": "/requests/{request_sys_id}/results", "op": "getResults"}, {"name": "Get report", "method": "GET", "path": "/requests/{request_sys_id}/report", "op": "getReport"}, {"name": "Export report", "method": "POST", "path": "/requests/{request_sys_id}/report/export", "op": "exportReport"}, {"name": "Decide finding", "method": "POST", "path": "/requests/{request_sys_id}/findings/{finding_sys_id}/decision", "op": "decideFinding"}, {"name": "Cancel request", "method": "POST", "path": "/requests/{request_sys_id}/cancel", "op": "cancelRequest"}];
function scoped(gr) { gr.setValue('sys_scope', SCOPE); gr.setValue('sys_package', SCOPE); return gr; }
function find(table, field, value) { var g = new GlideRecord(table); g.addQuery(field, value); g.query(); return g.next() ? g.getUniqueValue() : ''; }
var out = [];
var siId = find('sys_script_include', 'api_name', 'x_snc_code_graph_h.CGHPRestApi');
if (!siId) {
  var si = scoped(new GlideRecord('sys_script_include')); si.initialize(); scoped(si);
  si.setValue('name', 'CGHPRestApi'); si.setValue('api_name', 'x_snc_code_graph_h.CGHPRestApi');
  si.setValue('access', 'package_private'); si.setValue('client_callable', false); si.setValue('active', true);
  si.setValue('description', 'Code Graph Health Scan REST wrapper (demo install): maps /api/x_snc_code_graph_h/cgsh routes to CGHPAgentTools.');
  si.setValue('script', SI_SCRIPT); siId = si.insert();
}
out.push('si=' + siId);
var aclId = find('sys_security_acl', 'name', 'x_snc_code_graph_h_cgsh_api');
if (!aclId) {
  var acl = new GlideRecord('sys_security_acl'); acl.initialize(); scoped(acl);
  acl.setValue('name', 'x_snc_code_graph_h_cgsh_api'); acl.setValue('type', 'REST_Endpoint'); acl.setValue('operation', 'execute');
  acl.setValue('decision_type', 'allow'); acl.setValue('admin_overrides', true); acl.setValue('active', true);
  acl.setValue('description', 'Code Graph Health Scan REST wrapper (demo install). Requires the viewer role.');
  aclId = acl.insert();
  var ar = new GlideRecord('sys_security_acl_role'); ar.initialize(); scoped(ar);
  ar.setValue('sys_security_acl', aclId); ar.setValue('sys_user_role', VIEWER_ROLE); ar.insert();
}
out.push('acl=' + aclId);
var defId = find('sys_ws_definition', 'base_uri', '/api/x_snc_code_graph_h/cgsh');
if (!defId) {
  var d = new GlideRecord('sys_ws_definition'); d.initialize(); scoped(d);
  d.setValue('name', 'Code Graph Health Scan Proto 1 Lux API'); d.setValue('service_id', 'cgsh'); d.setValue('namespace', 'x_snc_code_graph_h');
  d.setValue('base_uri', '/api/x_snc_code_graph_h/cgsh'); d.setValue('consumes', 'application/json'); d.setValue('produces', 'application/json');
  d.setValue('short_description', 'Guided analysis operations (CGHPAgentTools) for the Lux experience. Demo install.');
  d.setValue('enforce_acl', aclId); d.setValue('active', true); defId = d.insert();
}
out.push('def=' + defId);
var created = 0;
for (var i = 0; i < OPS.length; i++) {
  var o = OPS[i];
  var g = new GlideRecord('sys_ws_operation'); g.addQuery('web_service_definition', defId); g.addQuery('name', o.name); g.query();
  if (g.next()) continue;
  var op = new GlideRecord('sys_ws_operation'); op.initialize(); scoped(op);
  op.setValue('web_service_definition', defId); op.setValue('name', o.name); op.setValue('http_method', o.method);
  op.setValue('relative_path', o.path); op.setValue('operation_uri', '/api/x_snc_code_graph_h/cgsh' + o.path);
  op.setValue('requires_authentication', true); op.setValue('requires_acl_authorization', true); op.setValue('requires_snc_internal_role', true);
  op.setValue('enforce_acl', aclId); op.setValue('consumes', 'application/json'); op.setValue('produces', 'application/json'); op.setValue('active', true);
  op.setValue('operation_script', "(function process(request, response) { new CGHPRestApi().handle(request, response, '" + o.op + "'); })(request, response);");
  if (op.insert()) created++;
}
out.push('operations created=' + created);
gs.print(out.join(' | '));
