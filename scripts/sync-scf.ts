/**
 * Downloads the official SCF release and extracts the fields the portal needs.
 * Everything stays in data/scf, which is gitignored: SCF is CC BY-ND 4.0.
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';

const COMMIT = 'ae3e35044018b620f8287042325e8b789a4d9233';
const VERSION = '2026.4';
const URL_ = `https://raw.githubusercontent.com/securecontrolsframework/securecontrolsframework/${COMMIT}/SCF%202026-4%20-%20English%20(en-US)/JSON/scf-full-${VERSION}.json`;
const FULL = `.cache/scf-full-${VERSION}.json`;

const SHA256 = '72a3395a85ed6cada9a979a89cee82b769219f7b6e3b64ea9174865653ec2b11';

const FRAMEWORKS = new Set(['NIST 800-53 R5.2', 'ISO 27001 2022', 'PCI DSS 4.0.1']);

if (!existsSync(FULL)) {
  console.log(`Downloading SCF ${VERSION} (about 38 MB)...`);
  await mkdir('.cache', { recursive: true });
  const res = await fetch(URL_);
  if (!res.ok) throw new Error(`SCF download failed: ${res.status}`);
  await writeFile(`${FULL}.part`, Buffer.from(await res.arrayBuffer()));
  await rename(`${FULL}.part`, FULL);
}

interface RawControl {
  scf_id: string;
  scf_domain: string;
  scf_domain_identifier: string;
  scf_control_name: string;
  description: string;
  mappings: { framework: string; ids: string[] }[];
}
const bytes = await readFile(FULL);
if (createHash('sha256').update(bytes).digest('hex') !== SHA256)
  throw new Error(`${FULL} is not the expected SCF release. Delete it and run this again.`);
const full = JSON.parse(bytes.toString('utf8'));
if (full.metadata.version !== VERSION)
  throw new Error(`Unexpected version ${full.metadata.version}`);

const controls = (full.controls as RawControl[]).map((c) => ({
  id: c.scf_id,
  domain: c.scf_domain_identifier,
  domainName: c.scf_domain,
  name: c.scf_control_name,
  description: c.description,
  mappings: Object.fromEntries(
    c.mappings.filter((m) => FRAMEWORKS.has(m.framework)).map((m) => [m.framework, m.ids]),
  ),
}));
const nist = controls.filter((c) => c.mappings['NIST 800-53 R5.2']?.length).length;
if (!nist) throw new Error('The NIST 800-53 R5 crosswalk is missing from this SCF release');

await mkdir('data/scf', { recursive: true });
await writeFile(
  'data/scf/scf.json',
  JSON.stringify({
    version: VERSION,
    attribution:
      'Secure Controls Framework (SCF), https://securecontrolsframework.com, CC BY-ND 4.0. Control text is unmodified.',
    controls,
  }),
);
console.log(`SCF ${VERSION}: ${controls.length} controls, ${nist} mapped to NIST 800-53 R5`);
