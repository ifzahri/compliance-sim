import type { Assignment, Environment, Grant, Hop } from '@sandbox/iam-engine';
import type {
  ArmResource,
  Exemption,
  Json,
  Mode,
  PolicyAssignment,
  PolicyDefinition,
  Verdict,
} from '@sandbox/policy-engine';
import type { ControlLink } from '@sandbox/controls';

export interface Meta {
  scf: { version: string; attribution: string } | null;
  emulator: { url: string; online: boolean };
  sources: Record<string, { repo: string; commit: string; date: string }>;
  counts: { roles: number; policies: number; scfControls: number };
  tickets: { iam: string; policy: string };
  progress: { iam: boolean; policy: boolean };
}

export interface Finding {
  assignmentId: string;
  category: string;
  severity: string;
  scfId?: string;
  note?: string;
}

interface LogEvent {
  at: string;
  text: string;
}

export interface Iam extends Environment {
  eligible: {
    principalId: string;
    role: string;
    scope: string;
    maxHours: number;
    approval: string;
  }[];
  findings: Finding[];
  removed: Assignment[];
  log: LogEvent[];
}

export interface PrincipalAccess {
  grants: Grant[];
  takeovers: (Hop & { grants: Grant[] })[];
}

export interface Guardrail {
  id: string;
  area: string;
  source: string;
  definition: PolicyDefinition;
  parameters: Record<string, Json>;
  canDeny: boolean;
  controls: Record<string, string[]>;
  controlsFrom?: string;
  scf: ControlLink[];
}

export interface Policy {
  guardrails: Guardrail[];
  resources: (ArmResource & { verdicts: Verdict[] })[];
  assignments: PolicyAssignment[];
  exemptions: Exemption[];
  deployments: { id: string; area: string; title: string; resource: ArmResource }[];
  log: LogEvent[];
  secureScore: {
    percent: number;
    controls: { id: string; name: string; max: number; healthy: number; total: number }[];
  };
}

export interface Score {
  total: number;
  passed: boolean;
  sections: {
    name: string;
    points: number;
    max: number;
    checks: { label: string; ok: boolean; detail?: string }[];
  }[];
}

export interface Control {
  id: string;
  domain: string;
  domainName: string;
  name: string;
  description: string;
}

export type Coverage = 'policy' | 'attestation' | 'none';

export interface Framework {
  id: string;
  name: string;
  version: string;
  url: string;
  officialTitles: boolean;
  complete: boolean;
  initiatives: { id: string; displayName: string; version: string; needsIdentity: boolean }[];
  total: number;
}

export interface FrameworkControl {
  id: string;
  title: string;
  group: string;
  coverage: Coverage;
  policies: string[];
  attestations: number;
  guardrails: number;
  assigned: number;
  nonCompliant: number;
}

export interface FrameworkControlDetail {
  id: string;
  title: string;
  group: string;
  coverage: Coverage;
  policies: {
    id: string;
    displayName: string;
    description: string;
    service: string;
    effects: string[];
    manual: boolean;
    url: string;
  }[];
  guardrails: {
    id: string;
    name: string;
    mappedThrough?: string;
    mode: Mode | null;
    nonCompliant: string[];
  }[];
}

export interface RoleSummary {
  name: string;
  description: string;
}

export interface AccessAnswer {
  allowed: boolean;
  recognised: boolean;
  grants: Grant[];
}

export interface DeploymentResult {
  allowed: boolean;
  verdicts: Verdict[];
}

export type LibraryPolicy = PolicyDefinition & {
  file: string;
  category: string;
  deprecated: boolean;
  scf: ControlLink[];
};

export interface LibraryPage {
  total: number;
  categories: string[];
  items: LibraryPolicy[];
}

export interface RuleTestResult {
  expected: 'good' | 'bad';
  resource: ArmResource;
  matched: boolean | null;
  ok: boolean;
  error?: string;
}
