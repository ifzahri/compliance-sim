import { withBackground } from '../domain/tenant';
import type { TenantOptions } from '../domain/interfaces';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mapToScf } from '@sandbox/controls';
import { indexRoles, type Role } from '@sandbox/iam-engine';
import { canDeny } from '@sandbox/policy-engine';
import type { ScfCatalog } from '@sandbox/controls';
import type {
  Catalog,
  Framework,
  FrameworkPolicy,
  Guardrail,
  LibraryPolicy,
} from '../domain/interfaces';
import type { GuardrailFile, CustomPolicyFile } from './interfaces';

/** Loads the versioned content in this repository. These files are trusted, unlike requests. */
export function loadCatalog(
  root: string,
  tenant: TenantOptions = { size: 'none', seed: '' },
): Catalog {
  const text = (path: string) => readFileSync(join(root, path), 'utf8');
  const json = <T>(path: string): T => JSON.parse(text(path)) as T;

  const roles = json<Role[]>('data/azure/roles.json');
  const { policies: library } = json<{ policies: LibraryPolicy[] }>('data/azure/policies.json');
  const byId = new Map(library.map((p) => [p.id, p]));
  const inventory = json<{ frameworks: Framework[]; policies: FrameworkPolicy[] }>(
    'data/azure/frameworks.json',
  );
  const scfPath = 'data/scf/scf.json';
  const scf = existsSync(join(root, scfPath)) ? json<ScfCatalog>(scfPath) : null;

  const toGuardrail = (file: GuardrailFile): Guardrail => {
    const custom = file.custom ? json<CustomPolicyFile>(file.custom).properties : undefined;
    const related = byId.get(custom ? (custom.metadata.controlsFrom ?? '') : (file.builtIn ?? ''));
    const definition = custom
      ? { ...custom, id: file.id, version: custom.metadata.version }
      : related;
    if (!definition) throw new Error(`Policy for ${file.id} is missing; run npm run sync:azure`);
    const controls = related?.controls ?? {};
    return {
      id: file.id,
      area: file.area,
      source: custom ? 'Custom' : 'Microsoft built-in',
      definition,
      parameters: file.parameters ?? {},
      canDeny: canDeny(definition),
      controls,
      ...(custom && related ? { controlsFrom: related.displayName } : {}),
      ...(related ? { mappedPolicyId: related.id } : {}),
      scf: scf ? mapToScf(scf, controls) : [],
      samples: json(`policies/tests/${file.area}/${file.id}.json`),
    };
  };

  const accessDir = 'scenarios/01-everyone-is-owner';
  const policyDir = 'scenarios/02-guardrails';
  const scenario: Catalog = {
    tenant: '',
    sources: json('data/azure/sources.json'),
    roles,
    roleIndex: indexRoles(roles),
    library,
    scf,
    guardrails: json<GuardrailFile[]>('policies/guardrails.json').map(toGuardrail),
    frameworks: inventory.frameworks,
    frameworkPolicies: new Map(inventory.policies.map((p) => [p.id, p])),
    access: {
      ticket: text(`${accessDir}/ticket.md`),
      ...json<Pick<Catalog['access'], 'environment' | 'eligible'>>(`${accessDir}/seed.json`),
      solution: json(`${accessDir}/solution.json`),
    },
    policy: {
      ticket: text(`${policyDir}/ticket.md`),
      ...json<Pick<Catalog['policy'], 'resources' | 'assignments' | 'exemptions'>>(
        `${policyDir}/seed.json`,
      ),
      deployments: json(`${policyDir}/deployments.json`),
      solution: json(`${policyDir}/solution.json`),
    },
  };
  return withBackground(scenario, tenant);
}
