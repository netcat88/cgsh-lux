# TASKS

Goal: a high-impact Lux experience in this project on top of the instance app `x_snc_code_graph_h` (Code Graph Health Scan Proto 1), with widgets that interact with it.
Plan: docs/plan/lux-build-plan.md. Research: docs/research/cgsh-overview.md. Demo data: docs/demo-data.md.

## Decisions
- [x] Write path: option A, a REST wrapper in x_snc_code_graph_h
- [x] Wrapper location: A3, files handed to the owner (handoff/x_snc_code_graph_h/); demo-only install on the dev instance approved by user
- [x] Demo data on the instance approved
- [ ] Transaction timeout mitigation (300 s quota = max_run_seconds) - check: app owner decision, see handoff README

## Phase 1 - Wrapper API
- [x] CGHPRestApi + Fluent RestApi (20 routes) + REST ACL - check: scratch now-sdk build, lint clean
- [x] Demo install/uninstall scripts (handoff/x_snc_code_graph_h/install-demo.js, uninstall-demo.js) - check: lint clean
- [x] Demo install executed on the dev instance by the user - check: 20 active operations, ACL with viewer role, script include active (read-only queries)
- [ ] Live API call - check: GET /api/x_snc_code_graph_h/cgsh/requests/mine returns ok:true (user browser check or via Lux)

## Phase 2 - Read experience
- [x] Home, analyses list, workspace tabs, experienceAcls, page ACLs - check: lint 0 errors
- [x] Template cleanup (incidents page, feature card, hello-world widget) - check: files removed, lint clean
- [ ] Render check on live data - check: dev server running, screens reviewed in playground (blocked: dev server not running)

## Phase 3 - Design and interaction
- [x] Health cockpit (KPI tiles, severity mix, rule leaderboard, riskiest artefacts) and score ring - check: lint 0 errors
- [x] Guided wizard /requests/new (app, artefact, entry points, baseline, review, start) - check: lint 0 errors
- [x] Run console in workspace (pending decision card, log correlation, export, cancel) and lead finding decisions - check: lint 0 errors
- [ ] End-to-end run through the wizard with a pause and a decision - check: needs demo install
- [ ] Demo data: paused step-through request and one team decision - check: needs demo install
- [ ] Replace <aiux-icon> with icon() directive in components (lint warning) - check: lint 0 warnings in src/lux/components
