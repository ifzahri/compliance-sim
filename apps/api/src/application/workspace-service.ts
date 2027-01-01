import { newSandbox } from '../domain/sandbox';
import { scoreAccess, scorePolicy } from '../domain/scoring';
import type { Clock, Emulator, SandboxRepository } from './interfaces';
import { renderReport } from './report';
import type { Catalog } from '../domain/interfaces';

/** Use cases that span both scenarios. */
export class WorkspaceService {
  constructor(
    private readonly catalog: Catalog,
    private readonly sandboxes: SandboxRepository,
    private readonly clock: Clock,
    private readonly emulator: Emulator,
  ) {}

  async overview() {
    const { scf, sources, roles, library, access, policy } = this.catalog;
    const sandbox = this.sandboxes.read();
    return {
      scf: scf && { version: scf.version, attribution: scf.attribution },
      emulator: { url: this.emulator.baseUrl, online: await this.emulator.online() },
      sources,
      counts: {
        roles: roles.length,
        policies: library.length,
        scfControls: scf?.controls.length ?? 0,
      },
      tickets: { iam: access.ticket, policy: policy.ticket },
      progress: {
        iam: scoreAccess(sandbox, this.catalog).passed,
        policy: scorePolicy(sandbox, this.catalog, this.clock()).passed,
      },
    };
  }

  controls(query: string, domain?: string) {
    const text = query.toLowerCase();
    return (this.catalog.scf?.controls ?? [])
      .filter((c) => !domain || c.domain === domain)
      .filter((c) => `${c.id} ${c.name}`.toLowerCase().includes(text))
      .slice(0, 200)
      .map(({ mappings: _mappings, ...control }) => control);
  }

  report() {
    return renderReport(this.sandboxes.read(), this.catalog, this.clock());
  }

  reset() {
    this.sandboxes.update((s) => void Object.assign(s, newSandbox(this.catalog)));
  }
}
