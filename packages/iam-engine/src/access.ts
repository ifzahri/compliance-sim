import { covers } from './scope';
import type { Environment, Grant, Plane, Role, RoleIndex } from './interfaces';

const cache = new Map<string, RegExp>();

/** Azure action matching: case-insensitive, `*` spans any number of segments. */
export function matches(pattern: string, action: string): boolean {
  let re = cache.get(pattern);
  if (!re) {
    const source = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    cache.set(pattern, (re = new RegExp(`^${source}$`, 'i')));
  }
  return re.test(action);
}

/** `notActions` subtracts within its own permission block. It is not a deny. */
export function roleAllows(role: Role, action: string, plane: Plane): boolean {
  return role.permissions.some((p) => {
    const [allow, except] =
      plane === 'control' ? [p.actions, p.notActions] : [p.dataActions, p.notDataActions];
    return allow.some((a) => matches(a, action)) && !except.some((a) => matches(a, action));
  });
}

export const indexRoles = (roles: Role[]): RoleIndex => new Map(roles.map((r) => [r.name, r]));

/** Every group a principal belongs to, following nested groups. */
export function groupsOf(env: Environment, principalId: string): string[] {
  const seen = new Set<string>();
  const queue = [principalId];
  for (let id = queue.pop(); id !== undefined; id = queue.pop()) {
    for (const g of env.principals.find((p) => p.id === id)?.memberOf ?? []) {
      if (!seen.has(g)) {
        seen.add(g);
        queue.push(g);
      }
    }
  }
  return [...seen];
}

/** Direct and group assignments, regardless of whether the account is enabled. */
export function grantsFor(env: Environment, principalId: string): Grant[] {
  const groups = new Set(groupsOf(env, principalId));
  return env.assignments.flatMap((assignment): Grant[] => {
    if (assignment.principalId === principalId) return [{ assignment }];
    if (groups.has(assignment.principalId))
      return [{ assignment, viaGroup: assignment.principalId }];
    return [];
  });
}

/** The grants that allow an action at a scope. An empty list means access is denied. */
export function explainAccess(
  env: Environment,
  roles: RoleIndex,
  q: { principalId: string; action: string; scope: string; plane: Plane },
): Grant[] {
  return grantsFor(env, q.principalId).filter(({ assignment }) => {
    const role = roles.get(assignment.role);
    return (
      role !== undefined &&
      covers(env, assignment.scope, q.scope) &&
      roleAllows(role, q.action, q.plane)
    );
  });
}

export const can = (...args: Parameters<typeof explainAccess>): boolean =>
  explainAccess(...args).length > 0;
