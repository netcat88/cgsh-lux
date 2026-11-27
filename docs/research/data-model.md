# Data model: Code Graph Health Scan Proto 1 (`x_snc_code_graph_h`)

Source: live instance, read-only. Tables read: `sys_db_object`, `sys_dictionary`, `sys_choice`, `sys_number`, the 14 app tables, `task` choices.
Labels: **confirmed** = read from the named instance table. **inferred** = my reading of confirmed data.
Table prefix `x_snc_code_graph_h_` is dropped below. Type "ref" = Reference. Mandatory = M. Max length shown only when not the default (string 40/32 noise omitted).
Display values: `run` shows `run_number` (for example "1"), so every run looks like "1" in reference displays. `request` shows `number` (confirmed, sample data).

## 1. Tables and counts (confirmed: sys_db_object, sn_table_aggregate)

| Table | Label | Extends | Rows |
|---|---|---|---|
| request | Analysis Request | **task** | 12 |
| run | Analysis Run | - | 10 |
| entry_point | Entry Point | - | 11 |
| node | Graph Node | - | 107 |
| jump | Jump | - | 146 |
| finding | Finding | - | 22 |
| decision | Finding Decision | - | **0** |
| rule | Performance Rule | - | 7 |
| trigger | Trigger Point | - | 58 |
| trig_br | Triggered Business Rule | - | 200 |
| evidence | Runtime Evidence | - | 24 |
| report | Report | - | 18 |
| interaction | Interaction | - | 112 |
| app_team | Application Team | - | **0** |

Number prefix (confirmed: sys_number): only `request` has one, `CGHP`, 7 digits (live example `CGHP0001242`). sys_number counter reads "1,000" while live numbers are 12xx; I did not investigate why (uncertain).

## 2. Relationship graph

```
sys_scope (application) --< request (task child, CGHP number)
request --< entry_point            (request, M)
request --< interaction            (request, M; interaction.run optional)
request.follow_up_of -> request    (re-analysis chain)
request.baseline_run / latest_run -> run
request --< run                    (run.request, M)
run.baseline_run -> run            (diff base)
run --< node        (run M)   node.reused_from_run -> run
run --< jump        (run M)   jump.from_node / to_node -> node
run --< trigger     (run M)   trigger.node -> node
trigger --< trig_br (trigger_point M)  trig_br.business_rule -> sys_script
run --< finding     (run M)   finding.node -> node, .trigger_point -> trigger, .rule -> rule, .decision -> decision
run --< evidence    (run M)   evidence.node -> node, .trigger_point -> trigger
run --< report      (run M)
decision: team -> sys_user_group, rule -> rule, key = finding_key (string match to finding.finding_key, no reference)
app_team: team -> sys_user_group, application -> sys_scope
rule: standalone catalogue
```

Confirmed: all references above come from `sys_dictionary`. Inferred: the graph is a call graph. `node` is an analysed artefact or function span (artefact + line_start/line_end); `jump` is a call edge between nodes, with `sequence` and `depth` giving crawl order. One run produces one snapshot graph; nodes are not shared across runs, except `node_type=reused` with `reused_from_run`.
Inferred: `decision` is a user choice that persists across runs. It is keyed by `finding_key` plus `team` and `rule`, not by finding sys_id. `finding.finding_key` has the shape `RULE|<artefact sys_id>|<function or __body__>|<snippet>` (confirmed in sample).
Inferred: `app_team` scopes access by team to an application. It has no data, so the access rule is unknown.

## 3. Fields (confirmed: sys_dictionary; sys_* omitted)

### request (extends task)
Inherited task fields are in use and visible in samples: `number`, `state`, `short_description` (empty in all 12 rows), `opened_at`, `opened_by`, `closed_at`, `closed_by`, `active`, `priority`, `impact`, `urgency`, `approval`, `assigned_to` etc. Own fields:

