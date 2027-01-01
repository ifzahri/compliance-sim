import { explainAccess } from './access';
import type { Environment, RoleIndex, Hop } from './interfaces';
import { ROLE_WRITE, HIJACK } from './constants';

/** Identities a principal can take over by controlling the compute they are attached to. */
export function takeovers(env: Environment, roles: RoleIndex, principalId: string): Hop[] {
  const hops: Hop[] = [];
  const seen = new Set([principalId]);
  const queue = [principalId];
  for (let from = queue.shift(); from !== undefined; from = queue.shift()) {
    for (const mi of env.principals) {
      if (!mi.attachedTo || seen.has(mi.id)) continue;
      const host = env.resources.find((r) => r.id === mi.attachedTo);
      for (const action of (host && HIJACK.get(host.type.toLowerCase())) ?? []) {
        const [grant] = explainAccess(env, roles, {
          principalId: from,
          action,
          scope: mi.attachedTo,
          plane: 'control',
        });
        if (!grant) continue;
        hops.push({
          from,
          to: mi.id,
          resource: mi.attachedTo,
          action,
          assignmentId: grant.assignment.id,
        });
        seen.add(mi.id);
        queue.push(mi.id);
        break;
      }
    }
  }
  return hops;
}

/** Access including anything reachable by taking over managed identities. */
export function canReach(
  env: Environment,
  roles: RoleIndex,
  q: Parameters<typeof explainAccess>[2],
): boolean {
  const ids = [q.principalId, ...takeovers(env, roles, q.principalId).map((h) => h.to)];
  return ids.some((principalId) => explainAccess(env, roles, { ...q, principalId }).length > 0);
}

/** Scopes where the principal could grant itself any role. */
export const canGrantRolesAt = (env: Environment, roles: RoleIndex, principalId: string) =>
  env.subscriptions
    .map((s) => `/subscriptions/${s.id}`)
    .filter((scope) =>
      canReach(env, roles, { principalId, action: ROLE_WRITE, scope, plane: 'control' }),
    );
