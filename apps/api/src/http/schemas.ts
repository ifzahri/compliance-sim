import { z } from 'zod';
import { CATEGORIES, SEVERITIES } from '../domain/constants';

/** Every request field is bounded here, before a use case sees it. */
const id = z.string().min(1).max(200);
const scope = z.string().min(1).max(500);
const mode = z.enum(['audit', 'deny']);

export const IdParams = z.object({ id });
export const ControlParams = z.object({ id, controlId: id });
export const RoleAssignment = z.object({ principalId: id, role: id, scope });
export const AccessQuestion = z.object({
  principalId: id,
  action: z.string().min(3).max(300),
  scope,
  plane: z.enum(['control', 'data']),
});
export const FindingBody = z.object({
  assignmentId: id,
  category: z.enum(CATEGORIES),
  severity: z.enum(SEVERITIES),
  scfId: id.optional(),
  note: z.string().max(1000).optional(),
});
export const GuardrailAssignment = z.object({ guardrailId: id, scope, mode });
export const ModeChange = z.object({ mode });
export const ExemptionBody = z.object({
  assignmentId: id,
  scope,
  reason: z.string().trim().min(10, 'Give a reason of at least 10 characters').max(500),
  days: z.number().int().min(1).max(365),
});
export const RuleTest = z.object({
  policyRule: z.object({
    if: z.record(z.string(), z.any()),
    then: z.looseObject({ effect: z.string().max(200) }),
  }),
});
export const LibraryQuery = z.object({
  limit: z.coerce.number().int().min(1).max(1000).default(50),
  q: z.string().max(200).default(''),
  category: z.string().max(100).optional(),
});
export const ControlQuery = z.object({
  q: z.string().max(200).default(''),
  domain: z.string().max(10).optional(),
});
