# Demo data created on the instance

All records were created on 2026-11-27 by the `admin` user, through background scripts from this session. Delete them to reset the demo.

| Table | sys_id | What |
|---|---|---|
| `sys_user_group` | `a987a57d3bfc93d0b9b4272a85e45a80` | "Code Graph Health Scan Demo Team" |
| `sys_user_grmember` | `2187297d3bfc93d0b9b4272a85e45a0d` | `admin` is a member of the demo team |
| `x_snc_code_graph_h_app_team` | `ec972d7d3bfc93d0b9b4272a85e45a06` | Loan Desk Demo (`86f0e49d3bfc5b90b9b4272a85e45a5d`) -> demo team. New Loan Desk Demo requests get this group by default |

## Demo install of the REST wrapper (run by the user on 2026-11-27, Scripts - Background, global)

| Table | sys_id | What |
|---|---|---|
| `sys_script_include` | `f65e6df53bb89bd08d00512a85e45a2c` | `x_snc_code_graph_h.CGHPRestApi` |
| `sys_security_acl` | `9b5eedf53bb89bd08d00512a85e45a1d` | `x_snc_code_graph_h_cgsh_api` (REST_Endpoint, execute), with the viewer role |
| `sys_ws_definition` | `f75e21393bb89bd08d00512a85e45a5a` | `/api/x_snc_code_graph_h/cgsh`, 20 operations |

Remove with `handoff/x_snc_code_graph_h/uninstall-demo.js` (global). A deploy from the app's Fluent source also removes these records.

## Not created yet

A paused step-through request and a team decision. These need `CGHPAgentTools`, which is `package_private`. The background-script tool runs outside the `x_snc_code_graph_h` scope, so its calls are refused ("Illegal access to package_private script include CGHPAgentTools"). Once the REST wrapper (`handoff/x_snc_code_graph_h`) is installed, these records can be created through `/api/x_snc_code_graph_h/cgsh`.
