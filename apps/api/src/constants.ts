export const DEFAULTS = {
  port: 4600,
  webPort: 5173,
  stateFile: '.state/sandbox.json',
  emulatorUrl: 'http://127.0.0.1:4577',
  tenantSize: 'medium',
  tenantSeed: 'nusantara-pay',
} as const;

/** Names the portal may be opened under. */
export const PORTAL_HOSTS = ['127.0.0.1', 'localhost'] as const;
