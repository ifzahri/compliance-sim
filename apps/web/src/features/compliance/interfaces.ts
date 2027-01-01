import { type Policy, type Guardrail } from '../../gateway/interfaces';
import { type Verdict } from '@sandbox/policy-engine';
import { type STATUSES } from './constants';

export interface CheckRow {
  resource: Policy['resources'][number];
  verdict: Verdict;
  guardrail: Guardrail;
}

export type Status = (typeof STATUSES)[number]['id'];

export type DomainTotals = { domain: string } & Record<Verdict['state'], number>;
