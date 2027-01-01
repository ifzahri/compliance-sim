import { describe, expect, it } from 'vitest';
import rolesJson from '../../../data/azure/roles.json';
import {
  can,
  canGrantRolesAt,
  canReach,
  covers,
  explainAccess,
  indexRoles,
  matches,
  takeovers,
  type Assignment,
  type Environment,
  type Role,
} from '../src/index';

const roles = indexRoles(rolesJson as Role[]);
const MG = '/providers/Microsoft.Management/managementGroups/corp';
const SUB = '/subscriptions/s1';
const VM = `${SUB}/resourceGroups/rg/providers/Microsoft.Compute/virtualMachines/vm1`;
const SA = `${SUB}/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/sa1`;
const BLOB_READ = 'Microsoft.Storage/storageAccounts/blobServices/containers/blobs/read';

const base = (assignments: Omit<Assignment, 'id'>[]): Environment => ({
  managementGroups: [{ id: MG, name: 'corp' }],
  subscriptions: [
    { id: 's1', name: 'one', managementGroup: MG },
    {
      id: 's2',
      name: 'two',
      managementGroup: '/providers/Microsoft.Management/managementGroups/x',
    },
  ],
  resources: [{ id: VM, type: 'Microsoft.Compute/virtualMachines', name: 'vm1' }],
  principals: [
    { id: 'u', name: 'u', type: 'user', title: '', enabled: true, memberOf: ['inner'] },
    { id: 'inner', name: 'inner', type: 'group', title: '', enabled: true, memberOf: ['outer'] },
    { id: 'outer', name: 'outer', type: 'group', title: '', enabled: true, memberOf: ['inner'] },
    { id: 'mi', name: 'mi', type: 'managedIdentity', title: '', enabled: true, attachedTo: VM },
  ],
  assignments: assignments.map((a, i) => ({ id: `a${i}`, ...a })),
});

describe('action matching', () => {
  it('spans segments, ignores case and anchors both ends', () => {
    expect(matches('Microsoft.Storage/*/read', 'microsoft.storage/a/b/READ')).toBe(true);
    expect(matches('*/read', 'Microsoft.Storage/storageAccounts/write')).toBe(false);
    expect(matches('Microsoft.Storage/x', 'Microsoft.Storage/x/y')).toBe(false);
    expect(matches('Microsoft.Storage/x', 'MicrosoftZStorage/x')).toBe(false);
  });
});

describe('scope inheritance', () => {
  it('follows management group, subscription and resource group, but not name prefixes', () => {
    const env = base([]);
    expect(covers(env, MG, SA)).toBe(true);
    expect(covers(env, MG, '/subscriptions/s2')).toBe(false);
    expect(covers(env, `${SUB}/resourceGroups/RG`, SA)).toBe(true);
    expect(covers(env, `${SUB}/resourceGroups/r`, SA)).toBe(false);
    expect(covers(env, SA, SUB)).toBe(false);
  });
});

describe('effective access with real built-in roles', () => {
  const q = (action: string, plane: 'control' | 'data' = 'control', scope = SA) => ({
    principalId: 'u',
    action,
    plane,
    scope,
  });

  it('Contributor cannot assign roles or read blobs, but can list keys', () => {
    const env = base([{ principalId: 'u', role: 'Contributor', scope: SUB }]);
    expect(can(env, roles, q('Microsoft.Authorization/roleAssignments/write'))).toBe(false);
    expect(can(env, roles, q(BLOB_READ, 'data'))).toBe(false);
    expect(can(env, roles, q('Microsoft.Storage/storageAccounts/listKeys/action'))).toBe(true);
  });

  it('notActions in one role does not cancel a grant from another', () => {
    const env = base([
      { principalId: 'u', role: 'Contributor', scope: SUB },
      { principalId: 'u', role: 'User Access Administrator', scope: SUB },
    ]);
    expect(can(env, roles, q('Microsoft.Authorization/roleAssignments/write'))).toBe(true);
  });

  it('follows nested groups, survives cycles and reports the source group', () => {
    const env = base([{ principalId: 'outer', role: 'Storage Blob Data Reader', scope: SA }]);
    expect(explainAccess(env, roles, q(BLOB_READ, 'data'))[0]?.viaGroup).toBe('outer');
  });

  it('ignores unknown roles', () => {
    const env = base([{ principalId: 'u', role: 'Made Up', scope: SUB }]);
    expect(can(env, roles, q('Microsoft.Storage/storageAccounts/read'))).toBe(false);
  });
});

describe('escalation', () => {
  const env = base([
    { principalId: 'u', role: 'Virtual Machine Contributor', scope: `${SUB}/resourceGroups/rg` },
    { principalId: 'mi', role: 'Owner', scope: SUB },
  ]);

  it('finds a managed identity takeover through a VM', () => {
    expect(takeovers(env, roles, 'u')).toMatchObject([{ from: 'u', to: 'mi', resource: VM }]);
    expect(canGrantRolesAt(env, roles, 'u')).toEqual([SUB]);
  });

  it('does not count reachable access as direct access', () => {
    const q = {
      principalId: 'u',
      action: 'Microsoft.Sql/servers/write',
      scope: SUB,
      plane: 'control',
    } as const;
    expect(can(env, roles, q)).toBe(false);
    expect(canReach(env, roles, q)).toBe(true);
  });

  it('needs control of the VM, not just read access', () => {
    const reader = base([
      { principalId: 'u', role: 'Reader', scope: SUB },
      { principalId: 'mi', role: 'Owner', scope: SUB },
    ]);
    expect(takeovers(reader, roles, 'u')).toEqual([]);
  });
});
