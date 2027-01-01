/**
 * Builds data/azure from public Microsoft and NIST content. No Azure sign-in is used.
 *   npm run sync:azure             rebuild from the pinned commits
 *   npm run sync:azure -- --latest move the pins to upstream HEAD and print what changed
 */
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const OUT = 'data/azure';
const CACHE = '.cache';
const latest = process.argv.includes('--latest');

interface Source {
  repo: string;
  commit: string;
  date: string;
  licence: string;
  paths: string[];
}

const CATEGORIES = [
  'Storage',
  'Key Vault',
  'Network',
  'Compute',
  'SQL',
  'Kubernetes',
  'Kubernetes service',
  'Security Center',
];

/** Single definitions needed from other categories, for their control mappings. */
const EXTRA = ['Guest Configuration/LinuxNoPasswordForSSH_AINE.json'];

const INITIATIVES: Record<string, { file: string; prefix: string }> = {
  'NIST 800-53 R5': {
    file: 'Regulatory Compliance/NIST_SP_800-53_R5.json',
    prefix: 'NIST_SP_800-53_R5_',
  },
  'CIS Azure 3.0.0': {
    file: 'Regulatory Compliance/CIS_Azure_Foundations_v3.0.0.json',
    prefix: 'CIS_Azure_Foundations_v3.0.0_',
  },
  'ISO 27001 2022': {
    file: 'Regulatory Compliance/ISO_IEC_27001_2022.json',
    prefix: 'ISO_IEC_27001_2022_',
  },
  'PCI DSS 4.0.1': {
    file: 'Regulatory Compliance/PCI_DSS_v4.0.1.json',
    prefix: 'PCI_DSS_v4.0.1_',
  },
  MCSB: { file: 'Security Center/MCSBv2.json', prefix: 'Azure_Security_Benchmark_v3.0_' },
};

const readJson = async (path: string) =>
  JSON.parse((await readFile(path, 'utf8')).replace(/^\uFEFF/, ''));

async function checkout(name: string, src: Source): Promise<void> {
  // These values become Git arguments, so accept only the exact expected forms.
  if (
    !/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\.git$/.test(src.repo) ||
    !/^[0-9a-f]{40}$/.test(src.commit)
  )
    throw new Error(`Unexpected source for ${name} in sources.json`);
  const dir = join(CACHE, name);
  const git = async (...args: string[]) =>
    (await run('git', ['-C', dir, ...args], { maxBuffer: 1 << 26 })).stdout.trim();
  if (!existsSync(join(dir, '.git'))) {
    await mkdir(dir, { recursive: true });
    await git('init', '-q');
    await git('remote', 'add', 'origin', src.repo);
    await git('sparse-checkout', 'set', ...src.paths);
  }
  const head = await git('rev-parse', 'HEAD').catch(() => '');
  if (!latest && head === src.commit) return;
  await git(
    'fetch',
    '-q',
    '--depth=1',
    '--filter=blob:none',
    'origin',
    latest ? 'HEAD' : src.commit,
  );
  await git('checkout', '-q', '--detach', 'FETCH_HEAD');
  src.commit = await git('rev-parse', 'HEAD');
  src.date = await git('log', '-1', '--format=%cI');
}

