import { type ErrorKind } from '../domain/interfaces';

export const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]']);

export const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export const STATUS: Record<ErrorKind, number> = { 'not-found': 404, invalid: 400, conflict: 409 };
