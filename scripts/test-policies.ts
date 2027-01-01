/** Runs every guardrail against the floci-az emulator. Start it first: docker compose up -d */
import { ArmClient } from '@sandbox/arm-client';
import { assignmentSettings, type ArmResource } from '@sandbox/policy-engine';
import { readConfig, ROOT } from '../apps/api/src/config';
import { loadCatalog } from '../apps/api/src/infrastructure/file-catalog';

const { guardrails } = loadCatalog(ROOT);
const arm = new ArmClient(readConfig(process.env).emulatorUrl);
if (!(await arm.online())) {
  console.error(`No emulator at ${arm.baseUrl}. Start it with: docker compose up -d`);
  process.exit(2);
}

const move = (resource: ArmResource, group: string): ArmResource =>
  JSON.parse(
    JSON.stringify(resource).replaceAll(/\/subscriptions\/[^/"]+\/resourceGroups\/[^/"]+/g, group),
  );

// One at a time: samples reuse names that must be unique, such as storage accounts.
const results = [];
for (const g of guardrails) {
  const problems: string[] = [];
  const settings = assignmentSettings(g.definition, g.canDeny ? 'deny' : 'audit');
  try {
    await arm.withPolicy(
      g.id,
      g.definition,
      { ...settings, parameters: { ...g.parameters, ...settings.parameters } },
      async (group) => {
        const created: ArmResource[] = [];
        for (const [kind, samples] of Object.entries(g.samples)) {
          for (const [i, sample] of samples.entries()) {
            const resource = move(sample, group);
            const { status, body } = await arm.putResource(resource);
            if (status < 300) created.push(resource);
            const label = `${kind}[${i}]`;
            const denied = status === 403 && body.error?.code === 'RequestDisallowedByPolicy';
            if (kind === 'bad' && g.canDeny) {
              if (!denied) problems.push(`${label} was not denied (${status})`);
            } else if (status >= 300) {
              problems.push(`${label} failed: ${status} ${body.error?.message ?? ''}`);
            } else if (!g.canDeny) {
              const flagged = (await arm.nonCompliant(group)).includes(resource.id.toLowerCase());
              if (flagged !== (kind === 'bad')) problems.push(`${label} compliance is wrong`);
            }
          }
        }
        for (const resource of created.reverse()) await arm.deleteResource(resource);
      },
    );
  } catch (error) {
    problems.push((error as Error).message);
  }
  results.push({ id: g.id, problems });
}

for (const { id, problems } of results) {
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${id}`);
  for (const p of problems) console.log(`       ${p}`);
}
const failed = results.filter((r) => r.problems.length).length;
console.log(
  `\n${results.length - failed}/${results.length} guardrails behave as expected on the emulator`,
);
process.exit(failed ? 1 : 0);
