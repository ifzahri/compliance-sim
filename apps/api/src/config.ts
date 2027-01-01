import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { DEFAULTS, PORTAL_HOSTS } from './constants';
import { TENANT_SIZES } from './domain/constants';
import type { TenantOptions } from './domain/interfaces';

export const ROOT = fileURLToPath(new URL('../../..', import.meta.url));

const port = z.coerce.number().int().min(1).max(65_535);
const Env = z.object({
  PORT: port.default(DEFAULTS.port),
  WEB_PORT: port.default(DEFAULTS.webPort),
  STATE_FILE: z.string().min(1).default(DEFAULTS.stateFile),
  FLOCI_AZ_URL: z.url().default(DEFAULTS.emulatorUrl),
  TENANT_SIZE: z
    .enum(Object.keys(TENANT_SIZES) as [TenantOptions['size']])
    .default(DEFAULTS.tenantSize),
  TENANT_SEED: z.string().min(1).max(100).default(DEFAULTS.tenantSeed),
});

/** Settings in `.env` apply unless the shell already sets them. */
export function loadEnvFile(): void {
  const file = join(ROOT, '.env');
  if (existsSync(file)) process.loadEnvFile(file);
}

export function readConfig(env: NodeJS.ProcessEnv) {
  const values = Env.parse(env);
  return {
    port: values.PORT,
    // Relative paths start at the project root, whichever folder npm runs in.
    stateFile: resolve(ROOT, values.STATE_FILE),
    emulatorUrl: values.FLOCI_AZ_URL,
    tenant: { size: values.TENANT_SIZE, seed: values.TENANT_SEED },
    allowedOrigins: PORTAL_HOSTS.map((host) => `http://${host}:${values.WEB_PORT}`),
  };
}
