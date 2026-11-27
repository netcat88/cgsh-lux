# Code Graph Health Scan Proto 1 (x_snc_code_graph_h) - surfaces and integration points

Source: read-only table queries on the connected instance, filtered by sys_scope.scope=x_snc_code_graph_h. Labels: **confirmed** (record read) or **inferred**. Instance release not read (uncertain).
Roles seen: `viewer`, `analyst`, `lead`, `admin` (all prefixed `x_snc_code_graph_h.`).

## 1. Navigation

**sys_app_application (1)** - confirmed. "Code Graph Health Scan Proto 1", order 100, role `.viewer`, hint "Guided, reachability-bounded performance analysis of scripted artefacts".

**sys_app_module (13)** - confirmed, sorted by order:

| Order | Title | Type | Target | Role |
|---|---|---|---|---|
| 100 | Analysis Requests | LIST | x_snc_code_graph_h_request | viewer |
| 200 | Create New Request | NEW | x_snc_code_graph_h_request | analyst |
| 300 | Analysis Runs | LIST | x_snc_code_graph_h_run | viewer |
| 400 | Findings | LIST | x_snc_code_graph_h_finding | viewer |
| 500 | Reports | LIST | x_snc_code_graph_h_report | viewer |
| 550 | Code Graph Diagrams | LIST | x_snc_code_graph_h_request, filter `analysis_statusINcompleted,partial,truncated^latest_runISNOTEMPTY^ORDERBYDESCsys_updated_on`; hint "Finished analyses: open one and use Open diagram" | viewer |
| 600 | Administration | SEPARATOR | - | lead |
| 700 | Finding Decisions | LIST | x_snc_code_graph_h_decision | lead |
| 750 | Blocked Attempts | LIST | x_snc_code_graph_h_interaction, filter `type=rule_violation_blocked^ORDERBYDESCsys_created_on` | lead |
| 800 | Performance Rules | LIST | x_snc_code_graph_h_rule | admin |
| 900 | Application Teams | LIST | x_snc_code_graph_h_app_team | admin |
| 1000 | Interactions | LIST | x_snc_code_graph_h_interaction | admin |
| 1100 | Properties | DIRECT URL | `system_properties_ui.do?sysparm_category=Code%20Graph%20Health%20Scan%20Proto%201&sysparm_title=...Properties` | admin |

Gap: the diagram has no direct menu entry. Users go through a request list, then a form UI action (section 4). "Code Graph Diagrams" (550) is the closest entry.

**sys_module (18)** - confirmed, correction to the brief: these are **EcmaScript Modules (server source), not navigation modules**. Names under `x_snc_code_graph_h/x-snc-code-graph-health-scan-proto-1/1.0.0/`: package.json, bom.json, `src/server/rest/graph-get.js`, `src/server/business-rules/` (request-rulebook-guard, entry-point-rulebook, request-defaults-rate-limit, request-state-sync), `src/server/script-includes/` (CGHPParser, CGHPReportBuilder, CGHPSettings, CGHPAgentTools, CGHPGraphService, CGHPEngine, CGHPSecurity, CGHPConstants, CGHPLogCorrelator, CGHPBaseline, CGHPRulebook). The app is built with the Fluent SDK (inferred from `@fluent-import-html` comment and module layout).

## 2. UI page - diagram viewer

**sys_ui_page `diagram`** (sys_id e3669637e3b346e5b792172d352eff99) - confirmed.
- Endpoint `x_snc_code_graph_h_diagram.do`, direct=true, category General. Description: "interactive code graph diagram (React). Usage: ?sysparm_request=<request sys_id>[&sysparm_run=<run sys_id>]".
- **HTML**: an SDK-generated shell. Sets `window.NOW`, `g_ck` (session token), loads Prototype/GlideAjax bootstrap, the Polaris theme CSS, `/uxasset/externals/@devsnc/library-uxf/index.jsdbx`, and `<script type="module" src="/uxasset/externals/x_snc_code_graph_h/main.jsdbx">`. Body is `<div id="root">`.
- **Client script**: empty. **Processing script**: empty. All logic is in the bundle.

