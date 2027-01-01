export const CATEGORIES = [
  ['excessive-role', 'Role is broader than the job needs'],
  ['self-escalation', 'Can grant itself more access'],
  ['identity-takeover', 'Leads to a more powerful identity'],
  ['data-access', 'Wrong or excessive data access'],
  ['guest-access', 'External user'],
  ['leaver', 'Person has left'],
  ['stale', 'No longer used'],
  ['orphaned', 'Identity no longer exists'],
  ['redundant', 'Duplicates other access'],
] as const;

export const EXAMPLES = [
  ['control', 'Microsoft.Authorization/roleAssignments/write', 'Assign roles'],
  ['control', 'Microsoft.Resources/deployments/write', 'Deploy resources'],
  ['control', 'Microsoft.Storage/storageAccounts/listKeys/action', 'List storage account keys'],
  ['data', 'Microsoft.Storage/storageAccounts/blobServices/containers/blobs/read', 'Read blobs'],
  ['data', 'Microsoft.KeyVault/vaults/secrets/getSecret/action', 'Read Key Vault secrets'],
  ['control', 'Microsoft.Compute/virtualMachines/runCommand/action', 'Run commands on a VM'],
] as const;

export const COLUMN = 400;

export const ROW = 96;
