import type { Assignment, Principal, Resource } from '@sandbox/iam-engine';
import type { ArmResource, JsonObject } from '@sandbox/policy-engine';
import {
  FAMILY_NAMES,
  GIVEN_NAMES,
  REGION,
  TENANT_SIZES,
  WEAKNESS_RATES,
  WORKLOADS,
} from './constants';
import type { Catalog, TenantOptions } from './interfaces';
import { createRandom } from './random';

/**
 * Surrounds the scenario with other teams' workloads, so the tenant reads like a working estate.
 * Everything is invented. The background must never change what the scenarios score: it grants no
 * right to assign roles and nothing to the scenario's own identities.
 */
export function withBackground(catalog: Catalog, { size, seed }: TenantOptions): Catalog {
  const random = createRandom(seed);
  const { environment } = catalog.access;
  const subscription = (name: string) => {
    const match = environment.subscriptions.find((s) => s.name === name);
    if (!match) throw new Error(`The scenario has no subscription called ${name}`);
    return `/subscriptions/${match.id}`;
  };

  const resources: Resource[] = [];
  const settings: ArmResource[] = [];
  const principals: Principal[] = [];
  const assignments: Assignment[] = [];
  const families = random.shuffle(FAMILY_NAMES);
  const given = random.shuffle(GIVEN_NAMES);

  const grant = (principalId: string, role: string, scope: string, note?: string) => {
    const number = environment.assignments.length + assignments.length + 1;
    assignments.push({
      id: `ra-${number}`,
      principalId,
      role,
      scope,
      ...(note ? { note } : {}),
    });
  };

  random
    .shuffle(WORKLOADS)
    .slice(0, TENANT_SIZES[size])
    .forEach(({ name: workload, team }, index) => {
      const stage = index % 3 === 2 ? 'dev' : 'prod';
      const group = `${subscription(`sub-${stage}`)}/resourceGroups/rg-${workload}-${stage}`;
      const short = workload.replaceAll('-', '');

      const add = (type: string, name: string, purpose: string, rest: Partial<ArmResource>) => {
        const id = `${group}/providers/${type}/${name}`;
        resources.push({ id, type, name, purpose });
        settings.push({ id, type, name, location: REGION, ...rest });
        return id;
      };
      const weak = (rate: keyof typeof WEAKNESS_RATES) => random.chance(WEAKNESS_RATES[rate]);

      const storage = add(
        'Microsoft.Storage/storageAccounts',
        `st${short}${stage}`.slice(0, 24),
        `${team} files`,
        {
          sku: { name: 'Standard_ZRS' },
          kind: 'StorageV2',
          properties: {
            allowBlobPublicAccess: weak('publicBlob'),
            supportsHttpsTrafficOnly: !weak('plainHttp'),
            minimumTlsVersion: weak('oldTls') ? 'TLS1_0' : 'TLS1_2',
            allowSharedKeyAccess: weak('sharedKey'),
          },
        },
      );
      add(
        'Microsoft.Network/networkSecurityGroups',
        `nsg-${workload}-${stage}`,
        `${team} network rules`,
        { properties: { securityRules: [inboundRule(weak('openPort') ? '*' : '10.0.0.0/8')] } },
      );
      if (index % 2 === 0) {
        add(
          'Microsoft.KeyVault/vaults',
          `kv-${workload}-${stage}`.slice(0, 24),
          `${team} secrets`,
          {
            properties: {
              enableSoftDelete: true,
              softDeleteRetentionInDays: 90,
              enableRbacAuthorization: true,
              ...(weak('noPurgeProtection') ? {} : { enablePurgeProtection: true }),
              publicNetworkAccess: weak('publicNetwork') ? 'Enabled' : 'Disabled',
            },
          },
        );
      }

      // The team's own lead can look at their resource group.
      const first = given[index % given.length]!;
      const last = families[index % families.length]!;
      const lead = `usr-${first}-${last}`.toLowerCase();
      principals.push({
        id: lead,
        name: `${first} ${last}`,
        type: 'user',
        title: `${team} lead`,
        enabled: true,
        lastSignInDays: random.between(0, 9),
      });
      grant(lead, 'Reader', group, 'Team lead');

      const monitor = `sp-${workload}-monitor`;
      principals.push({
        id: monitor,
        name: monitor,
        type: 'servicePrincipal',
        title: `${team} alerting`,
        enabled: true,
        lastSignInDays: 0,
      });
      grant(monitor, 'Monitoring Reader', group);

      if (index % 2 === 1) {
        const vm = add(
          'Microsoft.Compute/virtualMachines',
          `vm-${workload}-${stage}`,
          `${team} worker`,
          { properties: virtualMachine(!weak('noHostEncryption')) },
        );
        const identity = `id-${workload}-${stage}`;
        principals.push({
          id: identity,
          name: identity,
          type: 'managedIdentity',
          title: `${team} worker identity`,
          enabled: true,
          attachedTo: vm,
          lastSignInDays: 0,
        });
        grant(identity, 'Storage Blob Data Reader', storage);
      }
    });

  return {
    ...catalog,
    tenant: `${size}:${seed}`,
    access: {
      ...catalog.access,
      environment: {
        ...environment,
        resources: [...environment.resources, ...resources],
        principals: [...environment.principals, ...principals],
        assignments: [...environment.assignments, ...assignments],
      },
    },
    policy: { ...catalog.policy, resources: [...catalog.policy.resources, ...settings] },
  };
}

const inboundRule = (source: string): JsonObject => ({
  name: 'allow-ssh',
  properties: {
    priority: 100,
    protocol: 'Tcp',
    access: 'Allow',
    direction: 'Inbound',
    sourcePortRange: '*',
    destinationAddressPrefix: '*',
    sourceAddressPrefix: source,
    destinationPortRange: '22',
  },
});

const virtualMachine = (encryptionAtHost: boolean): JsonObject => ({
  hardwareProfile: { vmSize: 'Standard_D2s_v5' },
  storageProfile: {
    osDisk: {
      name: 'os',
      createOption: 'FromImage',
      managedDisk: { storageAccountType: 'Premium_LRS' },
    },
  },
  osProfile: {
    adminUsername: 'azureuser',
    linuxConfiguration: { disablePasswordAuthentication: true },
  },
  securityProfile: { encryptionAtHost },
});
