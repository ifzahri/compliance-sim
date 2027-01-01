export const ROLE_WRITE = 'Microsoft.Authorization/roleAssignments/write';

/** Control-plane actions that let the caller run code as an identity attached to a resource. */
export const HIJACK = new Map<string, string[]>(
  Object.entries({
    'microsoft.compute/virtualmachines': [
      'Microsoft.Compute/virtualMachines/runCommand/action',
      'Microsoft.Compute/virtualMachines/extensions/write',
    ],
    'microsoft.containerservice/managedclusters': [
      'Microsoft.ContainerService/managedClusters/runCommand/action',
      'Microsoft.ContainerService/managedClusters/listClusterAdminCredential/action',
    ],
  }),
);

export const MG = '/providers/microsoft.management/managementgroups/';
