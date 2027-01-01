export const API = {
  group: '2021-04-01',
  definition: '2023-04-01',
  assignment: '2023-04-01',
  insights: '2019-10-01',
} as const;

export const RESOURCE_API: Record<string, string> = {
  'microsoft.storage/storageaccounts': '2023-05-01',
  'microsoft.keyvault/vaults': '2023-07-01',
  'microsoft.network/networksecuritygroups': '2024-01-01',
  'microsoft.network/networksecuritygroups/securityrules': '2024-01-01',
  'microsoft.network/virtualnetworks': '2024-01-01',
  'microsoft.network/virtualnetworks/subnets': '2024-01-01',
  'microsoft.network/networkinterfaces': '2024-01-01',
  'microsoft.compute/virtualmachines': '2024-07-01',
  'microsoft.sql/servers': '2023-08-01',
  'microsoft.sql/servers/firewallrules': '2023-08-01',
  'microsoft.containerservice/managedclusters': '2024-09-01',
};

export const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]']);
