import type { Sandbox } from '../domain/interfaces';
import type { explainAccess } from '@sandbox/iam-engine';

/** What the use cases need from the outside world. Adapters live in infrastructure. */
export interface SandboxRepository {
  read(): Readonly<Sandbox>;
  /** Applies a change and saves it. If `change` throws, nothing is changed. */
  update<T>(change: (draft: Sandbox) => T): T;
}

export interface Emulator {
  readonly baseUrl: string;
  online(): Promise<boolean>;
}

export type Clock = () => Date;

export type AccessQuestion = Parameters<typeof explainAccess>[2];
