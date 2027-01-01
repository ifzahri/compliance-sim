import { AccessService } from './application/access-service';
import { FrameworkService } from './application/framework-service';
import { PolicyService } from './application/policy-service';
import { WorkspaceService } from './application/workspace-service';
import { buildServer } from './http/server';
import type { Dependencies } from './interfaces';

/** The only place where use cases, adapters and HTTP meet. */
export function compose({
  catalog,
  sandboxes,
  emulator,
  clock = () => new Date(),
  allowedOrigins,
}: Dependencies) {
  return buildServer(
    {
      access: new AccessService(catalog, sandboxes, clock),
      policy: new PolicyService(catalog, sandboxes, clock),
      frameworks: new FrameworkService(catalog, sandboxes, clock),
      workspace: new WorkspaceService(catalog, sandboxes, clock, emulator),
    },
    allowedOrigins,
  );
}
