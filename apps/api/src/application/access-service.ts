import { explainAccess, grantsFor, takeovers, type Assignment } from '@sandbox/iam-engine';
import { assignRole, deleteFinding, recordFinding, removeRole } from '../domain/access-review';
import { notFound } from '../domain/errors';
import { scoreAccess } from '../domain/scoring';
import type { Clock, SandboxRepository, AccessQuestion } from './interfaces';
import type { Catalog, Finding } from '../domain/interfaces';

/** Use cases for the access review scenario. */
export class AccessService {
  constructor(
    private readonly catalog: Catalog,
    private readonly sandboxes: SandboxRepository,
    private readonly clock: Clock,
  ) {}

  overview() {
    const { environment, findings, removed, log } = this.sandboxes.read().iam;
    return { ...environment, eligible: this.catalog.access.eligible, findings, removed, log };
  }

  roles() {
    return this.catalog.roles.map(({ name, description }) => ({ name, description }));
  }

  role(name: string) {
    const role = this.catalog.roleIndex.get(name);
    if (!role) throw notFound('Role');
    return role;
  }

  accessOf(principalId: string) {
    const { environment } = this.sandboxes.read().iam;
    const hops = takeovers(environment, this.catalog.roleIndex, principalId);
    return {
      grants: grantsFor(environment, principalId),
      takeovers: hops.map((h) => ({ ...h, grants: grantsFor(environment, h.to) })),
    };
  }

  check(question: AccessQuestion) {
    const { environment } = this.sandboxes.read().iam;
    const grants = explainAccess(environment, this.catalog.roleIndex, question);
    // A denial for a misspelt action reads as "safe", so say when no role mentions its resource type.
    const prefix = question.action.slice(0, question.action.lastIndexOf('/') + 1).toLowerCase();
    const recognised = this.catalog.roles.some((role) =>
      role.permissions.some((p) =>
        (question.plane === 'data' ? p.dataActions : p.actions)?.some((a) =>
          a.toLowerCase().startsWith(prefix),
        ),
      ),
    );
    return { allowed: grants.length > 0, grants, recognised };
  }

  assign(request: Pick<Assignment, 'principalId' | 'role' | 'scope'>) {
    return this.sandboxes.update((s) => assignRole(s, this.catalog, request, this.clock()));
  }

  remove(id: string) {
    return this.sandboxes.update((s) => removeRole(s, id, this.clock()));
  }

  recordFinding(finding: Finding) {
    return this.sandboxes.update((s) => recordFinding(s, this.catalog, finding));
  }

  deleteFinding(assignmentId: string) {
    this.sandboxes.update((s) => deleteFinding(s, assignmentId));
  }

  score() {
    return scoreAccess(this.sandboxes.read(), this.catalog);
  }
}