### The viewer is custom React + hand-built SVG - no graph library
Confirmed from the original sources in the source map (see section 3). Stack: React 18 (`react-dom/client`), `@servicenow/react-components` (Loader, Alert, HighlightedValue, TextLink, Tabs, Select, Checkbox, Toggle, Button, ButtonIconic), TypeScript, plain CSS (`app.css`, uses `--now-*` tokens). **No Cytoscape, D3, dagre, ELK, React Flow, vis, or Mermaid in the bundle** (greps on the compiled bundle returned 0 hits for each). Layout, edge routing, pan and zoom are written by hand.

### Data loading
- URL params: `sysparm_request` (required, 32-hex sys_id), `sysparm_run` (optional), `view` (`full` | `hot` | `artefacts`, default `full`), `list` (`true`). View and list mode are written back with `history.replaceState`; inside Polaris it fires `magellanNavigator.permalink.set` on the top window and sets `document.title` to "Code Graph Health Scan - Diagram".
- `fetchGraph`: `GET /api/x_snc_code_graph_h/graph/request/{id}[?run=<id>]`, header `X-UserToken: window.g_ck`, `Accept: application/json`, same-origin cookies. Reads `body.result ?? body`; requires `data.request`. Error text from `error.message | error | result.error`, with fallbacks for 403 and 404. Defaults missing arrays to `[]`.
- States: no/invalid request id (EmptyState "No request selected"), loading (Loader), error (critical Alert "Could not load the graph"), no run ("No analysis run yet"), empty graph, and a "Large graph" warning when `capped.nodes|edges|findings` ("Showing first 200 nodes, 400 jumps, 200 findings. Open the report for the full picture."). A hidden `aria-live` status announces load results.

### Visualization and layout (to match)
- **Layered top-down layout**. Depth per node comes from the server (`depth`); if missing (report snapshot), BFS from entry nodes or nodes with no incoming edges, ignoring `revisit` edges. Depths are compressed into rows; barycenter ordering (4 sweeps up and down) reduces crossings; nodes of the same artefact stay contiguous within a row.
- **Sizes**: function node 210x54 (+16 with runtime badge), leaf 170x46, merged artefact box 230x64. Gaps: x 28 (+24 between artefact groups), row gap 84, padding 40.
- **Artefact group boxes**: dashed rounded rectangle around same-artefact nodes in a row, with a type chip (BR, SI, UA, SA, CS, SJ, OT) and the label "<Type> - <artefact name>".
- **Node shapes by kind**: function/field/reused = rounded rect (rx 8); boundary = square corners; external = pill; unresolved = hexagon, labelled "?"; skipped and no_access = dotted outline; artefact (merged) = rx 4 with type tint. Entry nodes carry an ENTRY tag and style. User-added nodes carry an "added" tag.
- **Severity**: 6px left accent bar plus a HIGH/MED/LOW/INFO badge bottom right; severity colours map to HighlightedValue (high=critical, medium=warning, low=info, info=moderate). Hot-path nodes get a hot style.
- **Artefact type colours** (datavis tokens): BR purple, SI pink, UA orange, SA green, CS brown, SJ yellow-green, other grey.
- **Trigger points**: parallelograms stacked under their node, max 5 each, then a non-interactive "+N more trigger points (see details)". Text: `<operation> <table> . in loop . suppressed . N BRs (not analysed) . runtime`. In-loop gets its own style.
- **Edges**: forward edges are orthogonal paths (down, across, down) with arrowheads and label `#<seq> <kind>`; back edges route around the right side with a staggered offset. Hot-path edges use a hot arrow; user-added/asserted edges are dashed and labelled "added"/"asserted". In `artefacts` view jumps between the same artefact pair merge to "xN jumps".
- **Pan and zoom**: drag on background (pointer capture); Ctrl/Cmd + wheel zooms around the cursor (x1.1 per step); toolbar buttons Zoom in/out (x1.2) and Fit; scale clamp 0.15 to 2.5; Fit caps at 1.2. Plain wheel is left to the page.
- **Views**: Full; Hot path (only nodes in `hot_nodes` or `hot_path`); Artefacts only (one box per artefact with function count and finding count).
- **Filters**: severity (All, High, Medium and above, Low and above; non-matching nodes are dimmed, not removed); leaf kinds checkboxes (Boundary, Unresolved, External, Skipped, No access); toggles Triggered Business Rules, Runtime badges (`avg N ms . M runs`), List view, Type legend.
- **List view**: accessible tree grouped by artefact ("[Type] name (count)"), each node with outgoing jumps, trigger points, and findings; a group "Outside analysed artefacts" for leaves. Respects view and leaf filters.
- **Selection and detail panel** (side `aside`, Esc closes, focus returns to the opener): three types.
  - Node: name, user-added note, type chip, facts (Artefact, Lines, Kind, Node type, Depth, Entry), findings (severity badge, rule name, line, ignored flag, Problem, Impact, Improvement, Runtime status, code fragment), runtime (Status, Average, Runs, Errors), trigger point list, Jumps in and Jumps out (each opens the edge).
  - Merged artefact (id `A:<id>`): scope, in scope, function list.
  - Edge: Jump #seq kind, From/To links, facts (Sequence, Kind, Link type, Reachability, Status, Decision, Line), code fragment.
  - Trigger: operation, table, line, in loop, suppressed, sync/async BR counts, runtime, `hidden_note`, table of triggered BRs (When, Order, Name, Will/may run; caption "Not analysed: business rule code is listed, not followed"), `+N more not shown`, findings.
