export const DAY = 86_400_000;

/**
 * Defender for Cloud's security controls and their points. Which guardrail belongs to which control
 * is this project's choice.
 */
export const SECURITY_CONTROLS = [
  {
    id: 'management-ports',
    name: 'Secure management ports',
    max: 8,
    guardrails: ['network-no-management-ports'],
  },
  {
    id: 'encryption-at-rest',
    name: 'Enable encryption at rest',
    max: 4,
    guardrails: [
      'compute-encryption-at-host',
      'keyvault-purge-protection',
      'keyvault-soft-delete-retention',
    ],
  },
  {
    id: 'encryption-in-transit',
    name: 'Encrypt data in transit',
    max: 4,
    guardrails: ['storage-https-only', 'storage-minimum-tls', 'sql-minimum-tls'],
  },
  {
    id: 'configurations',
    name: 'Remediate security configurations',
    max: 4,
    guardrails: ['compute-managed-disks', 'compute-linux-ssh-keys-only'],
  },
  {
    id: 'access',
    name: 'Manage access and permissions',
    max: 4,
    guardrails: [
      'storage-no-public-blob',
      'storage-no-shared-key',
      'keyvault-rbac',
      'sql-entra-only',
      'aks-no-local-accounts',
      'aks-azure-rbac',
    ],
  },
  {
    id: 'network',
    name: 'Restrict unauthorized network access',
    max: 4,
    guardrails: [
      'keyvault-no-public-network',
      'network-subnet-requires-nsg',
      'network-no-nic-public-ip',
      'network-no-ip-forwarding',
      'sql-no-public-network',
      'sql-no-open-firewall',
      'aks-private-cluster',
      'aks-network-policy',
    ],
  },
];

/** A list of allowed VM sizes is a business rule, not a security recommendation. */
export const NOT_SECURITY = ['compute-allowed-sizes'];

export const CATEGORIES = [
  'excessive-role',
  'self-escalation',
  'identity-takeover',
  'data-access',
  'guest-access',
  'leaver',
  'stale',
  'orphaned',
  'redundant',
] as const;

export const SEVERITIES = ['low', 'medium', 'high', 'critical'] as const;

/** Bounds on stored items, so a script cannot fill the disk or make scoring unusably slow. */
export const LIMITS = { items: 500, log: 1_000 } as const;

/** Number of background workloads added around the scenario. */
export const TENANT_SIZES = { none: 0, small: 3, medium: 6, large: 12 } as const;

export const REGION = 'southeastasia';

export const WORKLOADS = [
  { name: 'ledger-api', team: 'Ledger' },
  { name: 'fraud-scoring', team: 'Risk' },
  { name: 'kyc', team: 'Onboarding' },
  { name: 'notify', team: 'Messaging' },
  { name: 'merchant-portal', team: 'Merchant' },
  { name: 'recon', team: 'Reconciliation' },
  { name: 'tokenise', team: 'Cards' },
  { name: 'reporting', team: 'Regulatory reporting' },
  { name: 'loyalty', team: 'Loyalty' },
  { name: 'fx-rates', team: 'Treasury' },
  { name: 'payouts', team: 'Disbursement' },
  { name: 'support-desk', team: 'Customer support' },
] as const;

export const GIVEN_NAMES = [
  'Adi',
  'Bagus',
  'Dewi',
  'Fajar',
  'Indah',
  'Kurnia',
  'Laras',
  'Made',
  'Nadia',
  'Putra',
  'Ratna',
  'Satria',
  'Tari',
  'Wulan',
  'Yoga',
];

export const FAMILY_NAMES = [
  'Anggraini',
  'Firmansyah',
  'Gunawan',
  'Hidayat',
  'Kusuma',
  'Maharani',
  'Nugroho',
  'Permana',
  'Rahayu',
  'Saputra',
  'Setiawan',
  'Utami',
  'Wibowo',
  'Wijaya',
];

/** How often a background resource is misconfigured. */
export const WEAKNESS_RATES = {
  publicBlob: 0.1,
  plainHttp: 0.05,
  oldTls: 0.1,
  sharedKey: 0.6,
  openPort: 0.15,
  noPurgeProtection: 0.3,
  publicNetwork: 0.4,
  noHostEncryption: 0.7,
} as const;
