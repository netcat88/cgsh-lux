# Handoff: REST wrapper for Code Graph Health Scan Proto 1 (`x_snc_code_graph_h`)

**For:** the owner of the Code Graph Health Scan Fluent project.
**Why:** the Lux experience (project `cgsh-lux`, scope `x_snc_cgsh_lux`) needs to create and drive analyses. All CGHP script includes are `package_private` and not client-callable, and the only REST operation is the read-only graph GET. This wrapper exposes the existing `CGHPAgentTools` operations over REST without adding logic of its own.

## Files

| File | Put it in the app project at | Creates |
|---|---|---|
| `src/server/script-includes/CGHPRestApi.js` | `src/server/script-includes/` | Script Include `CGHPRestApi` (package_private): the argument mapping and the error handling |
| `src/fluent/rest/cgsh-api.now.ts` | `src/fluent/rest/` (or wherever the project keeps REST definitions) | Script Include record, ACL `x_snc_code_graph_h_cgsh_api` (rest_endpoint, viewer role), Scripted REST API `cgsh` with 20 routes |

This file set was checked with `now-sdk build` (SDK 4.14.3, the version the app uses) in a scratch project with scope `x_snc_code_graph_h`. The build succeeded and produced 20 `sys_ws_operation`, 1 `sys_ws_definition`, 1 ACL with the viewer role, and 1 script include. It has **not** been installed or run on an instance.

## Install steps

1. Copy both files into the app project at the paths above. If the `Now.include` path in `cgsh-api.now.ts` does not match the project layout, adjust it.
2. Optional: if the project defines the viewer role with `Role()`, replace the sys_id string in the `roles` array with that object.
3. Run `now-sdk build`, then review the new keys in `src/fluent/generated/keys.ts`.
4. Run `now-sdk install` to the development instance.
5. Run the checks below.

## API contract

- **Base path:** `/api/x_snc_code_graph_h/cgsh`.
- **Authentication:** session or basic auth. Browser calls send the `X-UserToken` header.
- **Responses:**
  - **200:** the `CGHPAgentTools` envelope, unchanged: `{ ok, message_id, message, data, next_actions[{id,label}] }`. Rule and permission refusals are also 200, with `ok:false`, so the UI can show `message` as it is.
  - **400:** `{error}`, when a path sys_id is not 32 hex characters.
  - **403:** `{error}`, when the caller lacks `x_snc_code_graph_h.viewer`.
  - **500:** `{error:'Something went wrong. Details were logged.'}`.

| Method | Path | Operation | Arguments (q = query, b = JSON body) |
|---|---|---|---|
| GET | `/applications` | listApplications | q: search, page |
| GET | `/applications/{app_sys_id}/artefacts` | listArtefacts | q: type, search, page |
| GET | `/requests/mine` | getMyRequests | - |
| POST | `/requests` | startRequest | b: app_sys_id, type, artefact_sys_id, short_description |
| GET | `/requests/{request_sys_id}/entry-points` | listEntryPoints | - |
| POST | `/requests/{request_sys_id}/entry-points` | setEntryPoint | b: field_name, function_name |
| DELETE | `/requests/{request_sys_id}/entry-points/{entry_point_sys_id}` | removeEntryPoint | - |
| GET | `/requests/{request_sys_id}/prior-analyses` | getPriorAnalyses | - |
| PUT | `/requests/{request_sys_id}/baseline` | setBaseline | b: run_sys_id (empty = start fresh) |
| GET | `/requests/{request_sys_id}/review` | getReviewSummary | - |
| PUT | `/requests/{request_sys_id}/limits` | setRequestLimits | b: max_depth, max_nodes |
| POST | `/requests/{request_sys_id}/start` | startAnalysis | b: mode (`narrated` or `step_through`) |
| POST | `/requests/{request_sys_id}/jump-decision` | decideJump | b: decision (`continue`, `skip`, `stop`) |
| POST | `/requests/{request_sys_id}/extension-decision` | decideExtension | b: decision (`add`, `skip`, `assert`), target |
| POST | `/requests/{request_sys_id}/correlate-logs` | correlateLogs | b: window_days (number or `skip`) |
| GET | `/requests/{request_sys_id}/results` | getResults | - |
| GET | `/requests/{request_sys_id}/report` | getReport | - |
| POST | `/requests/{request_sys_id}/report/export` | exportReport | b: format (`markdown` or `pdf`) |
| POST | `/requests/{request_sys_id}/findings/{finding_sys_id}/decision` | decideFinding | b: decision (`accepted`, `ignored`, `fixed`), reason |
| POST | `/requests/{request_sys_id}/cancel` | cancelRequest | b: reason |

## Checks after install

Run each check as a test user with only the role named.

1. **No role:** `GET /requests/mine` returns 403.
2. **Viewer:** `GET /applications` returns 200 with `ok:true`. `POST /requests` returns 200 with `ok:false` and the "analyst" refusal.
3. **Analyst:**
   1. `POST /requests` returns `ok:true` with `data.request_sys_id`.
   2. `POST .../entry-points` with `function_name: "all"` returns `ok:false` (R2).
   3. `PUT .../limits` with `max_depth: 99` returns `ok:false` (R7).
4. **Analyst who is not the owner:** `POST .../start` on someone else's request returns `ok:false` with `message_id: MSG-S2`.
5. **Lead, not in the request team:** `POST .../findings/{id}/decision` returns `ok:false`.
6. **Path validation:** `GET /requests/abc/results` returns 400.
7. **Trace:** the refusals in checks 3 and 4 appear in `x_snc_code_graph_h_interaction` with type `rule_violation_blocked`.

## Risks for the owner to decide

- **Transaction timeout.** The analysis runs synchronously inside the REST call (`startAnalysis`, `decideJump`, and `decideExtension`). The quota rule "REST and JSON Catch All" on the development instance is 300 s, which equals `x_snc_code_graph_h.limits.max_run_seconds` (300). Finalising work, such as the baseline compare and report generation, is not counted in that budget. A run that uses its full budget can therefore be cancelled by the quota before `_finish`, which leaves the run in `running`. Mitigations, from smallest to largest:
  1. Lower `max_run_seconds` to about 240.
  2. Add a quota rule for `/api/x_snc_code_graph_h/cgsh/requests/*/start` and the two decision routes.
  3. Make the start asynchronous, with an event or a job, and let the UI poll.
- **Roles differ from the agent path.** The AI agent limits its session to 8 roles (`sys_agent_access_role_mapping`). The REST path runs with all of the caller's roles. Artefact reads use `GlideRecordSecure`, so the result is still bound to the user's own access. A user with broad roles may see more artefacts through Lux than through the agent.
- **Links.** `CGHPAgentTools._url()` returns absolute links built from `glide.servlet.uri`. Lux uses its own routes for navigation and ignores these links.
