import { scopeName } from '@sandbox/iam-engine';
import type { Environment } from '@sandbox/iam-engine';

export { scopeName };

export function allScopes(env: Environment, extra: { id: string }[] = []): string[] {
  const resources = [...env.resources, ...extra].map((r) => r.id);
  const groups = resources.map((id) => id.split('/providers/')[0]!);
  return [
    ...new Set([
      ...env.managementGroups.map((m) => m.id),
      ...env.subscriptions.map((s) => `/subscriptions/${s.id}`),
      ...groups.sort(),
      ...resources,
    ]),
  ];
}

export const principalName = (env: Environment, id: string) =>
  env.principals.find((p) => p.id === id)?.name ?? 'Identity not found';