- **Header**: request number plus artefact name, link "Open report v<N>" (`report.link`), run number and status chip (positive for complete, warning if truncated, else info), truncated reason, note when `source === 'report_snapshot'`, and counts: Artefacts, Functions, Jumps, Trigger points, High, Medium, Low, Confirmed.
- **Accessibility present**: SVG nodes are `role=button`, `tabIndex=0`, Enter/Space opens, `aria-label` per node; edges are mouse-only (keyboard users go via panel or list view).
- Note: `showBrs` only adds the BR count to the trigger caption; edges are not keyboard-reachable.

Inferred: the page is not rendered inside UI Builder; it is a classic UI page (`.do`) with a module-script.

## 3. UX assets

- **sys_ux_lib_asset (2)** - confirmed. `x_snc_code_graph_h/main` (sys_id 98d75b0a2dd54e77bada053cc2edf33f; es_module true; mime application/javascript; category component; about 205 KB minified, imports now-loader, now-alert, now-highlighted-value, now-text-link, now-tabs, now-select, now-checkbox, now-toggle, now-button) and `x_snc_code_graph_h/main.js.map` (57b520c36b7546c0a90bbe4edca11c20). The UI page's script tag `/uxasset/externals/x_snc_code_graph_h/main.jsdbx` points to this asset (inferred from name match). The source map holds **full original TypeScript for the client** (src/client/app.tsx, diagram/components/*, diagram/model/*, services/graphService.ts, urlState.ts, app.css). Reusable as a reference for the Lux build. Created 2026-11-25 07:58 UTC.
- **sys_ux_theme_asset (1)** - confirmed existence: `app.css`, category Font (record shows no content field). Created 2026-11-26, after the page. **Not referenced by the UI page HTML** (the page loads the Polaris theme via `$uxappimmutables.do` for app c86a62e2c7022010099a308dc7c26022 and its own CSS is bundled into main via `___$insertStyle`). Inferred: a stray or later-added artefact; no sign of a UI Builder experience (no sys_ux_* experience records queried - uncertain).

## 4. UI actions (sys_ui_action, 3)

All named "Open diagram", client=true, form_link=true (form context link, not button), list_action=false, show_insert=false, show_update=true, order 100, condition `!current.isNewRecord()`, active. **Roles field was not returned by the query** (confirmed absent in read fields; check `sys_ui_action_role` if needed - uncertain).

