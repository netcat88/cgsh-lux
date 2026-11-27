/* global GlideRecord, gs */
// Removes the demo install of the Code Graph Health Scan REST wrapper. Run as a background script (global).
var def = new GlideRecord('sys_ws_definition'); def.addQuery('base_uri', '/api/x_snc_code_graph_h/cgsh'); def.query();
while (def.next()) { var op = new GlideRecord('sys_ws_operation'); op.addQuery('web_service_definition', def.getUniqueValue()); op.deleteMultiple(); def.deleteRecord(); }
var acl = new GlideRecord('sys_security_acl'); acl.addQuery('name', 'x_snc_code_graph_h_cgsh_api'); acl.query();
while (acl.next()) { var ar = new GlideRecord('sys_security_acl_role'); ar.addQuery('sys_security_acl', acl.getUniqueValue()); ar.deleteMultiple(); acl.deleteRecord(); }
var si = new GlideRecord('sys_script_include'); si.addQuery('api_name', 'x_snc_code_graph_h.CGHPRestApi'); si.query();
while (si.next()) si.deleteRecord();
gs.print('Demo REST wrapper removed.');
