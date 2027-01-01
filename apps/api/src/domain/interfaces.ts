import type { TENANT_SIZES } from './constants';
import {
  type PolicyDefinition,
  type Json,
  type ArmResource,
  type PolicyAssignment,
  type Exemption,
  type Mode,
} from '@sandbox/policy-engine';
import { type ControlLink, type ScfCatalog } from '@sandbox/controls';
import {
  type Plane,
  type Role,
  type RoleIndex,
  type Environment,
  type Assignment,
} from '@sandbox/iam-engine';
import { type CATEGORIES, type SEVERITIES } from './constants';

export interface TenantOptions {
  size: keyof typeof TENANT_SIZES;
  /** The same seed always builds the same tenant. */
  seed: string;
}

export interface LibraryPolicy extends PolicyDefinition {
  file: string;
  category: string;
  deprecated: boolean;
  controls: Record<string, string[]>;
}

export interface Guardrail {
  id: string;
  area: string;
  source: 'Microsoft built-in' | 'Custom';
  definition: PolicyDefinition;
  parameters: Record<string, Json>;
  canDeny: boolean;
  controls: Record<string, string[]>;
  /** Set when a custom policy uses the control mapping of a related Microsoft policy. */
  controlsFrom?: string;
  /** The Microsoft policy whose control mapping applies: itself, or the related one. */
  mappedPolicyId?: string;
  scf: ControlLink[];
  samples: { good: ArmResource[]; bad: ArmResource[] };
}

interface FrameworkControl {
  id: string;
  title: string;
  group: string;
  /** Ids of the Azure policies Microsoft maps to this control. */
  policies: string[];
}

export interface Framework {
  id: string;
  name: string;
  version: string;
  url: string;
  /** False when the wording is copyrighted and titles are our own short labels. */
  officialTitles: boolean;
  /** False when only the controls Microsoft lists are included. */
  complete: boolean;
  initiatives: { id: string; displayName: string; version: string; needsIdentity: boolean }[];
  controls: FrameworkControl[];
}

export interface FrameworkPolicy {
  id: string;
  displayName: string;
  description: string;
  service: string;
  effects: string[];
  /** Compliance is confirmed by a person, not checked by Azure. */
  manual: boolean;
  url: string;
}

interface AccessCheck {
  principalId: string;
  action: string;
  scope: string;
  plane: Plane;
  why: string;
}

interface ExpectedFinding {
  assignmentId: string;
  categories: string[];
  severity: string[];
  nist: string[];
  explanation: string;
}

interface Deployment {
  id: string;
  area: string;
  title: string;
  expect: 'allow' | 'block';
  resource: ArmResource;
}

interface Eligibility {
  principalId: string;
  role: string;
  scope: string;
  maxHours: number;
  approval: string;
}

/** Fixed content the sandbox runs on. It never changes while the app is running. */
export interface Catalog {
  /** Identifies the generated tenant, so progress saved for another one is not reused. */
  tenant: string;
  sources: Record<string, { repo: string; commit: string; date: string }>;
  roles: Role[];
  roleIndex: RoleIndex;
  library: LibraryPolicy[];
  /** Null until the user downloads SCF. */
  scf: ScfCatalog | null;
  guardrails: Guardrail[];
  frameworks: Framework[];
  frameworkPolicies: ReadonlyMap<string, FrameworkPolicy>;
  access: {
    ticket: string;
    environment: Environment;
    eligible: Eligibility[];
    solution: {
      findings: ExpectedFinding[];
      forbidden: AccessCheck[];
      required: AccessCheck[];
      retired: string[];
      roleAdmins: string[];
      reference: { remove: string[]; add: Assignment[] };
    };
  };
  policy: {
    ticket: string;
    resources: ArmResource[];
    assignments: PolicyAssignment[];
    exemptions: Exemption[];
    deployments: Deployment[];
    solution: {
      guardrails: string[];
      scope: string;
      exemption: { assignmentId: string; scope: string; reason: string; days: number };
    };
  };
}

export type ErrorKind = 'not-found' | 'invalid' | 'conflict';

/**
 * How far Azure can evidence a control. `attestation` means Microsoft only offers a manual policy:
 * someone has to do the work and confirm it.
 */
type Coverage = 'policy' | 'attestation' | 'none';

export interface GuardrailStatus {
  id: string;
  name: string;
  /** Set when a custom policy borrows the mapping of a related Microsoft policy. */
  mappedThrough?: string;
  /** The strictest mode it is assigned in, or null when it is not assigned. */
  mode: Mode | null;
  nonCompliant: string[];
}

export interface ControlStatus {
  control: FrameworkControl;
  coverage: Coverage;
  policies: FrameworkPolicy[];
  guardrails: GuardrailStatus[];
}

export interface SecurityControl {
  id: string;
  name: string;
  /** Points the control is worth. */
  max: number;
  healthy: number;
  total: number;
}

export interface SecureScore {
  percent: number;
  controls: SecurityControl[];
}

export interface Finding {
  assignmentId: string;
  category: (typeof CATEGORIES)[number];
  severity: (typeof SEVERITIES)[number];
  scfId?: string;
  note?: string;
}

export interface LogEvent {
  at: string;
  text: string;
}

/** Everything the player can change. */
export interface Sandbox {
  /** The tenant this progress belongs to. */
  tenant: string;
  /** Increases on every new item, so ids are never reused. */
  sequence: number;
  iam: { environment: Environment; findings: Finding[]; removed: Assignment[]; log: LogEvent[] };
  policy: {
    resources: ArmResource[];
    assignments: PolicyAssignment[];
    exemptions: Exemption[];
    log: LogEvent[];
  };
}

export interface Check {
  label: string;
  ok: boolean;
  detail?: string;
}

export interface Score {
  total: number;
  passed: boolean;
  sections: { name: string; points: number; max: number; checks: Check[] }[];
}