| Table | action_name | Behaviour |
|---|---|---|
| x_snc_code_graph_h_request | x_snc_code_graph_h_open_diagram_request | opens `/x_snc_code_graph_h_diagram.do?sysparm_request=<id>` in new tab (opener nulled) |
| x_snc_code_graph_h_run | x_snc_code_graph_h_open_diagram_run | needs `request` field; opens with `sysparm_request` and `sysparm_run=<run id>`; error message if request missing |
| x_snc_code_graph_h_report | x_snc_code_graph_h_open_diagram_report | opens blank tab synchronously (popup blocker), reads `run` via `g_form.getReference`, then navigates to the diagram with request and run ids; closes tab with message if run or request missing |

## 5. Forms, lists, related lists (fields users see)

All views are "Default view". 14 forms and 14 sections (section header=false), 12 lists, 4 related lists (request, node, run, trigger).

Forms (confirmed from sys_ui_element, order as stored; split markers omitted):
- **Analysis Request**: number, short_description, state, application | assignment_group, assigned_to, opened_by, opened_at; description; artefact_type, artefact_table, artefact, mode, analysis_status, scope_policy, max_depth, max_nodes, log_window_days, rulebook_version | latest_run, baseline_run, follow_up_of, blocked_attempts, findings_high, findings_medium, findings_low, findings_confirmed; settings_snapshot.
- **Analysis Run**: request, run_number, status, phase, truncated_reason, mode, baseline_run, progress, rulebook_version | started_at, ended_at, working_seconds, node_count, jump_count, trigger_count, announcement_cursor, log_window_start, log_window_end; mode_switches, pending_decision, settings_snapshot, crawl_state.
- **Finding**: run, node, trigger_point, rule, line, finding_key | severity, confidence, runtime_status, diff_status, decision; snippet, problem, impact, improvement, suggested_code.
- **Report**: run, version, status, variant, generated_on, content, graph_snapshot.
- **Graph Node**: run, artefact_table, artefact, artefact_name, function_name, field_name, node_type, worst_severity, scope, line_start, line_end, depth, code_fingerprint, artefact_updated_on, reused_from_run.
- **Jump**: run, sequence, kind, from_node, to_node, line, link_type, reachability, mode_at_jump, decision, status, call_expression, condition_text.
- **Trigger Point**: run, node, line, operation, target_table, in_loop, brs_suppressed (page 1 of results only; later fields such as sync_br_count/async_br_count not read - uncertain).
- **Runtime Evidence**: run, node, trigger_point, source_table, source_record, confidence, window_start, window_end, avg_ms, max_ms, hit_count, br_time_ms, br_count, sql_time_ms, error_count, masked_sample.
- **Interaction**: request, run, sequence, actor, step, type, rule, agent_message, payload.
- **Finding Decision**: team, finding_key, rule, artefact_table, artefact, decision, decided_by, active, reason.
- **Performance Rule**: rule_id, name, category, default_severity, catalogue_version, active, description, improvement_template.
- **Application Team**: application, team, active. **Entry Point**: request, field_name, function_name | language, role, ep_order.
- Forms for Triggered Business Rule (trig_br) exist; elements not read.

Lists (sys_ui_list_element, confirmed): columns appear **alphabetical, not curated** (inferred auto-generated defaults), so they say little about priority. Examples: Finding list = confidence, decision, diff_status, finding_key, impact, improvement, line, node, problem, rule; Run list = announcement_cursor, baseline_run, crawl_state, ended_at, jump_count, log_window_end/start, mode, mode_switches, node_count; Report list = content, generated_on, graph_snapshot, run, status, variant, version; Rule list = name, active, catalogue_version, category, default_severity, description, improvement_template, rule_id. No list record exists for the request table (12 lists: decision, app_team, run, finding, jump, report, trigger, rule, entry_point, interaction, evidence, node) - so Analysis Requests uses the platform default list.
Related lists: records exist for request, node, run, trigger; **entries could not be read** (sys_ui_related_list_entry returned 0 rows for those ids) - uncertain.

Which fields matter (inferred from viewer and report usage): severity, rule name, line, problem, impact, improvement, runtime_status, snippet, in_loop, operation, target_table, sync/async BR counts, depth, entry, worst_severity, run status and truncated_reason, counts.

## 6. REST

