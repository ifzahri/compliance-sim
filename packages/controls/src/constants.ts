export const NIST = 'NIST 800-53 R5.2';

/** Azure initiative name -> SCF crosswalk name, for frameworks both publish. */
export const SHARED: Record<string, string> = {
  'NIST 800-53 R5': NIST,
  'PCI DSS 4.0.1': 'PCI DSS 4.0.1',
};
