import { ArmClient } from '@sandbox/arm-client';
import { compose } from './composition';
import { loadEnvFile, readConfig, ROOT } from './config';
import { newSandbox } from './domain/sandbox';
import { loadCatalog } from './infrastructure/file-catalog';
import { FileSandboxRepository } from './infrastructure/sandbox-repositories';

loadEnvFile();
const config = readConfig(process.env);
const catalog = loadCatalog(ROOT, config.tenant);
const app = compose({
  catalog,
  sandboxes: new FileSandboxRepository(config.stateFile, () => newSandbox(catalog)),
  emulator: new ArmClient(config.emulatorUrl),
  allowedOrigins: config.allowedOrigins,
});

// Loopback only: this is a single-user local tool with no sign-in.
await app.listen({ host: '127.0.0.1', port: config.port });
console.log(`API ready on http://127.0.0.1:${config.port}`);
