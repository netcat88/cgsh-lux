# Code Graph Health Scan Proto 1 (`x_snc_code_graph_h`) - overview for the Lux experience

Source: read-only queries on the connected instance, 2026-11-27. Nothing was written to the instance.
Detail notes: [data-model.md](data-model.md), [logic.md](logic.md), [security-agent.md](security-agent.md), [surfaces.md](surfaces.md).
Labels: **[C]** confirmed (instance record read), **[I]** inferred, **[U]** uncertain. Instance release family was not read [U].

## 1. What the app is

A guided, bounded performance analysis of ServiceNow scripted artefacts [C: sys_app description].

1. A user picks **one application** and **one artefact**: Business Rule, Script Include, UI Action, Script Action, or Client Script. Scheduled Jobs are mapped but not offered by the agent [C: CGHPConstants].
2. The user picks **explicit entry points** one at a time: scripted fields, plus named functions for Script Includes (max 3 entry points, 3 functions per Script Include) [C].
3. The **engine** crawls only what the entry points can reach, breadth first. Budgets: depth 6, 50 analysed nodes, 300 s, 3 boundary extensions [C: sys_properties]. It records graph nodes, jumps (call edges), and trigger points (DB operations, with the Business Rules they fire listed as metadata and never analysed). It applies 6 static performance rules [C].
4. Two run modes [C]:
   - **narrated** runs to the end and pauses only at boundary or unresolved references.
   - **step_through** pauses before every cross-artefact jump. The user answers Continue, Skip, or Stop.
5. After the run [C]:
   - Optional **log correlation**: aggregated Slow Scripts, Slow Queries, App Log, Transactions, and Outbound HTTP metrics over 1 to 30 days. Each finding becomes confirmed, not observed, or runtime-only.
   - **Baseline diff** against an earlier comparable run: new, resolved, changed, or unchanged.
   - **Team finding decisions**: accepted, ignored, or fixed. These carry over to later runs through `finding_key`.
   - A **frozen, versioned report** (10 sections) with Markdown and PDF export.
6. Every step, pause, refusal, and elevated read is traced in `interaction` (rule R11) [C].

Inventory: 972 `sys_metadata` records [C]. The main ones:
- Model and configuration: 14 tables, 175 dictionary entries, 28 properties.
- Logic: 14 script includes, 4 business rules, 1 Scripted REST operation.
- Security: 68 ACLs.
- UI: 1 UI page, 2 UX lib assets, 13 app modules, 3 UI actions.
- AI: 1 AI agent with 20 tools, 1 Now Assist skill.
- Tests: 14 ATF tests with 77 steps.
- Generated records: 29 One API records, which the skill builder created and are not app logic.

The app is built with the Fluent SDK: `sys_module` holds the ES-module sources and the client is a React bundle in `sys_ux_lib_asset` [C]. Its source of truth is therefore probably a Fluent project outside the instance [I]. Any change to the source app should be made there, not on the instance.

## 2. Rulebook (enforced server-side)

| Rule | Meaning | Source |
|---|---|---|
| R1 | One specific, readable artefact of the declared type, inside the selected application | [C] CGHPRulebook |
| R2 | Named functions only, no "all functions", max 3 per Script Include | [C] CGHPRulebook |
| R3 | Explicit scripted-field entry points, max 3, no duplicates, locked after Draft | [C] CGHPRulebook |
| R4 | The crawl is bounded by reachability from the request entry points | [C] CGHPEngine description (no message text in code) |
| R5 | Triggered Business Rules are listed, not analysed | [C] |
| R6 | Boundary and unresolved references are added or asserted one at a time, max 3 | [C] |
| R7 | Limits can only be made stricter than the property ceilings. The settings are snapshotted at start | [C] |
| R8 | The engine writes only `x_snc_code_graph_h_*` tables | [C] CGHPEngine description |
| R9 | Log correlation stays inside the graph and stores metrics only, with a window of 1 to 30 days | [C] |
| R10 | Code is data: source appears only in fields named `code`, comment-stripped, redacted, max 200 characters | [C] |
| R11 | Every decision, pause, block, and read is traced as an interaction | [C] |
| Other | RATE: 10 requests per user, app, and day. RUNS: 5 per request. STATE: transition guard. S2: only the owner or a lead can drive a request | [C] |

**UI consequence [I]:** no "select all" for entry points, extensions, or decisions. No limit inputs above the ceilings. One question or decision at a time.

## 3. Data model

14 tables, all `x_snc_code_graph_h_*` [C]. Live counts are from 2026-11-27 [C].

