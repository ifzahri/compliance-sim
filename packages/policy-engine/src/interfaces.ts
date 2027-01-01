export type Json = string | number | boolean | null | undefined | Json[] | { [key: string]: Json };
export type JsonObject = { [key: string]: Json };

export interface ArmResource {
  id: string;
  type: string;
  name: string;
  location?: string;
  apiVersion?: string;
  properties?: JsonObject;
  [key: string]: Json;
}

export interface PolicyDefinition {
  id: string;
  displayName: string;
  description: string;
  mode: string;
  version: string;
  parameters: Record<string, { type: string; defaultValue?: Json; allowedValues?: Json[] }>;
  policyRule: { if: JsonObject; then: { effect: string; details?: Json } };
}

export type Effect = 'audit' | 'deny' | 'disabled' | string;

export type Mode = 'audit' | 'deny';

export interface PolicyAssignment {
  id: string;
  guardrailId: string;
  scope: string;
  mode: Mode;
  notScopes: string[];
  /** Every mode this assignment has been in, oldest first. */
  history: Mode[];
}

export interface Exemption {
  id: string;
  assignmentId: string;
  scope: string;
  reason: string;
  expiresOn: string;
}

export interface Verdict {
  assignmentId: string;
  guardrailId: string;
  state: 'NonCompliant' | 'Compliant' | 'Exempt';
  blocks: boolean;
}

export interface World {
  /** Whether a scope is inherited by a resource. */
  covers(scope: string, resourceId: string): boolean;
  policy(guardrailId: string): { definition: PolicyDefinition; parameters: Record<string, Json> };
  assignments: PolicyAssignment[];
  exemptions: Exemption[];
  now: Date;
}

export interface Context {
  parameters?: Record<string, Json>;
  resourceGroup?: JsonObject;
}

export interface Evaluation {
  /** The rule's `if` matched, so the resource violates the policy. */
  matched: boolean;
  effect: Effect;
}

export type Bindings = Map<string, Json>;

export type Operator = (value: Json, expected: Json) => boolean;

/** Parser and evaluator for the ARM template expressions used in policy rules. */
export type Node =
  | { kind: 'literal'; value: Json }
  | { kind: 'call'; name: string; args: Node[] }
  | { kind: 'member'; target: Node; key: string };

export interface Scope {
  parameters(name: string): Json;
  field(name: string): Json;
  current(name?: string): Json;
  resourceGroup: Json;
  apiVersion: string;
}
