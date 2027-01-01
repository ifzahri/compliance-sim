import { type Json, type PolicyDefinition } from '@sandbox/policy-engine';

export interface GuardrailFile {
  id: string;
  area: string;
  builtIn?: string;
  custom?: string;
  parameters?: Record<string, Json>;
}

export type CustomPolicyFile = {
  properties: PolicyDefinition & { metadata: { version: string; controlsFrom?: string } };
};