- **sys_ws_definition** "Code Graph Health Scan Proto 1 Graph" (9712f7136c7847f89e40a6c34a5b3f83) - confirmed. service_id `graph`, base `/api/x_snc_code_graph_h/graph`, namespace x_snc_code_graph_h, active, not versioned, consumes and produces application/json, `enforce_acl` = ACL `x_snc_code_graph_h_graph_api`.
- **sys_ws_operation** "Get request graph" (c27deb0608334efabf5ad20f2822d529) - confirmed. `GET /api/x_snc_code_graph_h/graph/request/{request_sys_id}`; requires_authentication true; requires_snc_internal_role true; requires_acl_authorization true.
- **Query parameter** `run` (optional): "Optional analysis run sys_id; defaults to the request latest run."
- **ACL** `x_snc_code_graph_h_graph_api`: type REST_Endpoint, operation execute, admin_overrides true, no condition and no script; description says it requires the `viewer` role (role rows not read).
- **Resource script** (full logic): sets JSON content type; `gs.hasRole('x_snc_code_graph_h.viewer')` else 403 `{error:'You do not have access to Code Graph Health Scan graphs.'}`; `request_sys_id` must match `^[0-9a-f]{32}$` else 404 `{error:'Request not found.'}`; `run` if present must match the same pattern else 400 `{error:'Invalid run parameter.'}`; calls `new CGHPGraphService().getGraph(requestId, runId||null)`; ok -> 200 with `result.data` as body; `data.reason` `not_found` -> 404, `run_mismatch` -> 400, otherwise 500 `{error:'Something went wrong. Details were logged.'}`; exceptions are logged with `gs.error` and return 500.
- **Response shape**: the script passes the getGraph data object to `response.setBody`; the platform normally wraps it in `{result: ...}` (inferred, not observed) and the client accepts both forms. Error body: `{ "error": "<message>" }`.
- Only one endpoint exists; the viewer has no write calls.

## 7. getGraph() data shape (CGHPGraphService, package_private, not client callable)

`getGraph(requestSysId, runSysId)` returns `{ok, message, data}`. Runs as calling user: the request is read with GlideRecordSecure (not visible -> "Request not found."), run must belong to the request, then engine-owned child tables are read with plain GlideRecord. Never throws. Caps: nodes 200, edges 400, triggers 200, findings 200, BRs per trigger 25, findings scored 5000, evidence rows 2000, paths 2000, DFS steps 50000. If no run exists: ok true, message "No analysis run yet.", data is the empty graph. If the run has no nodes and a frozen report has a `graph_snapshot`, data is rebuilt from the snapshot (`source: 'report_snapshot'`).

