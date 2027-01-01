import { notFound } from '../domain/errors';
import { controlStatuses, requireFramework } from '../domain/frameworks';
import type { Clock, SandboxRepository } from './interfaces';
import type { Catalog } from '../domain/interfaces';

/** Use cases for the CIS, NIST and ISO control inventory. */
export class FrameworkService {
  constructor(
    private readonly catalog: Catalog,
    private readonly sandboxes: SandboxRepository,
    private readonly clock: Clock,
  ) {}

  list() {
    return this.catalog.frameworks.map(({ controls, ...about }) => ({
      ...about,
      total: controls.length,
    }));
  }

  controls(frameworkId: string) {
    return this.statuses(frameworkId).map(({ control, coverage, policies, guardrails }) => ({
      id: control.id,
      title: control.title,
      group: control.group,
      coverage,
      policies: policies.filter((p) => !p.manual).map((p) => p.displayName),
      attestations: policies.filter((p) => p.manual).length,
      guardrails: guardrails.length,
      assigned: guardrails.filter((g) => g.mode).length,
      nonCompliant: new Set(guardrails.flatMap((g) => g.nonCompliant)).size,
    }));
  }

  control(frameworkId: string, controlId: string) {
    const found = this.statuses(frameworkId).find((s) => s.control.id === controlId);
    if (!found) throw notFound('Control');
    const { control, coverage, policies, guardrails } = found;
    const { id, title, group } = control;
    return { id, title, group, coverage, policies, guardrails };
  }

  private statuses(frameworkId: string) {
    const framework = requireFramework(this.catalog, frameworkId);
    return controlStatuses(this.sandboxes.read(), this.catalog, framework, this.clock());
  }
}
