import type { Environment } from './interfaces';
import { MG } from './constants';

const norm = (scope: string) => scope.replace(/\/+$/, '').toLowerCase();

/** True when a role assigned at `scope` is inherited by `target`. */
export function covers(env: Environment, scope: string, target: string): boolean {
  const s = norm(scope);
  const t = norm(target);
  if (s === '' || s === t || t.startsWith(`${s}/`)) return true;
  if (!s.startsWith(MG)) return false;
  const sub = /^\/subscriptions\/([^/]+)/.exec(t)?.[1];
  return env.subscriptions.some((x) => x.id.toLowerCase() === sub && norm(x.managementGroup) === s);
}
