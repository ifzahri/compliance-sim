import { Budget } from './budget';
import { evaluateExpression, parse } from './expression';
import { readField, readPath, aliasPath } from './fields';
import { matchesWildcard } from './wildcard';
import type {
  ArmResource,
  Json,
  JsonObject,
  PolicyDefinition,
  Scope,
  Context,
  Evaluation,
  Bindings,
  Operator,
} from './interfaces';

const own = <T>(record: Record<string, T> | undefined, key: string): T | undefined =>
  record && Object.hasOwn(record, key) ? record[key] : undefined;

const text = (v: Json) =>
  (v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)).toLowerCase();
const like = (v: Json, pattern: Json) => matchesWildcard(text(pattern), text(v));
const list = (v: Json): Json[] => (Array.isArray(v) ? v : [v]);

function compare(a: Json, b: Json): number | undefined {
  if (a == null || b == null) return undefined;
  if (typeof b === 'number') {
    const n = Number(a);
    return Number.isNaN(n) ? undefined : n - b;
  }
  return text(a) < text(b) ? -1 : text(a) > text(b) ? 1 : 0;
}
const ordered = (a: Json, b: Json, ok: (n: number) => boolean) => {
  const n = compare(a, b);
  return n !== undefined && ok(n);
};
// A Map, so names such as `constructor` cannot resolve to inherited members.
const OPERATORS = new Map<string, Operator>(
  Object.entries({
    equals: (v, e) => text(v) === text(e),
    notequals: (v, e) => text(v) !== text(e),
    like: (v, e) => like(v, e),
    notlike: (v, e) => v == null || !like(v, e),
    contains: (v, e) =>
      Array.isArray(v) ? v.some((x) => text(x) === text(e)) : text(v).includes(text(e)),
    notcontains: (v, e) =>
      Array.isArray(v) ? !v.some((x) => text(x) === text(e)) : !text(v).includes(text(e)),
    in: (v, e) => list(e).some((x) => text(x) === text(v)),
    notin: (v, e) => !list(e).some((x) => text(x) === text(v)),
    exists: (v, e) => (v != null) === (text(e) === 'true'),
    less: (v, e) => ordered(v, e, (n) => n < 0),
    lessorequals: (v, e) => ordered(v, e, (n) => n <= 0),
    greater: (v, e) => ordered(v, e, (n) => n > 0),
    greaterorequals: (v, e) => ordered(v, e, (n) => n >= 0),
  } satisfies Record<string, Operator>),
);

/**
 * Local preview of Azure Policy rule evaluation. It covers the operators and functions the
 * guardrails use and throws on anything else, so an unsupported rule can never look compliant.
 */
export function evaluatePolicy(
  policy: Pick<PolicyDefinition, 'policyRule' | 'parameters'>,
  resource: ArmResource,
  context: Context = {},
): Evaluation {
  const budget = new Budget();

  const parameter = (name: string): Json => {
    const given = own(context.parameters, name);
    if (given !== undefined) return given;
    const definition = own(policy.parameters, name);
    if (!definition || definition.defaultValue === undefined)
      throw new Error(`Missing policy parameter: ${name}`);
    return definition.defaultValue;
  };

  const resolve = (value: Json, bindings: Bindings): Json => {
    if (typeof value !== 'string' || !value.startsWith('[') || !value.endsWith(']')) return value;
    if (value.startsWith('[[')) return value.slice(1);
    const scope: Scope = {
      parameters: parameter,
      field: (name) => fieldValue(name, bindings),
      current: (name) => {
        if (name === undefined) return [...bindings.values()].at(-1);
        return currentValue(name, bindings);
      },
      resourceGroup: context.resourceGroup ?? {},
      apiVersion: resource.apiVersion ?? '2025-01-01',
    };
    return evaluateExpression(parse(value.slice(1, -1)), scope, budget);
  };

  /** Finds the innermost count binding that a `[*]` alias refers to. */
  const bound = (alias: string, bindings: Bindings) => {
    const lower = alias.toLowerCase();
    const key = [...bindings.keys()]
      .reverse()
      .find((k) => lower === k || lower.startsWith(`${k}.`));
    if (key === undefined) return undefined;
    const full = aliasPath(alias, resource.type);
    const prefix = aliasPath(key, resource.type);
    const rest = full?.slice((prefix?.length ?? 0) + 1);
    return rest
      ? readPath(bindings.get(key), rest)
      : { values: [bindings.get(key)], isArray: false };
  };

  const currentValue = (name: string, bindings: Bindings): Json => {
    const found = bound(name, bindings);
    if (!found) throw new Error(`current('${name}') used outside its count`);
    return found.isArray ? found.values : found.values[0];
  };

  const lookup = (alias: string, bindings: Bindings) =>
    bound(alias, bindings) ?? readField(resource, alias);

  const fieldValue = (name: string, bindings: Bindings): Json => {
    const found = lookup(name, bindings);
    return found.isArray ? found.values : found.values[0];
  };

  const test = (node: JsonObject, bindings: Bindings): boolean =>
    budget.nested(() => testNode(node, bindings));

  const testNode = (node: JsonObject, bindings: Bindings): boolean => {
    if (Array.isArray(node.allOf)) return node.allOf.every((n) => test(n as JsonObject, bindings));
    if (Array.isArray(node.anyOf)) return node.anyOf.some((n) => test(n as JsonObject, bindings));
    if (node.not) return !test(node.not as JsonObject, bindings);

    const name = Object.keys(node).find((k) => !['field', 'value', 'count'].includes(k));
    const operator = name && OPERATORS.get(name.toLowerCase());
    if (!name || !operator) throw new Error(`Unsupported policy condition: ${name ?? 'none'}`);
    const expected = resolve(node[name], bindings);

    if (node.count) return operator(count(node.count as JsonObject, bindings), expected);
    if ('value' in node) return operator(resolve(node.value, bindings), expected);
    const { values } = lookup(String(resolve(node.field, bindings)), bindings);
    return values.every((v) => operator(v, expected));
  };

  const count = (spec: JsonObject, bindings: Bindings): number => {
    const isField = typeof spec.field === 'string';
    const items = isField
      ? lookup(spec.field as string, bindings).values
      : list(resolve(spec.value, bindings));
    const key = String(isField ? spec.field : (spec.name ?? 'default')).toLowerCase();
    if (!spec.where) return items.length;
    return items.filter((item) =>
      test(spec.where as JsonObject, new Map([...bindings, [key, item]])),
    ).length;
  };

  const matched = test(policy.policyRule.if, new Map());
  const effect = String(resolve(policy.policyRule.then.effect, new Map())).toLowerCase();
  return { matched: matched && effect !== 'disabled', effect };
}
