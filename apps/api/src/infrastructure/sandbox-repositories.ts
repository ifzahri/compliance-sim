import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { SandboxRepository } from '../application/interfaces';
import { parseSandbox } from './sandbox-schema';
import type { Sandbox } from '../domain/interfaces';

export class MemorySandboxRepository implements SandboxRepository {
  constructor(private current: Sandbox) {}

  read(): Readonly<Sandbox> {
    return this.current;
  }

  update<T>(change: (draft: Sandbox) => T): T {
    const draft = structuredClone(this.current);
    const result = change(draft);
    this.persist(draft);
    this.current = draft;
    return result;
  }

  protected persist(_next: Sandbox): void {}
}

export class FileSandboxRepository extends MemorySandboxRepository {
  constructor(
    private readonly file: string,
    fresh: () => Sandbox,
  ) {
    const start = fresh();
    const saved = load(file);
    super(saved?.tenant === start.tenant ? saved : start);
    // Progress from another tenant is kept aside rather than overwritten.
    if (saved && saved.tenant !== start.tenant) {
      renameSync(file, `${file}.previous`);
      console.warn(`The tenant settings changed. Earlier progress is in ${file}.previous.`);
    }
  }
  /** Writes a full copy, then swaps it in, so a crash cannot leave half a file. */
  protected override persist(next: Sandbox): void {
    mkdirSync(dirname(this.file), { recursive: true, mode: 0o700 });
    const temporary = `${this.file}.tmp`;
    writeFileSync(temporary, JSON.stringify(next, null, 2), { mode: 0o600 });
    renameSync(temporary, this.file);
  }
}

function load(file: string): Sandbox | undefined {
  if (!existsSync(file)) return undefined;
  try {
    return parseSandbox(JSON.parse(readFileSync(file, 'utf8')));
  } catch {
    const backup = `${file}.invalid`;
    renameSync(file, backup);
    console.warn(`Saved progress could not be read. It was moved to ${backup}; starting fresh.`);
    return undefined;
  }
}
