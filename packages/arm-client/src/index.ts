/** Minimal Azure Resource Manager client for the local floci-az emulator. */
import type { ArmResource, PolicyDefinition } from '@sandbox/policy-engine';
import { API, RESOURCE_API, LOOPBACK } from './constants';
import type { ArmResponse } from './interfaces';

export class ArmClient {
  constructor(
    readonly baseUrl = 'http://127.0.0.1:4577',
    readonly subscription = '00000000-0000-0000-0000-000000000001',
  ) {
    // An allowlist: real Azure has several clouds, and this client sends no real credentials.
    const { hostname, protocol } = new URL(baseUrl);
    if (!LOOPBACK.has(hostname) || !/^https?:$/.test(protocol))
      throw new Error('The emulator URL must be a loopback address');
  }

  async request(method: string, path: string, api: string, body?: unknown): Promise<ArmResponse> {
    const url = new URL(path, this.baseUrl);
    if (url.origin !== new URL(this.baseUrl).origin) throw new Error('Path leaves the emulator');
    url.searchParams.set('api-version', api);
    const res = await fetch(url, {
      method,
      headers: { authorization: 'Bearer local-emulator', 'content-type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      redirect: 'error',
      signal: AbortSignal.timeout(20_000),
    });
    const text = await res.text();
    let parsed: ArmResponse['body'];
    try {
      parsed = text ? JSON.parse(text) : {};
    } catch {
      parsed = { error: { message: text.slice(0, 200) } };
    }
    return { status: res.status, body: parsed };
  }

  async online(): Promise<boolean> {
    try {
      const res = await fetch(new URL('/subscriptions?api-version=2021-04-01', this.baseUrl), {
        headers: { authorization: 'Bearer local-emulator' },
        signal: AbortSignal.timeout(800),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  private async must(label: string, call: Promise<ArmResponse>) {
    const res = await call;
    if (res.status >= 300)
      throw new Error(`${label} failed: ${res.status} ${res.body.error?.message ?? ''}`);
    return res;
  }

  /** Deleting a group is not enough: the emulator keeps a global name until its resource goes. */
  deleteResource({ id, type, apiVersion }: ArmResource) {
    const api = apiVersion ?? RESOURCE_API[type.toLowerCase()];
    if (!api) throw new Error(`No API version configured for ${type}`);
    return this.request('DELETE', id, api);
  }

  putResource(resource: ArmResource) {
    const { id, type, name: _name, apiVersion, ...body } = resource;
    const api = apiVersion ?? RESOURCE_API[type.toLowerCase()];
    if (!api) throw new Error(`No API version configured for ${type}`);
    return this.request('PUT', id, api, body);
  }

  /** Runs `work` in a new resource group with the policy assigned, then removes everything. */
  async withPolicy<T>(
    name: string,
    policy: PolicyDefinition,
    settings: { parameters: Record<string, unknown>; enforcementMode: string },
    work: (resourceGroup: string) => Promise<T>,
  ): Promise<T> {
    const group = `/subscriptions/${this.subscription}/resourceGroups/rg-test-${name}`;
    const definition = `/subscriptions/${this.subscription}/providers/Microsoft.Authorization/policyDefinitions/${name}`;
    const assignment = `${group}/providers/Microsoft.Authorization/policyAssignments/${name}`;
    const { mode, displayName, description, parameters, policyRule } = policy;
    await this.must(
      'Resource group',
      this.request('PUT', group, API.group, { location: 'southeastasia' }),
    );
    try {
      await this.must(
        'Policy definition',
        this.request('PUT', definition, API.definition, {
          properties: {
            policyType: 'Custom',
            mode,
            displayName,
            description,
            parameters,
            policyRule,
          },
        }),
      );
      await this.must(
        'Policy assignment',
        this.request('PUT', assignment, API.assignment, {
          properties: {
            policyDefinitionId: definition,
            enforcementMode: settings.enforcementMode,
            parameters: Object.fromEntries(
              Object.entries(settings.parameters).map(([k, value]) => [k, { value }]),
            ),
          },
        }),
      );
      return await work(group);
    } finally {
      await this.request('DELETE', assignment, API.assignment).catch(() => undefined);
      await this.request('DELETE', group, API.group).catch(() => undefined);
      await this.request('DELETE', definition, API.definition).catch(() => undefined);
    }
  }

  /** Resource ids currently non-compliant in a resource group, after an on-demand scan. */
  async nonCompliant(group: string): Promise<string[]> {
    const base = `${group}/providers/Microsoft.PolicyInsights/policyStates/latest`;
    await this.request('POST', `${base}/triggerEvaluation`, API.insights);
    const res = await this.must(
      'Policy states',
      this.request('POST', `${base}/queryResults`, API.insights),
    );
    const rows = (res.body.value ?? []) as { resourceId: string; complianceState: string }[];
    return rows
      .filter((r) => r.complianceState === 'NonCompliant')
      .map((r) => r.resourceId.toLowerCase());
  }
}

export * from './constants';
export * from './interfaces';
