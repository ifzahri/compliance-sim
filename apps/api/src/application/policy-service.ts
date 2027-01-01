import { mapToScf } from '@sandbox/controls';
import { assess, evaluatePolicy, type Mode, type PolicyDefinition } from '@sandbox/policy-engine';
import {
  assignGuardrail,
  changeMode,
  exempt,
  removeExemption,
  removeGuardrail,
  requireGuardrail,
  rollout,
  tryDeployment,
} from '../domain/policy-rollout';
import { secureScore } from '../domain/posture';

import { scorePolicy } from '../domain/scoring';
import type { Clock, SandboxRepository } from './interfaces';
import type { Catalog } from '../domain/interfaces';
import { PAGE } from './constants';

/** Use cases for the policy guardrail scenario. */
export class PolicyService {
  constructor(
    private readonly catalog: Catalog,
    private readonly sandboxes: SandboxRepository,
    private readonly clock: Clock,
  ) {}

  overview() {
    const sandbox = this.sandboxes.read();
    const { resources, assignments, exemptions, log } = sandbox.policy;
    const current = rollout(sandbox, this.catalog, this.clock());
    return {
      guardrails: this.catalog.guardrails.map(({ samples: _samples, ...g }) => g),
      resources: resources.map((r) => ({ ...r, verdicts: assess(current, r) })),
      assignments,
      exemptions,
      log,
      secureScore: secureScore(sandbox, this.catalog, this.clock()),
      // The expected outcome is part of the solution, so it stays on this side.
      deployments: this.catalog.policy.deployments.map(({ expect: _expect, ...d }) => d),
    };
  }

  searchLibrary(query: string, category?: string, limit = PAGE) {
    const { library, scf } = this.catalog;
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const found = library.filter((p) => {
      const text = `${p.displayName} ${p.description} ${p.id}`.toLowerCase();
      return (!category || p.category === category) && words.every((w) => text.includes(w));
    });
    return {
      total: found.length,
      categories: [...new Set(library.map((p) => p.category))].sort(),
      items: found
        .slice(0, limit)
        .map((p) => ({ ...p, scf: scf ? mapToScf(scf, p.controls).slice(0, 8) : [] })),
    };
  }

  assign(request: { guardrailId: string; scope: string; mode: Mode }) {
    return this.sandboxes.update((s) => assignGuardrail(s, this.catalog, request, this.clock()));
  }

  changeMode(id: string, mode: Mode) {
    return this.sandboxes.update((s) => changeMode(s, this.catalog, id, mode, this.clock()));
  }

  remove(id: string) {
    this.sandboxes.update((s) => removeGuardrail(s, this.catalog, id, this.clock()));
  }

  exempt(request: { assignmentId: string; scope: string; reason: string; days: number }) {
    return this.sandboxes.update((s) => exempt(s, this.catalog, request, this.clock()));
  }

  removeExemption(id: string) {
    this.sandboxes.update((s) => removeExemption(s, id, this.clock()));
  }

  /** A test changes nothing, so it is not logged as a change. */
  deploy(id: string) {
    const { verdicts, allowed } = tryDeployment(
      this.sandboxes.read(),
      this.catalog,
      id,
      this.clock(),
    );
    return { allowed, verdicts };
  }

  /** Runs a guardrail, or an edited copy of its rule, against its samples. */
  test(id: string, policyRule?: PolicyDefinition['policyRule']) {
    const guardrail = requireGuardrail(this.catalog, id);
    const definition = { ...guardrail.definition, ...(policyRule ? { policyRule } : {}) };
    const run = (expected: 'good' | 'bad') =>
      guardrail.samples[expected].map((resource) => {
        try {
          const { parameters } = guardrail;
          const { matched } = evaluatePolicy(definition, resource, { parameters });
          return { expected, resource, matched, ok: matched === (expected === 'bad') };
        } catch (error) {
          return { expected, resource, matched: null, ok: false, error: (error as Error).message };
        }
      });
    return [...run('good'), ...run('bad')];
  }

  score() {
    return scorePolicy(this.sandboxes.read(), this.catalog, this.clock());
  }
}
