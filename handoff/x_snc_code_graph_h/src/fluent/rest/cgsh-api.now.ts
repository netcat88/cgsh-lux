import '@servicenow/sdk/global'
import { Acl, RestApi, ScriptInclude } from '@servicenow/sdk/core'

// Wrapper over CGHPAgentTools for the Lux experience. Base path: /api/x_snc_code_graph_h/cgsh
// Each route only names the CGHPAgentTools operation; argument mapping lives in CGHPRestApi.OPS.

ScriptInclude({
    $id: Now.ID['cghp-rest-api-si'],
    name: 'CGHPRestApi',
    active: true,
    accessibleFrom: 'package_private',
    clientCallable: false,
    description:
        'Code Graph Health Scan REST wrapper: maps /api/x_snc_code_graph_h/cgsh routes to CGHPAgentTools and returns its envelope unchanged. No business logic.',
    script: Now.include('../../server/script-includes/CGHPRestApi.js'),
})

// Role: x_snc_code_graph_h.viewer by sys_id (value read from the instance on 2026-11-27).
// If the project defines the viewer role with Role(), use that object instead.
const cgshApiAcl = Acl({
    $id: Now.ID['cghp-cgsh-api-acl'],
    name: 'x_snc_code_graph_h_cgsh_api',
    type: 'rest_endpoint',
    operation: 'execute',
    roles: ['f944416dd28745719ffd47e57bad0ec1'],
    description: 'Code Graph Health Scan REST wrapper for the Lux experience. Requires the viewer role; operation-level checks run in CGHPAgentTools.',
})

RestApi({
    $id: Now.ID['cghp-cgsh-api'],
    name: 'Code Graph Health Scan Proto 1 Lux API',
    serviceId: 'cgsh',
    consumes: 'application/json',
    produces: 'application/json',
    shortDescription: 'Guided analysis operations (CGHPAgentTools) for the Lux experience.',
    enforceAcl: [cgshApiAcl],
    routes: [
        { $id: Now.ID['cghp-cgsh-list-applications'], name: 'List applications', method: 'GET', path: '/applications', script: "(function process(request, response) { new CGHPRestApi().handle(request, response, 'listApplications'); })(request, response);" },
        { $id: Now.ID['cghp-cgsh-list-artefacts'], name: 'List artefacts', method: 'GET', path: '/applications/{app_sys_id}/artefacts', script: "(function process(request, response) { new CGHPRestApi().handle(request, response, 'listArtefacts'); })(request, response);" },
        { $id: Now.ID['cghp-cgsh-my-requests'], name: 'My open requests', method: 'GET', path: '/requests/mine', script: "(function process(request, response) { new CGHPRestApi().handle(request, response, 'getMyRequests'); })(request, response);" },
        { $id: Now.ID['cghp-cgsh-start-request'], name: 'Create request', method: 'POST', path: '/requests', script: "(function process(request, response) { new CGHPRestApi().handle(request, response, 'startRequest'); })(request, response);" },
        { $id: Now.ID['cghp-cgsh-list-entry-points'], name: 'List entry points', method: 'GET', path: '/requests/{request_sys_id}/entry-points', script: "(function process(request, response) { new CGHPRestApi().handle(request, response, 'listEntryPoints'); })(request, response);" },
        { $id: Now.ID['cghp-cgsh-set-entry-point'], name: 'Add entry point', method: 'POST', path: '/requests/{request_sys_id}/entry-points', script: "(function process(request, response) { new CGHPRestApi().handle(request, response, 'setEntryPoint'); })(request, response);" },
        { $id: Now.ID['cghp-cgsh-remove-entry-point'], name: 'Remove entry point', method: 'DELETE', path: '/requests/{request_sys_id}/entry-points/{entry_point_sys_id}', script: "(function process(request, response) { new CGHPRestApi().handle(request, response, 'removeEntryPoint'); })(request, response);" },
        { $id: Now.ID['cghp-cgsh-prior-analyses'], name: 'Prior analyses', method: 'GET', path: '/requests/{request_sys_id}/prior-analyses', script: "(function process(request, response) { new CGHPRestApi().handle(request, response, 'getPriorAnalyses'); })(request, response);" },
        { $id: Now.ID['cghp-cgsh-set-baseline'], name: 'Set baseline', method: 'PUT', path: '/requests/{request_sys_id}/baseline', script: "(function process(request, response) { new CGHPRestApi().handle(request, response, 'setBaseline'); })(request, response);" },
        { $id: Now.ID['cghp-cgsh-review'], name: 'Review summary', method: 'GET', path: '/requests/{request_sys_id}/review', script: "(function process(request, response) { new CGHPRestApi().handle(request, response, 'getReviewSummary'); })(request, response);" },
        { $id: Now.ID['cghp-cgsh-set-limits'], name: 'Set request limits', method: 'PUT', path: '/requests/{request_sys_id}/limits', script: "(function process(request, response) { new CGHPRestApi().handle(request, response, 'setRequestLimits'); })(request, response);" },
        { $id: Now.ID['cghp-cgsh-start'], name: 'Start analysis', method: 'POST', path: '/requests/{request_sys_id}/start', script: "(function process(request, response) { new CGHPRestApi().handle(request, response, 'startAnalysis'); })(request, response);" },
        { $id: Now.ID['cghp-cgsh-jump-decision'], name: 'Decide jump', method: 'POST', path: '/requests/{request_sys_id}/jump-decision', script: "(function process(request, response) { new CGHPRestApi().handle(request, response, 'decideJump'); })(request, response);" },
        { $id: Now.ID['cghp-cgsh-extension-decision'], name: 'Decide extension', method: 'POST', path: '/requests/{request_sys_id}/extension-decision', script: "(function process(request, response) { new CGHPRestApi().handle(request, response, 'decideExtension'); })(request, response);" },
        { $id: Now.ID['cghp-cgsh-correlate-logs'], name: 'Correlate logs', method: 'POST', path: '/requests/{request_sys_id}/correlate-logs', script: "(function process(request, response) { new CGHPRestApi().handle(request, response, 'correlateLogs'); })(request, response);" },
        { $id: Now.ID['cghp-cgsh-results'], name: 'Get results', method: 'GET', path: '/requests/{request_sys_id}/results', script: "(function process(request, response) { new CGHPRestApi().handle(request, response, 'getResults'); })(request, response);" },
        { $id: Now.ID['cghp-cgsh-report'], name: 'Get report', method: 'GET', path: '/requests/{request_sys_id}/report', script: "(function process(request, response) { new CGHPRestApi().handle(request, response, 'getReport'); })(request, response);" },
        { $id: Now.ID['cghp-cgsh-export-report'], name: 'Export report', method: 'POST', path: '/requests/{request_sys_id}/report/export', script: "(function process(request, response) { new CGHPRestApi().handle(request, response, 'exportReport'); })(request, response);" },
        { $id: Now.ID['cghp-cgsh-decide-finding'], name: 'Decide finding', method: 'POST', path: '/requests/{request_sys_id}/findings/{finding_sys_id}/decision', script: "(function process(request, response) { new CGHPRestApi().handle(request, response, 'decideFinding'); })(request, response);" },
        { $id: Now.ID['cghp-cgsh-cancel'], name: 'Cancel request', method: 'POST', path: '/requests/{request_sys_id}/cancel', script: "(function process(request, response) { new CGHPRestApi().handle(request, response, 'cancelRequest'); })(request, response);" },
    ],
})
