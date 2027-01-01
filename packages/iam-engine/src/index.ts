import type { Environment } from './interfaces';

export * from './interfaces';
export * from './scope';
export * from './access';
export * from './escalation';

/** Short, readable scope such as `sub-prod / rg-payments-prod / stpayprod`. */
export function scopeName(env: Environment, scope: string): string {
  const mg = env.managementGroups.find((m) => m.id.toLowerCase() === scope.toLowerCase());
  if (mg) return `${mg.name} (management group)`;
  const parts = scope.split('/');
  const sub = env.subscriptions.find((s) => s.id === parts[2])?.name ?? parts[2];
  const group = parts[4];
  return [sub, group, parts.length > 5 ? parts.at(-1) : undefined].filter(Boolean).join(' / ');
}

export * from './constants';
