# Code Graph Health Scan Proto 1 - server-side logic (x_snc_code_graph_h)

Source: read-only queries on the connected instance. Labels: **[C]** confirmed (record read), **[I]** inferred. Release family of the instance was not queried (uncertain).
Records read: `sys_script_include` (CGHPEngine, CGHPParser, CGHPRulebook, CGHPSettings, CGHPBaseline, CGHPLogCorrelator, CGHPConstants, plus CGHPAgentTools for entry points), `sys_script` (4 BRs), `sys_properties`, `x_snc_code_graph_h_rule`, `sys_ws_operation`, `sysauto_script`, `sysevent_register`.

## 1. Execution model (what a UI must know first)

- All 14 script includes are `access=package_private`, `client_callable=false` [C: sys_script_include list]. A browser cannot call them with GlideAjax. Other scope SIs: CGHPSecurity, CGHPGraphService, CGHPAgentTools, CGHPReportBuilder, CGHPAgentFixture, CGHPCorrFixA, CGHPGraphFixture.
- The analysis is **synchronous and inline**. `CGHPAgentTools.startAnalysis` calls `new CGHPEngine().start(reqId)` in the same transaction ("Option A: the engine runs inline") [C: CGHPAgentTools.startAnalysis]. There is no event, no sys_trigger job, no queue. `sysevent_register` for the scope: 0 records [C]. `sysauto_script`: only 2 "CICD adhoc schedule" on-demand records, not analysis jobs [C]. `sys_trigger` and Flow Designer were not queried [uncertain].
- Pause/resume is the only "async" element: in `step_through` (and extension pauses in `narrated`) the call returns early with `pending_decision`; the state is persisted in `run.crawl_state`, and the next call (`resume` / `decideExtension`) continues [C: CGHPEngine.start/_pause/resume].
- The 4 business rules (all `before`, active) do **not** call the engine [C: sys_script]:
  1. **CGHP Request Defaults And Rate Limit** (insert, request): rate limit (`checkRateLimit`), default `assignment_group` from the active `x_snc_code_graph_h_app_team`, stamps `rulebook_version`, forces `analysis_status=draft` (info message "New analysis requests always start in Draft."), clamps `max_depth`/`max_nodes` to ceiling (R7).
  2. **CGHP Request Rulebook Guard** (update, request): a) lock `artefact`, `artefact_table`, `artefact_type`, `application` once not draft (MSG-LOCK); b) status transition check (MSG-STATE / MSG-STATE-ENGINE); c) R7 clamp with info message; d) start gate `validateStart` on draft -> not draft (or state 1 -> 2 while draft); on success writes `settings_snapshot`, `rulebook_version`, logs interaction `settings_snapshot`, sets `analysis_status=running`; on failure aborts with error messages and `rule_violation_blocked` interaction.
  3. **CGHP Entry Point Rulebook** (insert/update, entry_point): `validateEntryPoint`; aborts with error messages.
  4. **CGHP Request State Sync** (insert/update, request): maps `analysis_status` to task `state`: draft=1, running=2, awaiting_user=-5, completed/partial/truncated=3, cancelled=4.
- Consequence for a front end [I]: setting `analysis_status=running` through the Table API passes the start gate but does **not** start the crawl. The crawl starts only from `CGHPEngine.start` (via CGHPAgentTools.startAnalysis). No client-callable or REST entry point for it exists in the scope; only one Scripted REST operation exists (see section 8). The Lux app needs a new server entry point (Scripted REST or client-callable SI wrapper) that calls CGHPAgentTools or CGHPEngine. Not built yet; flag for the owner.

## 2. Return envelopes

- Engine, Baseline, LogCorrelator, Rulebook-style: `{ ok: boolean, message: string, data: object }` via `_env(ok, message, data)` [C: CGHPEngine._env]. Never throws.
- CGHPAgentTools (the layer that fits a UI best): `{ ok, message_id, message, data, next_actions: [{id, label}] }` [C: CGHPAgentTools._envelope]. Failures from exceptions: `Something went wrong. Details were logged.` (details only in system log).
- Rule error object: `{ rule, message_id, message }` (+ `engine_only` for transitions) [C: CGHPRulebook.error/checkTransition].
- REST graph: HTTP 200 with `result.data` raw, or `{ error: "<text>" }` [C: sys_ws_operation script].