Top level (confirmed): `request, run, report, stats, artefacts[], nodes[], edges[], triggers[], findings[], hot_path[], hot_nodes[], hot_score, paths_evaluated, capped{nodes,edges,findings,paths}, source ('run'|'report_snapshot')`. (`runtime` is a per-node and per-trigger object, not a top-level key.)
- **request**: `sys_id, number, short_description, application (scope name), application_sys_id, artefact_type, artefact_name (display, max 200), analysis_status, mode`.
- **run** (null if none): `sys_id, run_number, status, truncated_reason, started_at, ended_at, node_count, jump_count, trigger_count, log_window_days`.
- **report** (null if none): `{sys_id, version, link: '/x_snc_code_graph_h_report.do?sys_id=<id>'}` - latest frozen report of the run.
- **stats**: `artefacts, functions, jumps, trigger_points, triggered_brs, findings{high,medium,low,info}, confirmed`.
- **artefacts[]**: `id ('a<n>'), table, sys_id, name, type (business_rule|script_include|ui_action|script_action|scheduled_job|client_script|external|unknown), type_label, scope_name, in_scope`. Leaf nodes (boundary, unresolved, external, no_access) get no artefact.
- **nodes[]**: `id ('n<i>'), node_sys_id, artefact_id|null, kind (function|field|reused|boundary|unresolved|external|skipped|no_access), node_type (raw engine type incl. analysed, skipped_by_user), label (max 200; "body" for `__body__`, "dynamic call" for unresolved dynamic), artefact_name, artefact_table, field_name, line_start, line_end, depth, entry (bool), worst_severity|null, findings_count, runtime{status, avg_ms, hit_count, error_count}|null, user_added`. Order is depth then creation time. Runtime status values: confirmed, runtime_only, not_observed.
- **edges[]**: `id ('e<i>'), from, to (node ids or null), kind (revisit is one value; others not enumerated here), seq, line, link_type, reachability, status, decision, code`. `user_added` on nodes is set when an incoming edge has decision user_add or user_asserted, or reachability user_asserted.
- **triggers[]**: `id ('t<i>'), trigger_sys_id, node_id|null, line, operation, table, in_loop, suppressed, sync_br_count, async_br_count, hidden_note (boolean here; the viewer renders it as text when truthy), brs[{name, when, order, likelihood, business_rule_sys_id}] (max 25), more_brs, runtime{status:null, avg_ms, hit_count, error_count}|null`.
- **findings[]**: `id ('f<i>'), finding_sys_id, node_id|null, trigger_id|null, rule_id, rule_name, severity, line, problem, impact, improvement, runtime_status|null, ignored (bool, active team "ignored" decision), score, code` (code is a sanitised fragment; max 200 chars per ATF description). Sorted by severity desc then line.
- **hot_path / hot_nodes**: DFS from entry nodes over non-revisit edges; path score = sum of node scores; `hot_path` = best path (node ids, empty if best score 0); `hot_nodes` = union of nodes on paths scoring at least 50% of the best; `hot_score`, `paths_evaluated`. Finding score: severity weight (high 5, medium 2, low 1, info 0), x2 if runtime confirmed, +2 if runtime_only, + sync BR count when its trigger is in a loop with at least one sync BR, 0 if ignored.
- Mismatch to note: the client treats unknown `kind` values via `kindLabel` default; the snapshot fallback gives `depth:null`, `line_start:null`, `entry` inferred from "no incoming edge", empty `findings` and `triggers`.

### CGHPReportBuilder (confirmed)
- `generate(requestSysId, reason)`: needs the latest run in status complete, partial, or truncated, otherwise "The analysis has not finished yet."; creates a **new frozen report version** (version = max+1 for the run, status draft then separately updated to frozen, variant `team`; earlier versions never touched); stores `content` (HTML), `graph_snapshot` (JSON), `generated_on`; logs an `export` interaction. Returns `{report_sys_id, version, run_sys_id, number, sections[ids]}`.
- **Sections** (SECTIONS, 10): cover, summary (Executive summary), improvements (Top improvements, cap 5), graph (Code graph), artefacts (Analysis by artefact), triggers (Trigger points), not_followed (Not followed), runtime (Runtime evidence, cap 15), comparison (Comparison with baseline, removed cap 50), method (Method notes). The ATF Report test description says "9 sections" while the code has 10 - treat the code as current (inferred: comparison was added later).
- **graph_snapshot** (JSON): `run, run_number, request, report_version, reason, generated_on, stats{artefacts, functions, jumps, trigger_points, triggered_brs, findings_by_severity}, nodes[{id, kind (artefact type), label, artefact, function, severity, node_type}], edges[{from, to, kind, seq, line, link_type}], mermaid, nodes_capped?, edges_capped?`. Mermaid is `flowchart TD`, one line per edge `n<i> -->|#seq kind| n<j>`, labels sanitised, no code.
- **Meta in report data**: app_name, request_number, run_number, application, artefact_type/name, entry_points, mode, status, truncated_reason, generated_on, rulebook_version, log window, version, reason, `diagram_url` (`/x_snc_code_graph_h_diagram.do?...`), limits (max_depth, max_nodes, max_run_seconds, profile).
- **Exports**: `exportMarkdown(reportSysId)` attaches `<base>.md` (same 10 sections, Mermaid in a fenced block, code in backtick spans) and logs an interaction; `exportPdf(reportSysId)` uses `sn_pdfgeneratorutils.PDFGenerationAPI.convertToPDF` and attaches `<base>.pdf`, or returns `{ok:false, data:{skipped:true}}` with "PDF export is not available on this instance (details logged)."; DOCX is refused (per ATF test). `getLatest(requestSysId)` returns `{report_sys_id, version, generated_on, attachments[{file_name, sys_id, content_type}]}` for the latest frozen report.
- All methods return `{ok, message, data}`; reports are reachable only through server-side calls (CGHPAgentTools and so on) - no REST route exists. A Lux front end that needs to trigger reports needs a new endpoint (gap).

