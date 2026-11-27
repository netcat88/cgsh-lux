import {i18n} from '@servicenow/aiux/aiux-services';

// Shared labels and badge styles for Code Graph Health Scan values.
// Keys are choice values from the x_snc_code_graph_h tables.

const ANALYSIS_STATUS = {
  draft: {label: () => i18n.getMessage('Draft'), badge: 'aiux-badge-neutral'},
  running: {label: () => i18n.getMessage('Running'), badge: 'aiux-badge-info'},
  awaiting_user: {
    label: () => i18n.getMessage('Awaiting decision'),
    badge: 'aiux-badge-warning'
  },
  completed: {
    label: () => i18n.getMessage('Completed'),
    badge: 'aiux-badge-success'
  },
  partial: {label: () => i18n.getMessage('Partial'), badge: 'aiux-badge-warning'},
  truncated: {
    label: () => i18n.getMessage('Truncated'),
    badge: 'aiux-badge-warning'
  },
  cancelled: {
    label: () => i18n.getMessage('Cancelled'),
    badge: 'aiux-badge-neutral'
  }
};

const SEVERITY = {
  high: {label: () => i18n.getMessage('High'), badge: 'aiux-badge-error', status: 'error'},
  medium: {
    label: () => i18n.getMessage('Medium'),
    badge: 'aiux-badge-warning',
    status: 'warning'
  },
  low: {label: () => i18n.getMessage('Low'), badge: 'aiux-badge-info', status: 'info'},
  info: {label: () => i18n.getMessage('Info'), badge: 'aiux-badge-neutral', status: ''}
};

const ARTEFACT_TYPE = {
  business_rule: () => i18n.getMessage('Business rule'),
  script_include: () => i18n.getMessage('Script include'),
  ui_action: () => i18n.getMessage('UI action'),
  script_action: () => i18n.getMessage('Script action'),
  scheduled_job: () => i18n.getMessage('Scheduled job'),
  client_script: () => i18n.getMessage('Client script')
};

const RUNTIME_STATUS = {
  confirmed: () => i18n.getMessage('Confirmed at runtime'),
  not_observed: () => i18n.getMessage('Not observed at runtime'),
  runtime_only: () => i18n.getMessage('Runtime only')
};

export const SEVERITY_ORDER = ['high', 'medium', 'low', 'info'];

export function analysisStatus(value) {
  const s = ANALYSIS_STATUS[value];
  return s
    ? {label: s.label(), badge: s.badge}
    : {label: value || '', badge: 'aiux-badge-neutral'};
}

export function severity(value) {
  const s = SEVERITY[value];
  return s
    ? {label: s.label(), badge: s.badge, status: s.status}
    : {label: value || '', badge: 'aiux-badge-neutral', status: ''};
}

export function artefactType(value) {
  return ARTEFACT_TYPE[value] ? ARTEFACT_TYPE[value]() : value || '';
}

export function runtimeStatus(value) {
  return RUNTIME_STATUS[value] ? RUNTIME_STATUS[value]() : '';
}

/**
 * Lux display heuristic (not computed by the app): 100 - 15 x high - 5 x medium - 1 x low, floored at 0.
 * Bands: >= 80 healthy, >= 50 needs attention, below 50 at risk.
 */
export function healthScore(high = 0, medium = 0, low = 0) {
  return scoreBand(Math.max(0, 100 - 15 * high - 5 * medium - low));
}

export function scoreBand(score) {
  if (score >= 80) return {score, band: 'success', label: i18n.getMessage('Healthy')};
  if (score >= 50) return {score, band: 'warning', label: i18n.getMessage('Needs attention')};
  return {score, band: 'error', label: i18n.getMessage('At risk')};
}

export const HEALTH_FORMULA = () =>
  i18n.getMessage('Health score = 100 - 15 per high - 5 per medium - 1 per low finding (minimum 0). Lux heuristic, not part of the app.');

/** True when the request has finished and has results to show. */
export function isFinished(status) {
  return status === 'completed' || status === 'partial' || status === 'truncated';
}
