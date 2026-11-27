/* global Class, gs, CGHPAgentTools */
/**
 * Code Graph Health Scan REST wrapper: exposes the CGHPAgentTools operations over
 * /api/x_snc_code_graph_h/cgsh for the Lux experience.
 * No business logic here: rulebook, role, team and rate checks stay in CGHPAgentTools.
 * Runs as the calling user. The response body is the CGHPAgentTools envelope unchanged:
 * { ok, message_id, message, data, next_actions }. Rule refusals are HTTP 200 with ok:false.
 */
var CGHPRestApi = Class.create();
CGHPRestApi.prototype = {
    GENERIC: 'Something went wrong. Details were logged.',
    SYS_ID: /^[0-9a-f]{32}$/,

    /**
     * Operation table: CGHPAgentTools method -> argument sources, in call order.
     * 'p:x' = path parameter (must be a sys_id), 'q:x' = query parameter, 'b:x' = JSON body field.
     */
    OPS: {
        listApplications: ['q:search', 'q:page'],
        listArtefacts: ['p:app_sys_id', 'q:type', 'q:search', 'q:page'],
        getMyRequests: [],
        startRequest: ['b:app_sys_id', 'b:type', 'b:artefact_sys_id', 'b:short_description'],
        listEntryPoints: ['p:request_sys_id'],
        setEntryPoint: ['p:request_sys_id', 'b:field_name', 'b:function_name'],
        removeEntryPoint: ['p:request_sys_id', 'p:entry_point_sys_id'],
        getPriorAnalyses: ['p:request_sys_id'],
        setBaseline: ['p:request_sys_id', 'b:run_sys_id'],
        getReviewSummary: ['p:request_sys_id'],
        setRequestLimits: ['p:request_sys_id', 'b:max_depth', 'b:max_nodes'],
        startAnalysis: ['p:request_sys_id', 'b:mode'],
        decideJump: ['p:request_sys_id', 'b:decision'],
        decideExtension: ['p:request_sys_id', 'b:decision', 'b:target'],
        correlateLogs: ['p:request_sys_id', 'b:window_days'],
        getResults: ['p:request_sys_id'],
        getReport: ['p:request_sys_id'],
        exportReport: ['p:request_sys_id', 'b:format'],
        decideFinding: ['p:request_sys_id', 'p:finding_sys_id', 'b:decision', 'b:reason'],
        cancelRequest: ['p:request_sys_id', 'b:reason'],
    },

    initialize: function () {},

    handle: function (request, response, op) {
        try {
            if (!gs.hasRole('x_snc_code_graph_h.viewer')) {
                this._send(response, 403, { error: 'You do not have access to Code Graph Health Scan.' });
                return;
            }
            var spec = this.OPS[op];
            if (!spec) throw new Error('Unknown operation ' + op);

            var body = spec.join(',').indexOf('b:') !== -1 ? this._body(request) : {};
            var args = [];
            for (var i = 0; i < spec.length; i++) {
                var src = spec[i].charAt(0);
                var key = spec[i].substring(2);
                if (src === 'p') {
                    var id = this._first(request.pathParams[key]);
                    if (!this.SYS_ID.test(id)) {
                        this._send(response, 400, { error: 'Invalid ' + key + '.' });
                        return;
                    }
                    args.push(id);
                } else if (src === 'q') {
                    args.push(this._first(request.queryParams[key]));
                } else {
                    args.push(body[key] === undefined ? null : body[key]);
                }
            }

            var tools = new CGHPAgentTools();
            this._send(response, 200, tools[op].apply(tools, args));
        } catch (e) {
            try {
                gs.error('Code Graph Health Scan REST ' + op + ' failed: ' + String(e));
            } catch (ignore) {
                // logging must never break the error response
            }
            this._send(response, 500, { error: this.GENERIC });
        }
    },

    _body: function (request) {
        try {
            var data = request.body ? request.body.data : null;
            return data && typeof data === 'object' ? data : {};
        } catch (e) {
            return {};
        }
    },

    _first: function (v) {
        if (v === null || v === undefined) return '';
        if (typeof v === 'object' && typeof v.length === 'number') v = v.length ? v[0] : '';
        return String(v === null || v === undefined ? '' : v).replace(/^\s+|\s+$/g, '');
    },

    _send: function (response, status, body) {
        response.setContentType('application/json');
        response.setStatus(status);
        response.setBody(body);
    },

    type: 'CGHPRestApi',
};
