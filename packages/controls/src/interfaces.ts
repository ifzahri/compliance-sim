/** Framework -> SCF mapping, using only published crosswalks. */
export interface ScfControl {
  id: string;
  domain: string;
  domainName: string;
  name: string;
  description: string;
  mappings: Record<string, string[]>;
}

export interface ScfCatalog {
  version: string;
  attribution: string;
  controls: ScfControl[];
}

export interface ControlLink {
  scfId: string;
  /** Source control ids that produced the link, e.g. NIST 800-53 R5 AC-06(05). */
  via: string[];
}