## 3. CGHPEngine (public methods)

| Method | Signature | Behaviour |
|---|---|---|
| `run` | `(requestSysId)` | Alias of `start` with `{noPause:true}`: crawls to completion, no pauses of any kind [C] |
| `start` | `(requestSysId, opts?)` | Request must have `analysis_status=running`, else `Request must be started first` (data `{analysis_status}`); unknown id: `Request not found.`. Creates run, seeds entry points, crawls. `step_through` pauses before each cross-artefact jump; boundary/unresolved extension pauses unless `noPause` [C] |
| `resume` | `(runSysId, decision, requestSysId?)` | decision `continue`/`skip`/`stop`. Errors: `Decision must be continue, skip or stop.` (data.options), `Run not found.`, `This analysis run does not belong to the request.`, `No pending decision`, `Stale or invalid decision: the pending decision is a <kind> reference - decide it with add, assert or skip.` [C] |
| `decideExtension` | `(runSysId, decision, target?, requestSysId?)` | decision `add` (boundary only), `assert` (unresolved only, needs target), `skip` (both). Errors: `Decision must be add, assert or skip.`, `No pending extension decision`, `Stale or invalid decision: this <kind> reference allows add or skip. / assert (provide target) or skip.`, `Provide one Script Include name, optionally with one method.` (bulk words all/*/any/every refused), `Script Include not found.`, `Function not found in <name>.` [C] |
| `getResults` | `(runSysId, requestSysId?)` | Read-only result summary, see section 7 [C] |
| `describeRun` | `(runSysId)` | Counts by node type, jump kind/status, severity, rule [C] |
| `saveRequestFields` | `(requestSysId, fields)` | Boolean. Engine-write path; only `findings_confirmed, findings_high, findings_medium, findings_low, log_window_days, baseline_run` [C] |
| static `CGHPEngine.describeRun(runSysId)` | | convenience [C] |

Failure: any exception -> `_markFailed`: run `status=stopped`, request `analysis_status=partial`, interaction `hard_stop` rule `ENGINE`, returns `{ok:false, message:'The analysis stopped because of an internal error. Details were logged.', data:{run_sys_id?}}` [C].

Success data of `start/resume/decideExtension` (`_callData`): `run_sys_id, run_number, status, truncated_reason, counts{nodes,jumps,triggers,triggered_brs,findings_by_severity{high,medium,low,info}}, analysis_status, pending_decision|null, announcements[] (cap 40), report?{report_sys_id,version}` [C].

`pending_decision` shapes [C: _pause/_extPublic]:
- cross jump: `{type:'cross', jump_sys_id, sequence, from, to, code, options:['continue','skip','stop']}`
- extension: `{type:'extension', kind:'boundary'|'unresolved', jump, jump_sys_id, node, sequence, target, to, from, code, options:[{id,label}], used, cap}`; boundary options add/skip, unresolved options assert/skip.
Messages: `Paused before jump #N: <from> L<line> -> <to>. Continue, skip or stop?`; `Paused at boundary reference #N: <label> is outside the application. Add it (x of cap extensions) or skip?`; `Paused at unresolved reference #N: <label>. Provide the target Script Include (Name or Name.method) or skip?`.
Final message: `Analysis complete|partial (stopped by you)|partial (some jumps skipped by you)|truncated (<reason>): N findings (H high), N nodes, N jumps, N trigger points.`

Limits and budgets (effective = property ceilings, request may only lower depth/nodes) [C: CGHPSettings, sys_properties]:
- `max_depth` 1-10, instance 6; `max_nodes` 5-150, instance 50 (only analysed nodes count; leaf nodes free); `max_run_seconds` 30-900, instance 300 (working time, user wait excluded); `max_boundary_extensions` 0-10, instance 3; `max_runs_per_request` 1-10, instance 5; `max_entry_points` 1-5, 3; `max_functions_per_si` 1-5, 3; `max_requests_per_user_app_day` 1-50, 10; `suggestion_list_size` 1-10, 5.
- Hard stops write `truncated_reason`: `max_nodes`, `max_seconds`, `user_stop`; announcement `stop - <reason> reached (v / limit) - results are truncated`. Extension cap announcement: `Extension limit reached (x of cap, x_snc_code_graph_h.limits.max_boundary_extensions): remaining boundary and unresolved references are recorded, not followed.` Depth: branch cut and logged once (`_depthSkip`) [C].
- Result caps: `RESULT_CAPS {findings:5, triggers:10, not_followed:10, jump_log:30, brs:8}`; runtime items cap 15; finding read cap 500; `code` fields comment-stripped, redacted, 200 chars [C].

## 4. Pipeline end to end [C unless marked]

1. **Request**: insert on `x_snc_code_graph_h_request` (Draft). AgentTools.startRequest requires role `analyst`; reads artefact with GlideRecordSecure; artefact scope must equal application (MSG-SCOPE); rate limit; inserts; logs interactions `select_app`, `select_artefact`; returns last 3 finished requests on the same artefact as `history`.
2. **Entry points**: rows in `x_snc_code_graph_h_entry_point` (`field_name`, `function_name`, `ep_order`, `language`, `role`). Scripted fields only (dictionary types script, script_plain, script_server, script_client, condition_string, conditions). Script Includes need a named function (`initialize` added automatically). Max entry points and functions per SI per settings; no duplicates.
3. **Review / start gate**: `getReviewSummary` returns `readiness {ok, errors[]}`; `validateStart` checks artefact (R1), entry points (R2/R3), R7 refusals, runs per request (MSG-RUNS).
4. **Start**: `startAnalysis(requestSysId, mode)`; mode must be in effective `allowed_modes` else `Mode "<m>" is not allowed. Allowed modes: ...`; only Draft starts (`Only Draft requests can be started (current status: <s>).`). Sets `mode`, `analysis_status=running` (guard BR snapshots settings), then runs engine inline.
5. **Crawl** (BFS worklist from entry points): each item: artefact metadata, GlideRecordSecure read (no read access -> node `no_access`), parser IR (CGHPParser), slice per function, trigger detection (DB ops -> active business rules of the table, metadata only, never analysed: R5), rules, then reference resolution (Script Include calls, GlideAjax, events -> script actions). Node types seen: `analysed, boundary, unresolved, external, skipped_by_user, no_access`. Cross-scope targets are boundary leaves; unresolved/dynamic calls are unresolved leaves.
6. **Findings**: six static rules (section 6) plus runtime-only; one finding per `finding_key` per run (`rule|artefact|fn|normalised snippet`, 200 chars); severity from catalogue override else built-in; `runtime_status` starts `not_observed`.
7. **Finish** (`_finish`): run `status` = `complete | partial | truncated` (`stopped` on error), `phase=finalising`, clears `crawl_state`/`pending_decision`; request `analysis_status` = `completed | partial | truncated`; writes `findings_high/medium/low`, `latest_run`; then `_applyBaseline` and `_generateReport` (CGHPReportBuilder.generate, frozen version, never breaks the run). Status `partial` = user stop or any user skip; `truncated` = budget hard stop.
8. **After**: `correlateLogs`, `setBaseline`, `decideFinding`, report export (below).

## 5. State and polling fields

Request (`x_snc_code_graph_h_request`) [C]: `analysis_status` = `draft | running | awaiting_user | completed | partial | truncated | cancelled`; `state` (task) per BR 4; `mode` (`narrated | step_through`); `latest_run`; `baseline_run`; `findings_high/medium/low/confirmed`; `blocked_attempts`; `max_depth`, `max_nodes`; `settings_snapshot`; `rulebook_version`; `log_window_days`; `number`; `assignment_group`, `opened_by`, `assigned_to`.
Allowed transitions: users `draft -> running|cancelled`, `running -> cancelled`, `awaiting_user -> cancelled`; engine adds `running -> awaiting_user|completed|partial|truncated`, `awaiting_user -> running|partial|completed|truncated`. Final states never change. Errors `Invalid status change.` / `This status can only be set by the analysis engine.` [C: CGHPRulebook.checkTransition].
Run (`x_snc_code_graph_h_run`) [C]: `status` (`running | awaiting_user? | complete | partial | truncated | stopped`; `awaiting_user` appears in `phase`, `status` is `running` while paused - inferred from `_pause`, which sets `phase=awaiting_user` and request `analysis_status=awaiting_user`), `phase` (`crawling | awaiting_user | finalising`), `progress` (text, <=250 chars, e.g. `12 nodes, paused before jump #3`), `node_count`, `jump_count`, `trigger_count`, `working_seconds`, `pending_decision` (JSON), `announcement_cursor`, `truncated_reason`, `started_at`, `ended_at`, `run_number`, `log_window_start/end`, `baseline_run`.
Since the call is synchronous, a UI sees these only (a) in the call response, (b) after a pause, (c) by reading the records from another request during the call [I]. Live progress while crawling is **not** written between pauses (`node_count` etc. are written at pause/finish) [I from _crawl/_pause/_finish].
Poll candidate: `GET table/x_snc_code_graph_h_request/<id>` fields `analysis_status, latest_run`, then run fields `status, phase, progress, pending_decision`.

## 6. Rules

Static performance rules (`x_snc_code_graph_h_rule`, 7 records, all active) [C]:

| rule_id | Severity | Meaning |
|---|---|---|
| PERF-QUERY-IN-LOOP | high | GlideRecord query()/get() inside a loop; fix: one IN query or GlideAggregate (certain) |
| PERF-DML-IN-LOOP | high | insert/update/delete inside a loop while BRs not suppressed; impact text adds number of sync/async BRs on the table (certain) |
| PERF-ROWCOUNT | medium | getRowCount() used to count; use GlideAggregate COUNT (certain) |
| PERF-UNBOUNDED | medium | query() with no filter and no setLimit (confidence `likely`) |
| PERF-LOG-HOTPATH | low | gs.log/info/print/debug/warn/error inside a loop (certain) |
| PERF-GETXMLWAIT | high | GlideAjax getXMLWait() blocks the browser (certain) |
| PERF-RUNTIME-ONLY | medium | Added by log correlation: node with Slow Scripts avg >= 1000 ms and no static finding (confidence `likely`, `runtime_status=runtime_only`) |

The 6 static rules also exist built into CGHPEngine.RULES (problem, impact, improvement, suggested_code); catalogue may override `default_severity`, `improvement_template`, and `active=false` suppresses the rule [C]. Finding fields exposed: `finding_sys_id, severity, rule_id, artefact_name, function_name, line, problem, improvement, code, runtime_status, diff_status, decision{decision,reason,decided_by}`.

R-rules (rulebook policy), meaning as evidenced in code:
- **R1** [C]: every analysis starts from one specific, readable artefact of the declared type and application scope. Messages: `Every analysis starts from one specific artefact.` (+ detail: `Select the artefact table and the artefact.`, `Artefact type and artefact table do not match (expected X).`, `The artefact does not exist or you cannot read it.`); `The artefact must belong to the selected application.` (MSG-SCOPE).
- **R2** [C]: named functions only, no "all functions", max `max_functions_per_si`. `Pick up to {cap} named functions. "All functions" is not allowed.` + details (`A function name is required for Script Includes.`, `"x" is not a valid function name.`, `"initialize" is added automatically.`, `Function "x" was not found in the Script Include.`, `Select at least one named function.`).
- **R3** [C]: explicit scripted-field entry points, capped, no duplicates, locked after Draft. `Entry points must be explicit scripted fields (or named functions) of the selected artefact.` + `Field name is required.`, `"f" is not a scripted field of <table>.`, `Field "f" is empty on the artefact.`, `Maximum entry points: N.`, `This entry point already exists on the request.`, `Add at least one entry point.`, `The entry point must belong to an analysis request.`; lock: `Entry points and artefact are locked once the request leaves Draft.` (MSG-LOCK).
- **R4**: not defined in any script I read (no code reference) [uncertain]. Not found.
- **R5** [C]: triggered business rules are listed (metadata), not analysed. `Triggered Business Rules are listed, not analysed.`
- **R6** [C]: references outside the app (boundary) or unresolved are added/asserted one at a time, capped by `max_boundary_extensions`. `I add references one at a time.` (MSG-R6 text in MESSAGES; engine also uses `Extensions are added one at a time.` in AgentTools for bulk).
- **R7** [C]: limits only stricter than property ceilings; clamped with info message `Limits can only be made stricter. Ceiling: {value} ({property}).`; settings snapshot at start.
- **R8**: not defined in any script I read [uncertain]. Not found.
- **R9** [C]: runtime log correlation, bounded to the graph, metrics only. Window error: `The log window can only be made stricter. Ceiling: <n> days (x_snc_code_graph_h.logs.max_window_days).` (message_id MSG-R9).
- **R10** [C by code comments]: "code is data" - analysed source only in fields named `code`, comment-stripped, redacted, capped at 200 chars; prose fields never carry source.
- **R11** [C by comment "trace (R11)"]: every decision, pause, block, and read is traced as an `x_snc_code_graph_h_interaction` record (type, step s1_app..s6_results, rule, payload, agent_message, actor, sequence).
- Non-R codes: `RATE` `Daily limit for this application reached ({n}).`; `RUNS` `Maximum runs for this request reached ({n}).`; `STATE`; `S2` access (`MSG-S2`); `DECISION` (`MSG-DECISION`); `ENGINE` [C].
Interaction types seen: `select_app, select_artefact, confirm_scope, choose_mode, settings_snapshot, config_warning, pause, jump_decision, boundary_decision, unresolved_assertion, hard_stop, rule_violation_blocked, log_window, elevated_log_read, reuse_offer, export` [C].

## 7. CGHPAgentTools - UI-shaped operations (not client-callable) [C]

All return the AgentTools envelope. Role checks: `x_snc_code_graph_h.viewer` (listing), `analyst` (create), driver = admin, lead, or analyst who is `opened_by`/`assigned_to` (`_canDrive`, else rule S2 `MSG-S2`).

| Method | Notes |
|---|---|
| `listApplications(search, page)` | 20 per page; data `{apps[{sys_id,name,scope,recent,counts}], page, has_more, total, capped}`; viewer role, else `You need a Code Graph Health Scan role to use this agent.` |
| `listArtefacts(appSysId, type, search, page)` | 20 per page; data `{type, table, page, items[], has_more}` |
| `startRequest(appSysId, type, artefactSysId, shortDescription)` | data `{request_sys_id, number, history[]}`; supported types: business_rule, script_include, ui_action, script_action, client_script (scheduled_job excluded) |
| `listEntryPoints(requestSysId)` | data `{artefact_type, fields, functions (cap 30), functions_truncated, hidden_fields, selected, caps{max_entry_points,max_functions_per_si}}` |
| `setEntryPoint(requestSysId, fieldName, functionName)`, `removeEntryPoint(requestSysId, entryPointSysId)` | R2 bulk refusal `... Pick named functions one at a time.` |
| `getReviewSummary(requestSysId)` | data `{request, entry_points, settings{values,allowed_modes,profile,warnings,refused}, readiness{ok,errors}}` |
| `setRequestLimits(requestSysId, maxDepth, maxNodes)` | Draft only; `must be a positive whole number.`; above ceiling -> R7 message; `Provide max_depth and/or max_nodes.` |
| `startAnalysis(requestSysId, mode)` | sync, see section 4; data `{request_sys_id, number, mode, analysis_status, run_sys_id, status, truncated_reason, counts, announcements, pending_decision, report?, diagram_link?}` |
| `decideJump(requestSysId, decision)` | `No pending decision`; extension pause answered only by decideExtension |
| `decideExtension(requestSysId, decision, target)` | add / skip / assert |
| `getResults(requestSysId)` | wraps engine getResults |
| `correlateLogs(requestSysId, windowDays)` | `windowDays` number or `skip`; data `{skipped, max_window_days, run_sys_id, window_days, window_start, window_end, elevated, sources[], evidence_count, findings_confirmed, findings_not_observed, runtime_only_added, report?}` |
| `getReport`, `exportReport(requestSysId, format)` | format `markdown`/`pdf`; PDF may be `skipped`; data links to report, request, diagram (`/x_snc_code_graph_h_diagram.do`) |
| `getPriorAnalyses`, `setBaseline(requestSysId, runSysId)` | baseline reuse |
| `decideFinding(requestSysId, findingSysId, decision, reason)` | decisions `accepted | ignored | fixed`; one finding per call; `ignored` needs reason; lead/admin (lead must be member of the request team); finding must belong to latest run; creates `x_snc_code_graph_h_decision` (active) |
| `getMyRequests()` | cap 10 open requests; `pending_jump` text when awaiting_user |
| `cancelRequest(requestSysId, reason)` | not allowed on completed/partial/truncated/cancelled: `Request is already <s> and cannot be cancelled.` |

`getResults` data [C]: `run_sys_id, request_number, artefact, mode, status, analysis_status, truncated_reason, counts{nodes,jumps,triggers,triggered_brs,findings,findings_confirmed,findings_not_observed,findings_runtime_only,extensions_used,extensions_cap}, top_findings[5], findings_total_by_severity, trigger_points[10]{artefact_name,function_name,line,operation,table,in_loop,suppressed,brs[8]{name,when,order,likelihood}}, not_followed[10]{type,name,reason,decision,code?}, jump_log[30]{text,code}, runtime_evidence, comparison`. Message: `Run <n> (<status>): N findings (H high), N trigger points, N nodes.` Errors: `Run not found.`, `This analysis run does not belong to the request.`, `The results could not be collected. Details were logged.`. Not-followed reasons: boundary `outside the application - not analysed`, unresolved `could not be resolved - not followed`, external `external call - not followed`, skipped_by_user `skipped by you - not analysed`, no_access `no read access - not analysed`.
`runtime_evidence`: `{correlated, skipped, window_days, window_start, window_end, elevated, sources[{source,label,status,matches,reason?}], items[<=15]{target,source,confidence,avg_ms,max_ms,br_time_ms,sql_time_ms,hit_count,br_count,error_count}, findings_confirmed, findings_not_observed, findings_runtime_only}`.

## 8. CGHPBaseline [C]

Public methods, envelope `{ok,message,data}`, errors return `The baseline comparison could not be completed. Details were logged.`; `Request not found.` when not visible (CGHPSecurity.canSeeRequest).
- `findCandidate(requestSysId)`: latest finished run of a comparable request (same team via assignment_group, else same opener; same artefact and same entry points; age <= `reuse.baseline_max_age_days`, 1-365, instance default 90 per safeDefault; visible; not the current run); scan cap 100. Messages: `Earlier comparable analysis found.`, `No earlier comparable analysis.`, `Baseline comparison is turned off (x_snc_code_graph_h.reuse.enabled).`
- `setBaseline(requestSysId, runSysId)`: empty runSysId clears (`Baseline cleared.`); refusal `This run cannot be used as a baseline: <reason>.` (reasons: the run is not finished, it is the current analysis run, it belongs to another team, it analysed another artefact, it is older than N days, it used other entry points, it is not visible to you). Success `Baseline set.` with data `{run_sys_id, request_number, run_number, ended_at, findings{high,medium,low}, age_days}`.
- `compare(requestSysId)`: latest vs baseline run; writes `finding.diff_status` (`new | changed | unchanged`; `resolved` and `not_compared` counted; removed list cap 50) and `run.baseline_run`. Data `{compared, baseline, counts{new,resolved,changed,unchanged,not_compared}, removed, warnings}`. Warnings e.g. `Different rulebook version (baseline X, current Y): rule changes can show up as new or resolved findings.`; no-op messages `No baseline to compare with.`, `The baseline is the current run.`. Called automatically by `_finish` when `baseline_run` is set.
- `applyDecisions(requestSysId)`: links latest-run findings to the team's newest active decision per `finding_key` (scan cap 5000); data `{counts{accepted,ignored,fixed}, reopened[<=50]}`; `fixed` decisions that reappear are listed as reopened. Ignored findings sort last in results.
- `getComparison(requestSysId, runSysId?)`: read-only, adds `decisions` counts; `No comparison.` / `The baseline analysis is not available.` -> `{compared:false}`.

## 9. CGHPLogCorrelator [C]

`correlate(requestSysId, windowDays)` -> `{ok,message,data}`; never throws; generic error `Log correlation stopped because of an internal error. Details were logged.`
Preconditions: request visible (`You do not have access to this analysis request.`), latest run finished (`Run the analysis first.`), `logs.enabled` (`Log correlation is turned off (x_snc_code_graph_h.logs.enabled).`), window 1..`logs.max_window_days` (1-90, instance 30), `windowDays` NaN -> max; over max -> R9 block with data `{window_days, max_window_days}`.
Flow: reset previous evidence and runtime-only findings of the run -> load graph (analysed nodes, trigger points with target table, external nodes) -> adapters in order: `sys_script_pattern` (Slow Scripts), `syslog_app_scope` (App Log Entries), `sys_query_pattern` (Slow Queries), `syslog_transaction` (Transactions, via global bridge `global.CGHPTxnMetrics`, not shipped with the app), `sys_outbound_http_log` (Outbound HTTP); `sysevent` and `syslog_cancellation` always `skipped` with `not available in Proto 1` -> write `x_snc_code_graph_h_evidence` rows -> set finding `runtime_status=confirmed` where qualifying evidence (confidence exact/strong/likely and hit_count>0 or error_count>0) -> add PERF-RUNTIME-ONLY findings -> set `run.log_window_start/end` -> `saveRequestFields(findings_confirmed, findings_high/medium/low, log_window_days)` -> interactions `elevated_log_read` (only if elevated and a source used) and `log_window` -> new frozen report.
Source status: `used | skipped` with `reason`: `not listed in x_snc_code_graph_h.logs.sources`, `not available on this instance`, `no read access (elevated log metrics are off)`, `access not granted (cross-scope / restricted caller access)`, `could not be read (details logged)`. Summary: `Log correlation over the last N days: N evidence records from N source(s); N findings confirmed, N not observed, N runtime-only finding(s) added.` (+ ` No log source could be read.`).
Caps: `ROW_CAP 200`, `TXN_ROW_CAP 500`, `IN_CHUNK 100`, runtime-only threshold 1000 ms. Metrics only; no log text, SQL, URLs, or stack traces stored. Instance value `security.elevated_log_metrics=true` [C: sys_properties], so reads use elevated access and are traced.

## 10. CGHPSettings [C]

`getEffective(requestGr?) -> {values, warnings[], refused[]}`; `snapshot(requestGr)` -> JSON string `{rulebook_version, profile, values, refused, warnings, resolved_at}`; `getRulebookVersion()` (instance `1.0`); `propertyName(key)`. Values clamped to min/max; invalid -> safe default plus warning `{property, raw, used, reason: missing|invalid_type|out_of_range|invalid_choice}`; `refused[]` `{field, requested, ceiling, property}`.
Profiles: `strict` (narrated not allowed, checkpoint 5), `balanced` (narrated allowed, checkpoint 10; instance value), `light` (checkpoint 20), `custom`. `allowed_modes` = `stops.allowed_modes` minus `narrated` when profile disallows; empty -> `step_through`. Properties marked "Not active in Proto 1": `stops.checkpoint_every_n_jumps`, `stops.pause_on_loop_trigger`, `stops.pause_on_high_finding`, `reuse.suggest_prior_assertions/extensions`, `retention.*`, `security.cross_team_summary`, `logs.max_sample_rows` [C: property descriptions]. Fixed stops (not configurable): boundary, unresolved, limit. Instance values read: all defaults above, profile `balanced`, `reuse.enabled=true`. Note the property description for `stops.profile` says default balanced, code safe default `strict` when missing [C].

## 11. CGHPParser [C]

Pure, no DB access. Public: `parse(script, language?='server'|'client')` -> IR (`language, source, lines, line_count, functions, db_ops, references, patterns, glide_vars ...`), `listFunctions(script)` -> `[{name, line_start, line_end, owner}]` (the single lister also used by R2 and AgentTools), `sliceFor(ir, fn)`, `filterToRange`, `sliceText`, `hasFunction(ir, name)`, `inLoop(ir, line)`, `lineText(ir, line)`, `fingerprint(text)` (SHA-256 via GlideDigest else 32-bit hash). Heuristic (not a full JS parser): db op map insert, update, deleteRecord, query, get, updateMultiple, deleteMultiple, getRowCount; pattern kinds `log_call`, `getxmlwait`. No error envelope; returns structures.

## 12. CGHPRulebook [C]

`error(rule, messageId, params?, detail?)`, `format(id, params)`, `checkTransition(from, to, isEngine)`, `validateArtefact(requestGr)`, `validateEntryPoint(epGr, requestGr, isNew, opts?)`, `validateStart(requestGr)` -> `{ok, errors[], snapshot|null, warnings[]}`, `checkRateLimit(userId, appId)` -> error or null (counts requests created today by `opened_by` and application), `logInteraction(requestId, type, step, rule, payload, message)` -> sys_id, `logBlocked(requestId, error, attempt, opts?)` (increments `blocked_attempts`; without request id only `gs.warn`), `logConfigWarnings`, `getScriptFields(table)`, `functionExists(script, name)`; statics `CGHPRulebook.setEngineWrite(on)` / `isEngineWrite()` (flag in class and session client data `x_snc_code_graph_h.engine_write`, reset in finally). `RULEBOOK_VERSION` from settings. Messages table MESSAGES: MSG-R1, R2, R3, R5, R6, R7, RATE, RUNS, LOCK, SCOPE, STATE, STATE-ENGINE (texts above).

## 13. CGHPConstants [C]

`TABLES` short key -> table: request, entry_point, interaction, run, node, jump, trigger, trig_br, finding, evidence, rule, app_team, decision, report (all `x_snc_code_graph_h_<key>`). `ARTEFACT_TABLES`: business_rule=sys_script, script_include=sys_script_include, ui_action=sys_ui_action, script_action=sysevent_script_action, scheduled_job=sysauto_script, client_script=sys_script_client. `SUPPORTED_AGENT_TYPES`: business_rule, script_include, ui_action, script_action, client_script. No methods.

## 14. REST [C: sys_ws_operation]

Only one: `GET /api/x_snc_code_graph_h/graph/request/{request_sys_id}?run=<sys_id>` ("Get request graph"). Role `x_snc_code_graph_h.viewer`. Errors: 403 `You do not have access to Code Graph Health Scan graphs.`; 404 `Request not found.` (bad id or reason not_found); 400 `Invalid run parameter.` / run_mismatch; 500 `Something went wrong. Details were logged.`. Body on 200 = `CGHPGraphService.getGraph(...).data` (shape not read) [uncertain].

## Not found

- R4 and R8 definitions: searched CGHPEngine, CGHPAgentTools, CGHPLogCorrelator, CGHPRulebook, interaction choices (sys_choice returned only step values); no definition.
- Interaction `type`/`rule` choice lists and request/run state choice lists: sys_choice returned no rows for those queries.
- CGHPGraphService, CGHPReportBuilder, CGHPSecurity, fixtures: not read.
- sys_trigger, Flow Designer flows, client-callable endpoints outside the scope, ACLs and roles: not queried.
- Remainder of CGHPEngine private reference resolution, CGHPBaseline `_diff` internals, CGHPLogCorrelator adapter bodies: skimmed, not fully read.