| Table | Role | Live rows | Writable by users? |
|---|---|---|---|
| `request` (extends **task**, number prefix CGHP) | One analysis: app, artefact, mode, limits, status, counters, latest and baseline run | 12 | analyst (own) or lead, through ACL scripts. Counters are read-only |
| `entry_point` | Field and function to start from | 11 | Only while the request is Draft |
| `run` | One execution: status, phase, progress, `pending_decision` JSON, counts, log window | 10 | No (engine-owned) |
| `node` | Graph node: artefact or function span, `node_type`, depth, `worst_severity` | 107 | No |
| `jump` | Call edge: sequence, kind, from and to, reachability, decision, status | 146 | No |
| `trigger` | DB operation point: operation, target table, in loop, suppressed, BR counts | 58 | No |
| `trig_br` | Business Rule a trigger fires (metadata) | 200 | No |
| `finding` | Rule hit: severity, rule, line, problem, impact, improvement, runtime and diff status, decision | 22 | No |
| `evidence` | Runtime metrics per node or trigger (`masked_sample` is admin-only) | 24 | No |
| `report` | Frozen HTML report version plus `graph_snapshot` JSON plus attachments | 18 | No (frozen) |
| `interaction` | Audit trace (R11) | 112 | No |
| `decision` | Team decision per `finding_key` | **0** | lead plus team member |
| `rule` | Performance rule catalogue (7) | 7 | admin |
| `app_team` | Application to default `sys_user_group` | **0** | admin |

Relationships [C]: request --< entry_point, interaction, run. run --< node, jump, trigger, finding, evidence, report. trigger --< trig_br. finding -> node, trigger, rule, and decision.

The full field list and the 145 choice rows are in [data-model.md](data-model.md).

**Status lifecycles [C]:**
- Request `analysis_status`: draft -> running -> (awaiting_user <-> running) -> completed | partial | truncated, or cancelled. The task `state` is synchronised from it by a business rule.
- Run `status`: running -> complete | partial | truncated | stopped. Run `phase`: crawling | awaiting_user | finalising.
- partial = the user stopped or skipped. truncated = a budget hard stop.

**Live data [C]:** every run is finished (completed, partial, or truncated). No row is running or awaiting_user, and `decision` and `app_team` are empty. Demo data for in-progress, pause, and decision states does not exist yet.

## 4. Security model

- **Roles [C]:** `x_snc_code_graph_h.viewer` < `.analyst` < `.lead` < `.admin` (each role contains the one before it).
- **Team visibility [C: CGHPSecurity]:** a request is visible to members of its `assignment_group`, to its opener, and to its assignee. Admin sees all. Every child record inherits visibility through `run` or `request`.
- `app_team` only sets the default group in the before-insert BR, and it has 0 rows. New requests therefore get no group unless one is set, and `decideFinding` then fails [C/I].

| Capability | viewer | analyst | lead | admin |
|---|---|---|---|---|
| See own-team requests, runs, findings, reports, graph | yes | yes | yes | all teams |
| Create request | - | yes | yes | yes |
| Drive request (entry points, limits, baseline, start, jump and extension decisions, logs, cancel) | - | own only | team | all |
| Decide finding | - | - | own team | all |
| Rules, app teams, interactions, masked samples | - | - | - | yes |

- Engine-owned tables have write ACLs with `answer = false` and `admin_overrides = false`. Nobody writes them directly, not even admin [C].
- **Cross-scope [C: sys_db_object]:** all 14 tables are `access = public` ("All application scopes"), with read, create, update, and web service access on and delete off. ACLs still apply per user.
- **Script includes [C]:** all 14 are `package_private` and `client_callable = false`. They cannot be called from another scope or from the browser.
- `security.elevated_log_metrics = true` on this instance (the default is false) [C]. Elevated reads are traced.

## 5. Behaviour a front end must respect

- **Synchronous engine [C].** `startAnalysis` runs the crawl inline in the same transaction. There is no event, no job, and no queue.
- **Pause and resume [C].** In step_through, and for extension pauses, the call returns early with a `pending_decision`:
  - cross jump: `{type:'cross', from, to, code, options: continue|skip|stop}`
  - extension: `{type:'extension', kind: boundary|unresolved, options: add|skip or assert|skip, used, cap}`
  The next call (`decideJump` or `decideExtension`) continues the run.
- **No live progress [I].** The counters are written only at a pause or at the finish. A UI shows a busy state during the call, then renders the returned state.
- **Envelopes [C].**
  - CGHPAgentTools returns `{ok, message_id, message, data, next_actions[{id,label}]}`.
  - The engine, baseline, and correlator return `{ok, message, data}`.
  - Rule refusals carry `data.rule` and a `message_id` (MSG-R1..R9, MSG-S2, MSG-LOCK, MSG-SCOPE, and others).
  - The texts are user-ready. Show `message` as returned.
- **The direct-write trap [C/I].** Setting `analysis_status = running` through the Table API passes the start gate BR but does **not** run the engine. Writes that change state must go through CGHPAgentTools.
- **Caps [C].** Lists return 20 items per page. getResults: top 5 findings, 10 triggers, 10 not-followed items, 30 jump-log entries. getGraph: 200 nodes, 400 edges, 200 findings, 25 BRs per trigger, with no paging.

## 6. Existing surfaces

