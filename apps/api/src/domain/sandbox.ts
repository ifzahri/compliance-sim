import { conflict, invalid } from './errors';
import type { Catalog, LogEvent, Sandbox } from './interfaces';
import { LIMITS } from './constants';

export const newSandbox = ({ tenant, access, policy }: Catalog): Sandbox =>
  structuredClone({
    tenant,
    sequence: 0,
    iam: { environment: access.environment, findings: [], removed: [], log: [] },
    policy: {
      resources: policy.resources,
      assignments: policy.assignments,
      exemptions: policy.exemptions,
      log: [],
    },
  });

export function nextId(sandbox: Sandbox, prefix: string): string {
  sandbox.sequence += 1;
  return `${prefix}-${sandbox.sequence}`;
}

export function record(log: LogEvent[], at: Date, text: string): void {
  log.push({ at: at.toISOString(), text });
  if (log.length > LIMITS.log) log.splice(0, log.length - LIMITS.log);
}

export function addTo<T>(items: T[], item: T): T {
  if (items.length >= LIMITS.items) throw conflict('The sandbox is full. Reset it to continue.');
  items.push(item);
  return item;
}

export function requireKnownScope(sandbox: Sandbox, catalog: Catalog, scope: string): void {
  const { environment } = sandbox.iam;
  const resources = [
    ...environment.resources,
    ...sandbox.policy.resources,
    ...catalog.policy.deployments.map((d) => d.resource),
  ];
  const known = [
    ...environment.managementGroups.map((m) => m.id),
    ...environment.subscriptions.map((s) => `/subscriptions/${s.id}`),
    ...resources.flatMap((r) => [r.id, r.id.split('/providers/')[0]!]),
  ];
  if (!known.some((k) => k.toLowerCase() === scope.toLowerCase())) throw invalid('Unknown scope');
}
