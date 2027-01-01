import type { ArmResource, Json, JsonObject } from './interfaces';
import { EXCEPTIONS, CHILD_ARRAYS, TOP_LEVEL } from './constants';

/** Where an alias points by naming pattern alone. */
export function patternPath(alias: string, type: string): string | undefined {
  const lower = alias.toLowerCase();
  if (TOP_LEVEL.has(lower) || /^(tags|identity|sku)\b/.test(lower)) return alias;
  if (!lower.startsWith(`${type.toLowerCase()}/`)) return undefined;
  let rest = alias.slice(type.length + 1);
  for (const array of CHILD_ARRAYS) {
    if (!rest.toLowerCase().startsWith(`${array.toLowerCase()}.`)) continue;
    const child = rest.slice(array.length + 1);
    if (!TOP_LEVEL.has(child.toLowerCase())) rest = `${array}.properties.${child}`;
  }
  return `properties.${rest}`;
}

export function aliasPath(alias: string, type: string): string | undefined {
  const pattern = patternPath(alias, type);
  // Only aliases of this resource type are replaced, so another type still reads as absent.
  return pattern === undefined ? undefined : (EXCEPTIONS.get(alias.toLowerCase()) ?? pattern);
}

const isObject = (v: Json): v is JsonObject =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function get(value: Json, key: string): Json {
  if (!isObject(value)) return undefined;
  const found = Object.keys(value).find((k) => k.toLowerCase() === key.toLowerCase());
  return found === undefined ? undefined : value[found];
}

/** Reads a path. `[*]` fans out, so the result is an array of values. */
export function readPath(root: Json, path: string): { values: Json[]; isArray: boolean } {
  let values: Json[] = [root];
  let isArray = false;
  for (const segment of path.split('.')) {
    const each = segment.endsWith('[*]');
    const key = each ? segment.slice(0, -3) : segment;
    values = values.map((v) => (key === '' ? v : get(v, key)));
    if (each) {
      isArray = true;
      values = values.flatMap((v) => (Array.isArray(v) ? v : []));
    }
  }
  return { values, isArray };
}

export function readField(resource: ArmResource, alias: string) {
  const path = aliasPath(alias, resource.type);
  return path === undefined ? { values: [undefined], isArray: false } : readPath(resource, path);
}
