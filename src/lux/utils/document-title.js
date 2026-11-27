const APP_NAME = 'cgsh-lux';

export function setDocumentTitle(pageTitle) {
  if (typeof document === 'undefined') return;
  document.title = pageTitle ? `${pageTitle} | ${APP_NAME}` : APP_NAME;
}
