import type { ErrorKind } from './interfaces';

/** A rule of the sandbox was broken. The message is safe to show to the user. */
export class DomainError extends Error {
  constructor(
    readonly kind: ErrorKind,
    message: string,
  ) {
    super(message);
  }
}

export const notFound = (what: string) => new DomainError('not-found', `${what} not found`);
export const invalid = (message: string) => new DomainError('invalid', message);
export const conflict = (message: string) => new DomainError('conflict', message);