| Field | Type | Label | M | Ref | Default | Notes |
|---|---|---|---|---|---|---|
| application | ref | Application | | sys_scope | | analysed app |
| artefact | document_id | Artefact | | by artefact_table | | |
| artefact_table | table_name | Artefact Table | | | | max 80 |
| artefact_type | choice | Artefact Type | | | | |
| mode | choice | Mode | | | | null on drafts |
| scope_policy | choice | Scope Policy | | | stay_in_scope | |
| analysis_status | choice | Analysis Status | | | draft | primary UI state |
| log_window_days | integer | Log Window (Days) | | | | sample 7 |
| max_nodes | integer | Max Nodes | | | | |
| max_depth | integer | Max Depth | | | | |
| rulebook_version | string | Rulebook Version | | | | "1.0" |
| settings_snapshot | json | Settings Snapshot | | | | 65000; has `profile`, `values` |
| follow_up_of | ref | Follow-up Of | | request | | |
| baseline_run | ref | Baseline Run | | run | | |
| latest_run | ref | Latest Run | | run | | |
| blocked_attempts | integer | Blocked Attempts | | | 0 | |
| findings_high / findings_medium / findings_low | integer | Findings (High/Medium/Low) | | | 0 | no Info counter |
| findings_confirmed | integer | Findings (Runtime Confirmed) | | | 0 | |

Observed on the instance but not in own dictionary rows I read: `needs_attention` (boolean, value false in all 12 rows). Treat its origin as uncertain (not seen as app-owned or task field).

### run
| Field | Type | Label | M | Ref | Notes |
|---|---|---|---|---|---|
| request | ref | Analysis Request | M | request | |
| run_number | integer | Run Number | | | display value of run |
| status | choice | Status | | | |
| phase | choice | Phase | | | |
| mode | choice | Mode | | | |
| truncated_reason | choice | Truncated Reason | | | |
| baseline_run | ref | Baseline Run | | run | |
| started_at / ended_at | glide_date_time | Started At / Ended At | | | |
| working_seconds | integer | Working Seconds | | | |
| progress | string | Progress | | | max 250, e.g. "7 nodes" |
| node_count / jump_count / trigger_count | integer | counts | | | cached roll-ups |
| log_window_start / log_window_end | glide_date_time | | | | |
| rulebook_version | string | | | | |
| announcement_cursor | integer | Announcement Cursor | | | engine cursor for narration |
| pending_decision | json | Pending Decision | | | 65000; the open question when awaiting user |
| mode_switches | json | Mode Switches | | | 65000 |
| settings_snapshot | json | | | | 65000 |
| crawl_state | json | Crawl State | | | 1000000; engine internal, do not bind to UI |

### entry_point
`request` ref M; `field_name` string M (max 80, e.g. `script`); `function_name` string (200, empty for whole-body); `role` choice; `language` choice; `ep_order` integer.

### node
| Field | Type | Notes |
|---|---|---|
| run | ref run M | |
| node_type | choice | |
| artefact (document_id) + artefact_table (table_name) + artefact_name (string 200) | | what the node is |
| field_name (80), function_name (200) | string | span inside the artefact |
| line_start, line_end, depth | integer | |
| scope | ref sys_scope | scope of the artefact |
| worst_severity | choice | roll-up of findings |
| code_fingerprint | string 128 | SHA-256 hex in sample |
| artefact_updated_on | glide_date_time | |
| reused_from_run | ref run | |

### jump
`run` ref M; `from_node`, `to_node` ref node; `kind`, `link_type`, `decision`, `mode_at_jump`, `reachability`, `status` choices; `sequence`, `line` integer; `call_expression` (1000), `condition_text` (1000) strings.

### finding
| Field | Type | Notes |
|---|---|---|
| run | ref run M | |
| rule | ref rule | |
| node | ref node | |
| trigger_point | ref trigger | runtime link |
| decision | ref decision | empty so far (0 decisions) |
| finding_key | string 200 | stable identity across runs |
| severity, confidence, runtime_status, diff_status | choice | |
| line | integer | |
| snippet | string 1000 | |
| problem, impact, improvement | multi_two_lines 4000 | |
| suggested_code | multi_two_lines 8000 | |

### decision
`team` ref sys_user_group M; `finding_key` string M (200); `rule` ref rule; `decision` choice; `artefact` document_id + `artefact_table`; `decided_by` ref sys_user; `reason` string 1000; `active` boolean default true.

