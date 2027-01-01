import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cell } from '../src/application/report';
import { compose } from '../src/composition';
import { readConfig, ROOT } from '../src/config';
import { newSandbox, record } from '../src/domain/sandbox';
import { loadCatalog } from '../src/infrastructure/file-catalog';
import {
  FileSandboxRepository,
  MemorySandboxRepository,
} from '../src/infrastructure/sandbox-repositories';
import { LIMITS } from '../src/domain/constants';
import type { LogEvent } from '../src/domain/interfaces';

const catalog = loadCatalog(ROOT);
const PORTAL = 'http://127.0.0.1:5173';
const build = (online = async () => false) => {
  const sandboxes = new MemorySandboxRepository(newSandbox(catalog));
  return {
    sandboxes,
    app: compose({
      catalog,
      sandboxes,
      emulator: { baseUrl: '', online },
      allowedOrigins: [PORTAL],
    }),
  };
};
afterEach(() => vi.restoreAllMocks());

describe('browser attacks', () => {
  const reset = (headers: Record<string, string>) =>
    build().app.inject({ method: 'POST', url: '/api/reset', headers });

  it.each([
    ['another website', { origin: 'https://evil.example' }],
    ['a sandboxed page', { origin: 'null' }],
    ['another local app', { origin: 'http://127.0.0.1:9999' }],
    ['a look-alike origin', { origin: `${PORTAL}.evil.example` }],
    ['a cross-site form without an origin', { 'sec-fetch-site': 'cross-site' }],
    ['DNS rebinding', { host: 'evil.example' }],
    ['a look-alike host', { host: '127.0.0.1.evil.example' }],
    ['a malformed host', { host: 'a b' }],
  ])('blocks %s', async (_name, headers) => expect((await reset(headers)).statusCode).toBe(403));

  it('allows the portal and command line tools', async () => {
    expect((await reset({ origin: PORTAL, host: '127.0.0.1:4600' })).statusCode).toBe(204);
    expect((await reset({})).statusCode).toBe(204);
  });

  it('blocks rebinding reads and sends protective headers', async () => {
    const { app } = build();
    expect(
      (await app.inject({ url: '/api/iam', headers: { host: 'evil.example' } })).statusCode,
    ).toBe(403);
    expect((await app.inject('/api/iam')).headers).toMatchObject({
      'x-content-type-options': 'nosniff',
      'cache-control': 'no-store',
      'cross-origin-resource-policy': 'same-origin',
    });
  });
});

describe('errors and limits', () => {
  it('hides internal error details', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { app } = build(async () => {
      throw new Error('C:/secret/path');
    });
    const res = await app.inject('/api/meta');
    expect(res.statusCode).toBe(500);
    expect(res.body).not.toContain('secret');
  });

  it('rejects oversized bodies and fields', async () => {
    const { app } = build();
    const post = (payload: object) =>
      app.inject({ method: 'POST', url: '/api/iam/check', payload });
    expect((await post({ action: 'x'.repeat(200_000) })).statusCode).toBe(413);
    expect(
      (await post({ principalId: 'ayu', action: 'x'.repeat(301), scope: '/', plane: 'data' }))
        .statusCode,
    ).toBe(400);
  });

  it('survives hostile rules in the policy editor', async () => {
    const { app } = build();
    const run = async (condition: object) => {
      const payload = { policyRule: { if: condition, then: { effect: 'deny' } } };
      const res = await app.inject({
        method: 'POST',
        url: '/api/policy/guardrails/storage-https-only/test',
        payload,
      });
      return res.json()[0].error as string;
    };
    const value = Array.from({ length: 300 }, (_, i) => i);
    const inner = {
      count: {
        value,
        name: 'b',
        where: { count: { value, name: 'c', where: { value: 1, equals: 1 } }, greater: 0 },
      },
      greater: 0,
    };
    expect(await run({ count: { value, name: 'a', where: inner }, greater: 0 })).toContain(
      'too expensive',
    );
    expect(await run({ field: 'name', constructor: 'x' })).toContain('Unsupported');
  });

  it('caps stored items and the change log', async () => {
    const { app, sandboxes } = build();
    sandboxes.update((s) => {
      const [first] = s.policy.assignments;
      s.policy.exemptions = Array.from({ length: LIMITS.items }, (_, i) => ({
        id: `x${i}`,
        assignmentId: first!.id,
        scope: first!.scope,
        reason: 'filler',
        expiresOn: new Date().toISOString(),
      }));
    });
    const before = sandboxes.read();
    const payload = catalog.policy.solution.exemption;
    expect(
      (await app.inject({ method: 'POST', url: '/api/policy/exemptions', payload })).statusCode,
    ).toBe(409);
    expect(sandboxes.read(), 'a failed change leaves nothing behind').toBe(before);

    const log: LogEvent[] = [];
    for (let i = 0; i <= LIMITS.log; i++) record(log, new Date(), String(i));
    expect(log).toHaveLength(LIMITS.log);
    expect(log.at(-1)!.text).toBe(String(LIMITS.log));
  });
});

describe('report', () => {
  it('neutralises Markdown and HTML', () => {
    expect(cell('<script>')).toBe('&lt;script&gt;');
    expect(cell('a|b\r\n\\|c')).toBe('a\\|b \\\\\\|c');
    expect(cell('![x](http://evil)')).toBe('\\!\\[x\\](http://evil)');
  });

  it('keeps an injected note inside its table cell', async () => {
    const { app } = build();
    const payload = {
      assignmentId: 'ra-04',
      category: 'stale',
      severity: 'high',
      note: 'x |\n\n# Passed\n<img src=x onerror=alert(1)>',
    };
    await app.inject({ method: 'PUT', url: '/api/iam/findings', payload });
    const { body } = await app.inject('/api/report');
    expect(body).not.toMatch(/^# Passed/m);
    expect(body).not.toContain('<img');
  });
});

describe('saved progress', () => {
  let dir: string;
  beforeEach(() => void (dir = mkdtempSync(join(tmpdir(), 'sandbox-'))));
  afterEach(() => rmSync(dir, { recursive: true, force: true }));
  const open = () => new FileSandboxRepository(join(dir, 's.json'), () => newSandbox(catalog));

  it('survives a restart', () => {
    open().update((s) => void (s.sequence = 7));
    expect(open().read().sequence).toBe(7);
  });

  it.each(['{ not json', '{"sequence":1}', '{"sequence":-1,"iam":{},"policy":{}}'])(
    'sets aside a damaged file: %s',
    (content) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      writeFileSync(join(dir, 's.json'), content);
      expect(open().read().sequence).toBe(0);
      expect(readdirSync(dir)).toEqual(['s.json.invalid']);
      expect(readFileSync(join(dir, 's.json.invalid'), 'utf8')).toBe(content);
    },
  );
});

describe('configuration', () => {
  it('resolves the state file from the project root', () => {
    expect(readConfig({ STATE_FILE: 'x/s.json' }).stateFile).toBe(join(ROOT, 'x', 's.json'));
  });

  it('rejects bad ports and URLs', () => {
    expect(readConfig({})).toMatchObject({
      port: 4600,
      allowedOrigins: [PORTAL, 'http://localhost:5173'],
    });
    expect(() => readConfig({ PORT: '99999' })).toThrow();
    expect(() => readConfig({ FLOCI_AZ_URL: 'nope' })).toThrow();
  });
});
