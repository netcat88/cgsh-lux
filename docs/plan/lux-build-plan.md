# Lux experience for Code Graph Health Scan - build plan

Basis: [../research/cgsh-overview.md](../research/cgsh-overview.md). Decision: option A, a REST wrapper in the source app.

## Part 1 - REST wrapper in `x_snc_code_graph_h`

One new Scripted REST resource, `/api/x_snc_code_graph_h/cgsh`. Every operation calls one `CGHPAgentTools` method in the app's own scope and returns its envelope unchanged.

Design rules:
- No business logic in the wrapper. Rulebook, role, and team checks stay in CGHPAgentTools.
- The caller always runs as the session user. There is no service account.
- Rule refusals return HTTP 200 with `ok:false`, so the UI can show `message` as it is. Only invalid ids (400), missing auth or role (401, 403), and exceptions (500) use other status codes.
- Resource ACL: `x_snc_code_graph_h.viewer`. Calls from the browser send the `X-UserToken` header.

| # | Method and path | CGHPAgentTools method |
|---|---|---|
| 1 | GET `/applications?search&page` | listApplications |
| 2 | GET `/applications/{app}/artefacts?type&search&page` | listArtefacts |
| 3 | GET `/requests/mine` | getMyRequests |
| 4 | POST `/requests` `{app_sys_id, type, artefact_sys_id, short_description}` | startRequest |
| 5 | GET `/requests/{id}/entry-points` | listEntryPoints |
| 6 | POST `/requests/{id}/entry-points` `{field_name, function_name}` | setEntryPoint |
| 7 | DELETE `/requests/{id}/entry-points/{ep}` | removeEntryPoint |
| 8 | GET `/requests/{id}/prior-analyses` | getPriorAnalyses |
| 9 | PUT `/requests/{id}/baseline` `{run_sys_id}` | setBaseline |
| 10 | GET `/requests/{id}/review` | getReviewSummary |
| 11 | PUT `/requests/{id}/limits` `{max_depth, max_nodes}` | setRequestLimits |
| 12 | POST `/requests/{id}/start` `{mode}` | startAnalysis |
| 13 | POST `/requests/{id}/jump-decision` `{decision}` | decideJump |
| 14 | POST `/requests/{id}/extension-decision` `{decision, target}` | decideExtension |
| 15 | POST `/requests/{id}/correlate-logs` `{window_days}` | correlateLogs |
| 16 | GET `/requests/{id}/results` | getResults |
| 17 | GET `/requests/{id}/report` | getReport |
| 18 | POST `/requests/{id}/report/export` `{format}` | exportReport |
| 19 | POST `/requests/{id}/findings/{finding}/decision` `{decision, reason}` | decideFinding |
| 20 | POST `/requests/{id}/cancel` `{reason}` | cancelRequest |

The existing `GET /api/x_snc_code_graph_h/graph/request/{id}` stays as it is.

Check: an ATF test or REST calls as a viewer, an analyst, and a lead, covering one allowed call and one refused call per role.

**Delivery (decision A3):** the files are in `handoff/x_snc_code_graph_h/` for the app owner to add to the Fluent source. The README there has the install steps and the checks. Lux phase 3 depends on this install.

**Risk [C]:** `startAnalysis`, `decideJump`, and `decideExtension` run the crawl synchronously. The quota rule "REST and JSON Catch All" is 300 s, which equals `max_run_seconds` (300). Finalising work is not counted in that budget, so a run that uses its full budget can hit the quota before it finishes. The mitigation is the owner's decision; options are in the handoff README.

## Part 2 - Lux app (this project, `src/lux`)

All pages require `x_snc_code_graph_h.viewer`, and Admin requires `x_snc_code_graph_h.admin`. Reads use widget server scripts with `GlideRecordSecure` on the public app tables. Actions go through the Part 1 API.

| Route | Content |
|---|---|
| `/home` | My open requests (awaiting a decision first), recent finished analyses, severity totals, "New analysis" (analyst and up) |
| `/requests` | Curated request list: number, artefact, application, status chip, H/M/L counts, owner, and updated. Filters for status, mine, and team |
| `/requests/new` | Guided wizard: application -> artefact type -> artefact -> entry points (one at a time) -> baseline (compare or start fresh) -> review with stricter-only limits -> mode -> start |
| `/requests/:id` | Workspace with tabs: **Run** (status, announcements, pause and decision card for continue/skip/stop and add/skip/assert, log correlation 1/7/30 days, cancel), **Results** (the same six sections as the agent), **Graph**, **Findings** (lead decisions), **Report** (versions, inline view, Markdown and PDF export), **Activity** (interaction trace) |
| `/findings` | Findings across visible runs, with severity, rule, runtime and diff status, and decision |
| `/admin` | Rules, application teams, blocked attempts, properties (links to the standard list and record routes) |

**As built in phase 2:**
- **Widgets:** `aiux-cgsh-request-list` (home and list) and `aiux-cgsh-analysis` (header plus Results, Code graph, Findings, Report, and Activity tabs). Each widget has an `index.js` and a `server-script.js`, which is the project convention.
- **Components:** `aiux-cgsh-code-graph`, built on the platform's `aiux-node-map` instead of a port of the hand-built SVG viewer, plus `cgsh-format.js` and `cgsh-graph-api.js`.
- **Data:** the Results, Findings, and Graph tabs read the existing graph REST payload. The server scripts add the request header, baseline diff status, reports, and activity.

Originally planned widgets (phase 3 adds the wizard and the run console):
- `aiux-cgsh-request-list`: home and list
- `aiux-cgsh-request-wizard`
- `aiux-cgsh-run-console`
- `aiux-cgsh-results`
- `aiux-cgsh-code-graph`: a Lit and SVG port of the existing viewer, with the layered layout, group boxes, node shapes by kind, hot path, three views, filters, zoom, pan, and fit, a list view, and a detail panel
- `aiux-cgsh-findings`
- `aiux-cgsh-report`

Shared components in `src/lux/components/`: status chip, severity badge, envelope message (`ok`, `message`, `next_actions`), and an API client for Part 1.

Cross-cutting work:
- **Accessibility:** keyboard access for all graph nodes and edges. The list view is the accessible alternative to the graph.
- **Internationalization:** all strings go through i18n, and server `message` texts are shown as returned.
- **Untrusted code:** fields named `code` are always escaped text.
- **Role gating:** actions are hidden or disabled by role and ownership. The server still enforces them.
- **Assistant:** each widget passes its context (request and run) to the chat panel, so the existing agent can help.
- **Cleanup:** remove the template boilerplate (the `incidents` page and the `aiux-hello-world` and `aiux-studio-preview` widgets).

## Phases and checks

1. **Wrapper API (Part 1).** Check: role matrix calls pass. The quota risk is resolved.
2. **Read experience:** home, list, workspace with Results, Graph, Findings, Report, and Activity on existing data. Check: `validate_code` is clean, the build is clean, and the pages render the 12 live requests.
3. **Guided analysis:** the wizard and the run console. Check: an end-to-end step-through run on a test artefact, including a pause and a decision.
4. **Triage, admin, assistant context, and cleanup.** Check: a lead decision is recorded, the template files are gone, and the build is clean.

## Open decisions

- The timeout mitigation for Part 1 (the app owner decides).
- Demo data on the instance: an `app_team` row, a paused run, and one decision.
- [U] The dev server reports that the ACL-check API returns 405 (`/api/now/aiux_obo_service/acl/check`). That would block ACL-gated pages locally. To investigate in phase 2.