### rule
`rule_id` string M (e.g. `PERF-DML-IN-LOOP`); `name` (200); `description` (4000); `improvement_template` (8000); `category`, `default_severity` choices; `catalogue_version` string; `active` boolean default true.

### trigger
`run` ref M; `node` ref node; `target_table` table_name; `operation` choice; `line` integer; `in_loop` boolean (false); `brs_suppressed` boolean (false); `sync_br_count`, `async_br_count` integer; `parent_tables` string 1000.

### trig_br
`trigger_point` ref trigger M; `business_rule` ref sys_script; `br_table` table_name; `br_order` integer; `when_run`, `likelihood` choices; `condition_text` string 1000.

### evidence
`run` ref M; `node` ref node; `trigger_point` ref trigger; `source_table` table_name (sample `sys_query_pattern`, `syslog_transaction`); `source_record` document_id; `confidence` choice; `window_start`, `window_end` datetime; `hit_count`, `error_count`, `br_count` integer; `avg_ms`, `max_ms`, `br_time_ms`, `sql_time_ms` decimal; `masked_sample` json (65000).

### report
`run` ref M; `variant` choice (default team); `status` choice (default draft); `version` integer; `generated_on` datetime; `content` html (1000000); `graph_snapshot` json (1000000, contains `run`, `run_number`, `request`, `report_v...`).

### interaction
`request` ref M; `run` ref; `actor` ref sys_user; `sequence` integer; `step`, `type` choices; `rule` string (100, e.g. `R9`); `agent_message` multi_two_lines 8000; `payload` json 65000.

### app_team
`team` ref sys_user_group M; `application` ref sys_scope M; `active` boolean default true.

## 4. Choices (confirmed: sys_choice, 145 rows; all active; value = label with spaces)

| Table.field | Values (value = Label) |
|---|---|
| request.analysis_status | draft=Draft(10), running=Running(20), awaiting_user=Awaiting User(30), completed=Completed(40), partial=Partial(50), truncated=Truncated(60), cancelled=Cancelled(70) |
| request.mode | narrated(10), step_through(20) |
| request.scope_policy | stay_in_scope(10), allow_confirmed_boundary(20) |
| request.artefact_type | business_rule(10), script_include(20), ui_action(30), script_action(40), scheduled_job(50), client_script(60) |
| request.state (task, inherited; no override on request) | -5 Pending, 1 Open, 2 Work in Progress, 3 Closed Complete, 4 Closed Incomplete, 7 Closed Skipped (label "Closed Skipped", sequence 5) |
| run.status | running(10), complete(20), partial(30), truncated(40), stopped(50) |
| run.phase | queued(10), crawling(20), awaiting_user(30), rules_path(40), awaiting_logs(50), correlating(60), finalising(70) |
| run.mode | narrated(10), step_through(20) |
| run.truncated_reason | max_depth(10), max_nodes(20), max_seconds(30), user_stop(40) |
| entry_point.role | condition(10), body(20) |
| entry_point.language | server(10), client(20) |
| node.node_type | analysed(10), boundary(20), unresolved(30), skipped_by_user(40), external(50), reused(60), no_access(70) |
| node.worst_severity | high(10), medium(20), low(30), info(40) |
| jump.kind | internal(10), cross(20), boundary(30), unresolved(40), revisit(50) |
| jump.link_type | direct(10), include(20), ajax(30), event(40), flow(50), rest(60) ("REST") |
| jump.decision | auto(10), user_continue(20), user_skip(30), user_add(40), user_asserted(50) |
| jump.mode_at_jump | narrated(10), step_through(20) |
| jump.reachability | definite(10), conditional(20), user_asserted(30) |
| jump.status | analysed(10), skipped(20), pending_user(30) |
| finding.severity | high(10), medium(20), low(30), info(40) |
| finding.confidence | certain(10), likely(20) |
| finding.runtime_status | confirmed(10), not_observed(20), runtime_only(30) |
| finding.diff_status | new(10), resolved(20), changed(30), unchanged(40), not_compared(50) |
| decision.decision | accepted(10), ignored(20), fixed(30) |
| rule.category | local(10), path(20), runtime(30) |
| rule.default_severity | high(10), medium(20), low(30), info(40) |
| trigger.operation | insert(10), update(20), delete(30), query(40), update_multiple(50), delete_multiple(60) |
| trig_br.when_run | before(10), after(20), async(30), display(40) |
| trig_br.likelihood | will_run(10), may_run(20) |
| evidence.confidence | exact(10), strong(20), likely(30), weak(40) |
| report.status | draft(10), frozen(20) |
| report.variant | team(10), admin(20), summary(30) |
| interaction.step | s1_app(10), s2_artefact(20), s3_fields(30), s4_review(40), s5_analysis(50), s6_results(60) (labels "Step N: Name") |
| interaction.type | select_app(10), select_artefact(20), select_fields(30), confirm_scope(40), choose_mode(50), jump_decision(60), mode_switch(70), boundary_decision(80), unresolved_assertion(90), log_window(100), reuse_offer(110), finding_decision(120), export(130), pause(140), hard_stop(150), checkpoint(160), rule_violation_blocked(170), config_warning(180), settings_snapshot(190), elevated_log_read(200) |