## 8. ATF

**sys_atf_test (14)**, all active, confirmed:
1. Graph test: verifies getGraph (ids, counts, entry node, internal edges, query-in-loop trigger, PERF-QUERY-IN-LOOP finding, hot path, no raw source); foreign-team request and run refused (S2).
2. Baseline test: prior-analysis offer, foreign baseline refusal, comparison (resolved, changed, unchanged findings), baseline change after start refused.
3. Log correlation test: correlateLogs with elevated log metrics off/on, 30-day window max, evidence stored without samples, interactions traced.
4. Step-through test: pause before cross jump, Skip and Continue behaviour, partial run, interactions.
5. Decision test: lead-only ignore with reason, team decision applied to next request.
6. Engine correctness test: depth/node limits, truncation, nested function attribution, state guard business rule.
7. Hardening test: code fragment sanitising and 200-char cap, engine output and interactions immutable.
8. Agent tool layer test: guided CGHPAgentTools sequence with rule refusals (R2, R7).
9. Rulebook quick test: entry-point "all" blocked, max_depth clamped to 6, start gate, blocked attempts traced.
10. Security regression test: team isolation, tamper guards, no_access nodes, viewer cannot drive analyses.
11. Report test: frozen v1 and v2, sections, Markdown and PDF exports, docx refused.
12. Extension test: R6 boundary extensions, user-added nodes/edges in the graph, cap of 2.
13. Engine fixture test: reachability, jumps, trigger points and BR counts, per-rule findings.
14. Parser unit test: CGHPParser edge cases (regex, templates, arrow functions, Object.extendsObject).
No test exercises the UI page or the REST endpoint over HTTP (inferred from descriptions; only getGraph is tested directly).

**sys_atf_schedule (2)** - confirmed: two records, both named "CICD adhoc schedule" (sys_ids 095ab4513bb49b90b9b4272a85e45a9a, 2edb34193bb49b90b9b4272a85e45a21); likely created by the CI/CD pipeline (inferred).

## 9. sys_wizard_answer and sys_metadata_delete

- **sys_wizard_answer (1)** - confirmed: Answer "Analysis Request", question "Task" (a0f89235086003100a22e9371c04a48a), target `x_snc_code_graph_h_request.do`, order 100, active, no roles. Task-type creation wizard entry (inferred: shows the request as a Task type).
- **sys_metadata_delete (17)** - confirmed: deleted application files. They are **test fixtures and scaffolding, not earlier UI attempts**: fixture Script Includes (CGHPFixtureA/B, CGHPSecFixtureA, CGHPReportFixture, CGHPLogFixture), fixture Business Rules (before/after/async update, before insert), a fixture Script Action "CGHP Sec Fixture Action" and its event `x_snc_code_graph_h.secfixture`, 4 ATF "Record Insert" test steps, a Restricted Caller Access privilege for the app scope, and an `sn_aia_team_member` record. No deleted UI page, module or UI action. Dates 2026-11-24 to 2026-11-26.

## Gaps and risks for the Lux front end
- No graph library to reuse: layout, routing, pan and zoom, and shapes are in `src/client/diagram/*` (recoverable from the source map). Match the behaviours listed in section 2.
- Capped payload (200 nodes, 400 edges, 200 findings, 25 BRs per trigger): the API has no paging or filter parameters.
- No REST routes for reports, report export, request creation, or run control; those run only through server script includes.
- No direct menu entry to the diagram; reachable only from record UI actions.
- Roles of the three UI actions, the trigger form tail, the related list entries, and sys_user_role grants were not read.
- `hidden_note` type mismatch (boolean in API vs text in viewer) and the 9 vs 10 report sections discrepancy are noted above.