async function buildRoles() {
  const dir = join(CACHE, 'azure-builtin-roles/azure-roles');
  const files = (await readdir(dir)).filter((f) => f.endsWith('.json'));
  const roles = await Promise.all(files.map((f) => readJson(join(dir, f))));
  return roles
    .map((r) => ({
      id: r.name,
      name: r.roleName,
      description: r.description,
      permissions: r.permissions.map((p: Record<string, unknown>) => ({
        actions: p.actions,
        notActions: p.notActions,
        dataActions: p.dataActions,
        notDataActions: p.notDataActions,
        ...(p.condition ? { condition: p.condition } : {}),
      })),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

async function buildPolicies() {
  const root = join(CACHE, 'azure-policy/built-in-policies');
  const controls: Record<string, Record<string, string[]>> = {};
  const initiatives = await Promise.all(
    Object.entries(INITIATIVES).map(async ([framework, { file, prefix }]) => {
      const { properties } = await readJson(join(root, 'policySetDefinitions', file));
      for (const def of properties.policyDefinitions) {
        const id = def.policyDefinitionId.split('/').pop();
        const ids = (def.groupNames ?? [])
          .filter((g: string) => g.startsWith(prefix))
          .map((g: string) => g.slice(prefix.length));
        if (!ids.length) continue;
        const entry = (controls[id] ??= {});
        entry[framework] = [...new Set([...(entry[framework] ?? []), ...ids])].sort();
      }
      return {
        framework,
        displayName: properties.displayName,
        version: properties.metadata.version,
      };
    }),
  );
  const listed = await Promise.all(
    CATEGORIES.map(async (category) =>
      (await readdir(join(root, 'policyDefinitions', category)))
        .filter((f) => f.endsWith('.json'))
        .map((f) => `${category}/${f}`),
    ),
  );
  const policies = await Promise.all(
    [...listed.flat(), ...EXTRA].sort().map(async (file) => {
      const { name, properties: p } = await readJson(join(root, 'policyDefinitions', file));
      return {
        id: name as string,
        file,
        category: p.metadata.category,
        displayName: p.displayName,
        description: p.description,
        version: p.metadata.version,
        deprecated: Boolean(p.metadata.deprecated),
        mode: p.mode,
        parameters: p.parameters ?? {},
        policyRule: p.policyRule,
        // Initiatives load concurrently, so sort for a stable file.
        controls: Object.fromEntries(Object.entries(controls[name] ?? {}).sort()),
      };
    }),
  );
  return { initiatives, policies };
}

const GITHUB = 'https://github.com/Azure/azure-policy/blob';

/** The part of an ARM id or name after the last slash. */
const lastPart = (id: string) => id.split('/').pop()!;

/** Every built-in definition for public Azure, by id. */
async function allDefinitions() {
  const root = join(CACHE, 'azure-policy/built-in-policies/policyDefinitions');
  const files = (await readdir(root, { recursive: true }))
    .map((f) => f.replaceAll('\\', '/'))
    .filter((f) => f.endsWith('.json') && !f.startsWith('Azure Government/'));
  const entries = await Promise.all(
    files.map(async (file) => {
      const { name, properties } = await readJson(join(root, file));
      return [name as string, { file, ...properties }] as const;
    }),
  );
  return new Map(entries);
}

/** What a definition can do, in lower case, without `disabled`. */
function effectsOf(p: {
  policyRule: { then: { effect: string } };
  parameters?: Record<string, { allowedValues?: string[]; defaultValue?: string }>;
}): string[] {
  const { effect } = p.policyRule.then;
  const name = /^\[parameters\('([^']+)'\)\]$/.exec(effect)?.[1];
  const parameter = name ? p.parameters?.[name] : undefined;
  const values = parameter ? (parameter.allowedValues ?? [parameter.defaultValue]) : [effect];
  const known = values.filter((v) => v && !v.startsWith('[')).map((v) => v!.toLowerCase());
  return [...new Set(known)].filter((v) => v !== 'disabled').sort();
}

interface Labels {
  groups: Record<string, string>;
  controls: Record<string, string>;
}
type Entry = { id: string; title: string; group: string };

/** CIS and ISO wording is copyrighted, so those use our own labels. See data/frameworks. */
async function labelled(file: string): Promise<Entry[]> {
  const { groups, controls }: Labels = await readJson(join('data/frameworks', file));
  return Object.entries(controls).map(([id, title]) => {
    const parts = id.split('.');
    const keys = parts.map((_, i) => parts.slice(0, parts.length - i).join('.'));
    const key = keys.find((k) => k in groups);
    if (!key) throw new Error(`${file}: ${id} belongs to no group`);
    return { id, title, group: groups[key]! };
  });
}

interface OscalControl {
  title: string;
  props: { name: string; value: string; class?: string }[];
  controls?: OscalControl[];
}

async function nistControls(): Promise<Entry[]> {
  const file = 'nist-oscal/nist.gov/SP800-53/rev5/json/NIST_SP-800-53_rev5_catalog.json';
  const { catalog } = await readJson(join(CACHE, file));
  return catalog.groups.flatMap((g: { id: string; title: string; controls: OscalControl[] }) =>
    g.controls
      .flatMap((c) => [c, ...(c.controls ?? []).map((e) => ({ ...e, parent: c.title }))])
      .filter((c) => !c.props.some((p) => p.name === 'status' && p.value === 'withdrawn'))
      .map((c) => ({
        id: c.props.find((p) => p.name === 'label' && !p.class)!.value,
        title: 'parent' in c ? `${c.parent}: ${c.title}` : c.title,
        group: `${g.id.toUpperCase()}: ${g.title}`,
      })),
  );
}

const FRAMEWORKS = [
  {
    id: 'cis-azure',
    name: 'CIS Azure Foundations',
    version: '3.0.0',
    url: 'https://www.cisecurity.org/benchmark/azure',
    officialTitles: false,
    complete: false,
    entries: () => labelled('cis-azure-3.0.0.json'),
    initiatives: [
      {
        file: 'CIS_Azure_Foundations_v3.0.0.json',
        prefix: 'CIS_Azure_Foundations_v3.0.0_',
        add: '',
      },
    ],
  },
  {
    id: 'nist-800-53',
    name: 'NIST SP 800-53',
    version: 'Rev. 5',
    url: 'https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final',
    officialTitles: true,
    complete: true,
    entries: nistControls,
    initiatives: [{ file: 'NIST_SP_800-53_R5.json', prefix: 'NIST_SP_800-53_R5_', add: '' }],
  },
  {
    id: 'iso-27001',
    name: 'ISO/IEC 27001',
    version: '2022',
    url: 'https://www.iso.org/standard/27001',
    officialTitles: false,
    complete: true,
    entries: () => labelled('iso-27001-2022.json'),
    // Annex A of ISO 27001 lists the ISO 27002 controls, which Microsoft maps separately.
    initiatives: [
      { file: 'ISO_IEC_27001_2022.json', prefix: 'ISO_IEC_27001_2022_', add: '' },
      { file: 'ISO_IEC_27002_2022.json', prefix: 'ISO_IEC_27002_2022_', add: 'A.' },
    ],
  },
];

/** Joins each framework's controls with the Azure policies Microsoft maps to them. */
async function buildFrameworks(commit: string) {
  const definitions = await allDefinitions();
  const used = new Set<string>();
  const frameworks = [];
  for (const { entries, initiatives, ...about } of FRAMEWORKS) {
    const controls = await entries();
    const links = new Map(controls.map((c) => [c.id, new Set<string>()]));
    const sets = [];
    for (const { file, prefix, add } of initiatives) {
      const path = join(CACHE, 'azure-policy/built-in-policies/policySetDefinitions');
      const set = await readJson(join(path, 'Regulatory Compliance', file));
      const { displayName, metadata, policyDefinitions, policyDefinitionGroups } = set.properties;
      const groups: string[] = policyDefinitionGroups.map((g: { name: string }) => g.name);
      for (const group of groups) {
        // CIS lists its section headings as groups too, for example 3.1 above 3.1.14.
        const heading = groups.some((g) => g.startsWith(`${group}.`));
        const id = add + group.slice(prefix.length);
        if (!group.startsWith(prefix) || (!heading && !links.has(id)))
          throw new Error(`${file}: control ${group} is not in the ${about.name} inventory`);
      }
      const effects = new Set<string>();
      for (const { policyDefinitionId, groupNames = [] } of policyDefinitions) {
        const id = lastPart(policyDefinitionId);
        const definition = definitions.get(id);
        if (!definition) throw new Error(`${file}: policy ${id} was not found`);
        used.add(id);
        effectsOf(definition).forEach((e) => effects.add(e));
        for (const group of groupNames) links.get(add + group.slice(prefix.length))?.add(id);
      }
      sets.push({
        id: set.name,
        displayName,
        version: metadata.version,
        // Azure refuses an assignment of these effects without a managed identity.
        needsIdentity: effects.has('modify') || effects.has('deployifnotexists'),
      });
    }
    frameworks.push({
      ...about,
      initiatives: sets,
      controls: controls.map((c) => ({ ...c, policies: [...links.get(c.id)!].sort() })),
    });
  }
  const policies = [...used].sort().map((id) => {
    const p = definitions.get(id)!;
    const effects = effectsOf(p);
    return {
      id,
      displayName: p.displayName,
      description: p.description,
      service: p.metadata.category,
      effects,
      manual: effects.includes('manual'),
      url: `${GITHUB}/${commit}/built-in-policies/policyDefinitions/${encodeURI(p.file)}`,
    };
  });
  return { frameworks, policies };
}

async function diff(file: string, next: { id: string; name?: string; displayName?: string }[]) {
  if (!existsSync(file)) return;
  const raw = await readJson(file);
  const prev: typeof next = raw.policies ?? raw;
  const label = (x: (typeof next)[number]) => x.name ?? x.displayName ?? x.id;
  const before = new Map(prev.map((x) => [x.id, JSON.stringify(x)]));
  const after = new Set(next.map((x) => x.id));
  const added = next.filter((x) => !before.has(x.id)).map(label);
  const changed = next
    .filter((x) => before.has(x.id) && before.get(x.id) !== JSON.stringify(x))
    .map(label);
  const removed = prev.filter((x) => !after.has(x.id)).map(label);
  console.log(`${file}: +${added.length} ~${changed.length} -${removed.length}`);
  for (const [sign, list] of [
    ['+', added],
    ['~', changed],
    ['-', removed],
  ] as const)
    for (const item of list.slice(0, 20)) console.log(`  ${sign} ${item}`);
}

const sources: Record<string, Source> = await readJson(join(OUT, 'sources.json'));
await Promise.all(Object.entries(sources).map(([name, src]) => checkout(name, src)));
const [roles, policies, inventory] = await Promise.all([
  buildRoles(),
  buildPolicies(),
  buildFrameworks(sources['azure-policy']!.commit),
]);
await diff(join(OUT, 'roles.json'), roles);
await diff(join(OUT, 'policies.json'), policies.policies);

const lines = (items: unknown[]) => `[\n${items.map((i) => JSON.stringify(i)).join(',\n')}\n]`;
await writeFile(join(OUT, 'roles.json'), lines(roles) + '\n');
await writeFile(
  join(OUT, 'policies.json'),
  `{"initiatives":${JSON.stringify(policies.initiatives)},\n"policies":${lines(policies.policies)}}\n`,
);
const frameworks = inventory.frameworks.map(
  ({ controls, ...about }) =>
    `${JSON.stringify(about).slice(0, -1)},"controls":${lines(controls)}}`,
);
await writeFile(
  join(OUT, 'frameworks.json'),
  `{"frameworks":[${frameworks.join(',\n')}],\n"policies":${lines(inventory.policies)}}\n`,
);
await writeFile(join(OUT, 'sources.json'), JSON.stringify(sources, null, 2) + '\n');
await Promise.all(
  Object.keys(sources).map(async (name) => {
    const file = (await readdir(join(CACHE, name))).find((f) => /^licen[cs]e/i.test(f));
    if (file) await copyFile(join(CACHE, name, file), join(OUT, `LICENSE-${name}`));
  }),
);
console.log(`${roles.length} roles, ${policies.policies.length} policy definitions`);
for (const { name, version, controls } of inventory.frameworks)
  console.log(`${name} ${version}: ${controls.length} controls`);