Choice sets counted: 33 `sys_choice` field groups across the above (matches the 33 sys_choice_set records you gave; I counted the groups in the table, not the sets table). Inferred: sequence numbers on interaction.step and run.phase define the intended order.

## 5. State lifecycles (inferred from choices and live rows)

**request** has two state fields:
- `state` (task): Open(1) -> Work in Progress(2) -> Closed Complete(3). Live: drafts are `Open`; all 10 analysed requests are `Closed Complete`, including the one with `analysis_status=truncated`.
- `analysis_status` (app): `draft` -> `running` <-> `awaiting_user` -> `completed` | `partial` | `truncated`, or `cancelled`. Live: draft x2, completed x9, truncated x1; running, awaiting_user, partial, cancelled never seen. Mapping `analysis_status` -> `state` is inferred (a business rule not read); the UI should drive off `analysis_status`.
- `interaction.step` s1_app..s6_results is the wizard: app, artefact, fields, review, analysis, results.
- `mode` is null while draft and set (narrated or step_through) before the run.

**run**: `status` running -> complete | partial | truncated | stopped. `phase` is the sub-state: queued -> crawling -> (awaiting_user) -> rules_path -> (awaiting_logs) -> correlating -> finalising. `awaiting_user` and `awaiting_logs` are pauses; `pending_decision` (json) holds the open question. Live: all 10 runs have `phase=finalising`; 9 complete, 1 truncated with `truncated_reason=max_nodes`. `run_number` is 1 on all samples I read; no re-run with a higher number was seen in samples (uncertain for the other rows).

**report**: draft -> frozen (live samples frozen, version 1, variant team). **jump.status**: pending_user -> analysed | skipped.

## 6. Sample records (confirmed, long values truncated)

