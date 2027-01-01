import type { Budget } from './budget';
import type { Json, Node, Scope } from './interfaces';
import { MAX_LENGTH } from './constants';

const TOKEN = /\s*(?:'((?:[^']|'')*)'|(-?\d+)|([A-Za-z_][\w]*)|([(),.]))/y;

export function parse(source: string): Node {
  if (source.length > MAX_LENGTH) throw new Error('The policy expression is too long');
  let pos = 0;
  type Token = { text: string; type: 'string' | 'number' | 'id' | 'punct' };
  const read = (): Token | undefined => {
    if (source.slice(pos).trim() === '') return undefined;
    TOKEN.lastIndex = pos;
    const m = TOKEN.exec(source);
    if (!m) throw new Error(`Cannot parse expression at ${pos}: ${source}`);
    pos = TOKEN.lastIndex;
    if (m[1] !== undefined) return { type: 'string', text: m[1].replaceAll("''", "'") };
    if (m[2] !== undefined) return { type: 'number', text: m[2] };
    if (m[3] !== undefined) return { type: 'id', text: m[3] };
    return { type: 'punct', text: m[4]! };
  };
  let token = read();
  const next = () => {
    const t = token;
    token = read();
    return t;
  };
  const expect = (text: string) => {
    if (next()?.text !== text) throw new Error(`Expected '${text}' in expression: ${source}`);
  };
  const expr = (): Node => {
    const t = next();
    if (!t) throw new Error(`Unexpected end of expression: ${source}`);
    let node: Node;
    if (t.type === 'string') node = { kind: 'literal', value: t.text };
    else if (t.type === 'number') node = { kind: 'literal', value: Number(t.text) };
    else if (t.type === 'id') {
      const args: Node[] = [];
      expect('(');
      if (token?.text !== ')' || token.type !== 'punct') {
        args.push(expr());
        while (token?.type === 'punct' && token.text === ',') {
          next();
          args.push(expr());
        }
      }
      expect(')');
      node = { kind: 'call', name: t.text.toLowerCase(), args };
    } else throw new Error(`Unexpected '${t.text}' in expression: ${source}`);
    while (token?.type === 'punct' && token.text === '.') {
      next();
      node = { kind: 'member', target: node, key: next()?.text ?? '' };
    }
    return node;
  };
  const root = expr();
  if (token) throw new Error(`Unexpected '${token.text}' in expression: ${source}`);
  return root;
}

const truthy = (v: Json) => v === true || (typeof v === 'string' && v.toLowerCase() === 'true');
const same = (a: Json, b: Json) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export function evaluateExpression(node: Node, scope: Scope, budget: Budget): Json {
  return budget.nested(() => evaluateNode(node, scope, budget));
}

function evaluateNode(node: Node, scope: Scope, budget: Budget): Json {
  if (node.kind === 'literal') return node.value;
  if (node.kind === 'member') {
    const target = evaluateExpression(node.target, scope, budget);
    return typeof target === 'object' &&
      target !== null &&
      !Array.isArray(target) &&
      Object.hasOwn(target, node.key)
      ? target[node.key]
      : undefined;
  }
  const arg = (i: number): Json => {
    const n = node.args[i];
    return n ? evaluateExpression(n, scope, budget) : undefined;
  };
  const str = (i: number) => String(arg(i) ?? '');
  switch (node.name) {
    case 'parameters':
      return scope.parameters(str(0));
    case 'field':
      return scope.field(str(0));
    case 'current':
      return scope.current(node.args.length ? str(0) : undefined);
    case 'resourcegroup':
      return scope.resourceGroup;
    case 'requestcontext':
      return { apiVersion: scope.apiVersion };
    case 'if':
      return truthy(arg(0)) ? arg(1) : arg(2);
    case 'and':
      return node.args.every((_, i) => truthy(arg(i)));
    case 'or':
      return node.args.some((_, i) => truthy(arg(i)));
    case 'not':
      return !truthy(arg(0));
    case 'equals':
      return same(arg(0), arg(1));
    case 'less':
      return Number(arg(0)) < Number(arg(1));
    case 'lessorequals':
      return Number(arg(0)) <= Number(arg(1));
    case 'greater':
      return Number(arg(0)) > Number(arg(1));
    case 'greaterorequals':
      return Number(arg(0)) >= Number(arg(1));
    case 'empty': {
      const v = arg(0);
      return v == null || (typeof v === 'object' ? Object.keys(v).length === 0 : v === '');
    }
    case 'length': {
      const v = arg(0);
      return Array.isArray(v) || typeof v === 'string' ? v.length : 0;
    }
    case 'contains': {
      const v = arg(0);
      const wanted = arg(1);
      if (Array.isArray(v)) return v.some((x) => same(x, wanted));
      if (typeof v === 'object' && v !== null) return Object.hasOwn(v, String(wanted));
      return String(v ?? '').includes(String(wanted));
    }
    case 'split':
      return str(0).split(str(1));
    case 'first':
    case 'last': {
      const v = arg(0);
      if (!Array.isArray(v) && typeof v !== 'string') return undefined;
      return node.name === 'first' ? v[0] : v[v.length - 1];
    }
    case 'int': {
      const n = Number.parseInt(str(0), 10);
      if (Number.isNaN(n)) throw new Error(`int() cannot convert '${str(0)}'`);
      return n;
    }
    case 'tolower':
      return str(0).toLowerCase();
    case 'concat':
      return node.args.map((_, i) => str(i)).join('');
    default:
      throw new Error(`Unsupported policy function: ${node.name}()`);
  }
}
