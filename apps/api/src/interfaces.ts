import { type Catalog } from './domain/interfaces';
import { type SandboxRepository, type Emulator, type Clock } from './application/interfaces';

export interface Dependencies {
  catalog: Catalog;
  sandboxes: SandboxRepository;
  emulator: Emulator;
  clock?: Clock;
  allowedOrigins: readonly string[];
}