| Table | Sample |
|---|---|
| request | `CGHP0001242`: state 3 Closed Complete, analysis_status completed, mode narrated, artefact_type ui_action, artefact "UI Action: Close Request" (sys_ui_action), application "Loan Desk Demo", log_window_days 7, scope_policy stay_in_scope, findings high 2 / medium 1 / low 1 / confirmed 1, opened_by Cghp Analyst, latest_run run 1. `CGHP0001243`: same artefact, baseline_run set, latest_run a second run. |
| run | request CGHP0001196: status complete, phase finalising, mode step_through, node_count 1, jump_count 0, trigger_count 2, working_seconds 0, rulebook_version 1.0, started 2026-11-25 14:08:42 (display time). Request CGHP0001154: nodes 7, jumps 8, working_seconds 2. |
| entry_point | request CGHP0001158: field_name script, role body, ep_order 1, language server, function_name listApplications. 7 of 11 rows have a function name. |
| node | analysed, artefact "Script Include: CGHPEngine", function_name `_serialise`, lines 657-679, depth 4, scope "Code Graph Health Scan Proto 1". Another: LoanDeskReports.refreshRequestCounters, lines 51-62, depth 2, scope "Loan Desk Demo". |
| jump | `new LoanDeskUtils().closeRequestItems(current.getUniqueValue())`: kind cross, link_type direct, decision auto, reachability definite, status analysed, mode narrated, sequence 2, from "Close Request" to "LoanDeskUtils". |
| finding | PERF-DML-IN-LOOP, severity high, confidence certain, runtime_status confirmed, line 11, snippet `audit.insert();`, node "Loan closed - audit trail", finding_key `PERF-DML-IN-LOOP\|329f...\|__body__\|audit.insert();`. Second: runtime_status not_observed, snippet `item.update();`, line 22. |
| decision | none (0 rows) |
| rule | `PERF-ROWCOUNT` "getRowCount() used for counting", local, medium. `PERF-GETXMLWAIT` Synchronous GlideAjax, local, high. Others: PERF-QUERY-IN-LOOP (high), PERF-DML-IN-LOOP (high), PERF-UNBOUNDED (medium), PERF-LOG-HOTPATH (low), PERF-RUNTIME-ONLY (runtime, medium). All active, catalogue 1.0. |
| trigger | operation update, line 134, in_loop false, brs_suppressed false, sync 0 / async 0, node LoanDeskUtils. Second: query, line 132. |
| trig_br | when before, likelihood may_run, order 50, br_table task, BR "Task Active State Management", condition `current.state.changes() && ...`. Second: async, order 99, BR "Affected cost center notifications". |
| evidence | source_table sys_query_pattern, confidence likely, hit_count 33,971, avg_ms 0.36, max_ms 0.44, window 2026-11-19 to 2026-11-26. Second: syslog_transaction, hit 13, avg 2,493.92, max 9,935, br_count 4, br_time_ms 16.46, sql_time_ms 485.62. Evidence rows seen link to a trigger_point, not a node (node empty in both). |
| report | variant team, status frozen, version 1, generated_on 2026-11-26 11:33:31 (display), content = inline-styled HTML `<div style=...`, graph_snapshot = JSON with run, run_number, request. |
| interaction | seq 1 type select_app, step s1_app, actor System Administrator, agent_message "Application selected.", payload `{"application":"3ea2...","source":"agent"}`. Seq 2 type log_window, step s6_results, rule R9, message "Log correlation over the last 7 days: 6 evidence records from 5 source(s)...", payload has `window_days`, `sources[]`. |
| app_team | none (0 rows) |

## 7. Surprises and gaps for the UI

1. **Two empty tables**: `decision` and `app_team` have no rows, so a Decision UI and team scoping are untested. `finding.decision` is empty everywhere.
2. **request is a Task child**: list and form need `number`, task `state`, and `analysis_status`. `short_description` is empty in all 12 rows, so show artefact_name or the artefact display instead.
3. **Run reference displays as "1"**: do not rely on reference display for runs; build a label from request number plus run_number.
4. **Live data has only the happy path**: no row in `running`, `awaiting_user`, `partial`, `cancelled`, `stopped`, or with `pending_decision` set. The shapes of `pending_decision`, `mode_switches` and `crawl_state` JSON are not documented here (not read). Mock them or inspect later.
5. **Large fields**: `report.content` (HTML) and `graph_snapshot` are up to 1,000,000 chars (the report query returned 1.3 MB for 18 rows); never list them. `crawl_state` is also 1,000,000. Fetch by sys_id only when needed.
6. **Count fields are denormalised** (request.findings_*, run.node_count/jump_count/trigger_count). No info-severity counter exists on request.
7. **Evidence attaches to trigger_point (and optionally node)**, not to finding; link evidence to findings via the shared `trigger_point`. Inferred.
8. **Samples not covered**: trig_br had 200 rows and I read the first 100 for samples only; node and jump (107, 146) and interaction (112) were read in the first 100. Distributions per choice value were not computed. `sn_script_execute` was not used.
9. `needs_attention` appears on request rows but I did not confirm its dictionary source (uncertain). Task inherited fields beyond those in samples were not enumerated.

## Not found
- Business rules, script includes, ACLs, UI policies, and the Fluent source of the app: not read (out of scope). The `analysis_status` -> `state` mapping and who writes `interaction` rows are therefore inferred.
- Choice set count: the 33 sys_choice_set records were not queried; the 33 matches the grouped field count from `sys_choice` (145 rows).
- ACL or role requirements per table: not queried.