| Surface | What it is | Status |
|---|---|---|
| Classic navigator (13 modules) | Lists for Requests, Runs, Findings, Reports, Diagrams, and the admin lists | [C] Lists use default, alphabetical columns. No curated request list |
| UI page `x_snc_code_graph_h_diagram.do?sysparm_request=&sysparm_run=` | Custom React 18 plus hand-built SVG diagram viewer (no graph library) | [C] Opened only through the 3 "Open diagram" form links |
| REST `GET /api/x_snc_code_graph_h/graph/request/{id}?run=` | `CGHPGraphService.getGraph` data. Role viewer. 403, 404, 400, 500 with `{error}` | [C] The **only** HTTP API |
| AI Agent "Code Graph Health Scan Proto 1 Agent" | Supervised (copilot) ReAct agent with 20 Script tools over CGHPAgentTools. Reached through the Now Assist panel and Virtual Agent profiles | [C] The **only** way today to create and drive an analysis outside the classic forms |
| Reports | HTML in `report.content`, `/x_snc_code_graph_h_report.do?sys_id=` link, `.md` and `.pdf` attachments | [C] |
| ATF | 14 tests over engine, parser, rulebook, security, baseline, logs, report, and agent tools | [C] No test covers the UI page or REST over HTTP |

**Diagram viewer features a Lux graph should match [C: source map]:**
- Layered top-down layout with barycenter ordering, artefact group boxes, and node shapes by kind (boundary, external, unresolved, skipped, no-access).
- Severity accent bars, trigger parallelograms, and orthogonal edges with `#seq kind` labels.
- Ctrl+wheel zoom (0.15 to 2.5), drag-pan, and Fit.
- Three views: full, hot path, and artefacts only. Severity and leaf filters. Runtime badges.
- An accessible list view.
- A detail side panel for node, edge, and trigger.

The original TypeScript is in `sys_ux_lib_asset` `x_snc_code_graph_h/main.js.map` and can serve as a reference.

**getGraph shape [C]:**
```
request{sys_id, number, application, artefact_type, artefact_name, analysis_status, mode}
run{sys_id, run_number, status, truncated_reason, started_at, ended_at, counts, log_window_days} | null
report{sys_id, version, link} | null
stats{artefacts, functions, jumps, trigger_points, triggered_brs, findings{high,medium,low,info}, confirmed}
artefacts[]  nodes[] (id, kind, node_type, label, depth, entry, worst_severity, findings_count, runtime, user_added)
edges[] (from, to, kind, seq, line, link_type, reachability, status, decision, code)
triggers[] (operation, table, in_loop, suppressed, sync/async_br_count, brs[], runtime)
findings[] (rule_id, rule_name, severity, line, problem, impact, improvement, runtime_status, ignored, score, code)
hot_path[], hot_nodes[], hot_score, capped{nodes,edges,findings,paths}, source ('run'|'report_snapshot')
```

## 7. What this means for the Lux experience

### Reachable without changing the source app [C/I]
- **All reads.** Widget server scripts in this project's scope (`x_snc_cgsh_lux_cgsh_lux`) can read the 14 public tables with `GlideRecordSecure`, so the app's ACLs still filter by team.
- **The graph.** The client can call the existing graph REST endpoint with the session token.
- **Generic screens.** Core-ui `/list/<table>` and `/record/<table>/<id>` cover them for free.
- [U] The instance may auto-create cross-scope privilege records the first time Lux reads these tables, depending on its runtime access tracking setting. This was not checked.

### Not reachable without a change to the source app [C]
Creating a request with rulebook checks, choosing entry points, setting limits, starting a run, answering pauses, correlating logs, setting a baseline, deciding findings, generating and exporting reports, and cancelling. All of these sit in package-private CGHPAgentTools, CGHPEngine, and CGHPReportBuilder, and there is no REST or client-callable wrapper.

Writing request or entry-point rows directly from Lux would pass the BR guards but skip the engine, so it is not an option.

### Candidate Lux screens (to be agreed)
1. **Home:** my open requests (awaiting decision first), recent finished analyses, severity totals.
2. **Request workspace:** a guided wizard (app -> artefact -> entry points -> review -> mode) and run control with a pause or decision card.
3. **Results:** status, top improvements, trigger points, not followed, runtime evidence, baseline comparison (the same six sections as the agent).
4. **Code graph:** a Lux rebuild of the diagram viewer on the getGraph payload.
5. **Findings triage:** a list across runs plus lead decisions.
6. **Reports:** versions, inline HTML view, Markdown and PDF download.
7. **Admin:** rules, app teams, blocked attempts, interactions, properties.
8. **Assistant:** the existing agent in the Lux chat panel, with the page context (current request or run) passed in.

## 8. Open points

- [U] Lux chat integration: can it invoke this specific AI Agent use case, and how does it render the confirmations for supervised tools? Not checked.
- [U] Where the Fluent source of the app lives, and who owns changes to it.
- [U] Roles on the 3 UI actions, the related-list entries, and the `sys_trigger` and Flow Designer usage. Not read. Low impact.
- [C] The ATF report test says 9 sections but the code has 10. `hidden_note` is a boolean in the API but the viewer renders it as text. These are minor inconsistencies in the source app.
