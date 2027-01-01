/**
 * Records the policy aliases whose path does not follow the naming pattern.
 *   npm run export:aliases
 *   npm run export:aliases -- --subscription <id>   when your default one does not allow it
 * Needs `az login` with read access to any subscription. It only runs `az provider show`, and the
 * result is public provider metadata: nothing about your tenant is written.
 */
import { execFile } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { patternPath } from '../packages/policy-engine/src/fields';

const run = promisify(execFile);
const at = process.argv.indexOf('--subscription');
const subscription = at < 0 ? undefined : process.argv[at + 1];
if (at >= 0 && !/^[0-9a-f-]{36}$/i.test(subscription ?? ''))
  throw new Error('--subscription takes a subscription id');
const OUT = 'packages/policy-engine/src/alias-exceptions.json';

const readJson = async (path: string) => JSON.parse(await readFile(path, 'utf8'));

/** Aliases named by `field` conditions or `field()` expressions. */
function aliasesIn(rule: unknown, found: Set<string>) {
  const text = JSON.stringify(rule);
  for (const m of text.matchAll(/(?:"field":"|field\(')(Microsoft\.[^"']+\/[^"']+)/g))
    found.add(m[1]!);
}

const used = new Set<string>();
const { policies } = await readJson('data/azure/policies.json');
for (const p of policies) aliasesIn(p.policyRule, used);
for (const g of await readJson('policies/guardrails.json'))
  if (g.custom) aliasesIn((await readJson(g.custom)).properties.policyRule, used);

// Namespaces go into a command line, so accept only the plain form.
const namespaces = [...new Set([...used].map((a) => a.split('/')[0]!))]
  .filter((n) => /^Microsoft\.[A-Za-z]+$/.test(n))
  .sort();

const live = new Map<string, string[]>();
const skipped: string[] = [];
for (const namespace of namespaces) {
  const args = `provider show --namespace ${namespace} --expand resourceTypes/aliases -o json --only-show-errors${subscription ? ` --subscription ${subscription}` : ''}`;
  try {
    // On Windows the CLI is a .cmd file, which only a shell can start.
    const [file, argv] =
      process.platform === 'win32'
        ? ['cmd.exe', ['/d', '/s', '/c', `az ${args}`]]
        : ['az', args.split(' ')];
    const { stdout } = await run(file, argv, { maxBuffer: 1 << 29 });
    for (const type of JSON.parse(stdout).resourceTypes)
      for (const a of type.aliases ?? []) {
        const paths = [a.defaultPath, ...(a.paths ?? []).map((p: { path: string }) => p.path)];
        live.set(a.name.toLowerCase(), paths.filter(Boolean));
      }
  } catch (error) {
    skipped.push(`${namespace}: ${(error as Error).message.split('\n')[1] ?? 'failed'}`);
  }
}
if (skipped.length === namespaces.length) throw new Error(`Nothing was read. ${skipped[0]}`);

const exceptions: Record<string, string> = {};
let checked = 0;
for (const alias of [...used].sort()) {
  const paths = live.get(alias.toLowerCase());
  if (!paths?.length) continue;
  checked += 1;
  const type = alias.slice(0, alias.lastIndexOf('/'));
  const guess = patternPath(alias, type)?.toLowerCase();
  if (!paths.some((p) => p.toLowerCase() === guess)) exceptions[alias.toLowerCase()] = paths[0]!;
}
await writeFile(OUT, JSON.stringify(exceptions, null, 2) + '\n');
console.log(`${checked} of ${used.size} aliases checked, ${Object.keys(exceptions).length} saved`);
if (skipped.length) console.log(`Skipped:\n  ${skipped.join('\n  ')}`);
