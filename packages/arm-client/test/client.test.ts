import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PolicyDefinition } from '@sandbox/policy-engine';
import { ArmClient } from '../src/index';

const calls: string[] = [];
let server: Server;
let client: ArmClient;
beforeAll(async () => {
  server = createServer((req, res) => {
    calls.push(`${req.method} ${req.url!.split('?')[0]!.split('/').slice(-2).join('/')}`);
    const denied = req.url!.includes('/blocked');
    res.writeHead(denied ? 403 : 200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(denied ? { error: { code: 'RequestDisallowedByPolicy' } } : {}));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  client = new ArmClient(`http://127.0.0.1:${(server.address() as { port: number }).port}`);
});
afterAll(() => server.close());

const policy = { mode: 'All', parameters: {}, policyRule: {} } as unknown as PolicyDefinition;

describe('ArmClient', () => {
  it('reports a policy denial and cleans up even when the work fails', async () => {
    const settings = { parameters: {}, enforcementMode: 'Default' };
    const res = await client.withPolicy('p', policy, settings, (group) =>
      client.putResource({
        id: `${group}/providers/Microsoft.Sql/servers/blocked`,
        type: 'Microsoft.Sql/servers',
        name: 'blocked',
      }),
    );
    expect(res).toMatchObject({
      status: 403,
      body: { error: { code: 'RequestDisallowedByPolicy' } },
    });
    calls.length = 0;
    await expect(
      client.withPolicy('p', policy, settings, () => Promise.reject(new Error('boom'))),
    ).rejects.toThrow('boom');
    expect(calls.filter((c) => c.startsWith('DELETE'))).toHaveLength(3);
  });

  it.each([
    'https://management.azure.com',
    'https://management.usgovcloudapi.net',
    'http://127.0.0.1.evil.example',
    'file:///etc',
  ])('refuses %s', (url) => expect(() => new ArmClient(url)).toThrow());

  it('refuses a path that switches host', async () => {
    await expect(client.request('GET', '//evil.example/x', '1')).rejects.toThrow(
      'leaves the emulator',
    );
  });

  it('handles an offline emulator', async () => {
    expect(await new ArmClient('http://127.0.0.1:1').online()).toBe(false);
  });
});
