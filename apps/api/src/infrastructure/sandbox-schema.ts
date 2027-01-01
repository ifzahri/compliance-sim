import { z } from 'zod';
import { CATEGORIES, SEVERITIES } from '../domain/constants';
import type { Sandbox } from '../domain/interfaces';

/** Shape of the saved file. It can be edited or damaged, so it is checked on every start. */
const id = z.string().max(500);
const log = z.array(z.object({ at: z.string(), text: z.string() }));
const resource = z.looseObject({ id, type: z.string(), name: z.string() });
const assignment = z.object({
  id,
  principalId: id,
  role: z.string(),
  scope: id,
  createdBy: z.string().optional(),
  note: z.string().optional(),
});
const mode = z.enum(['audit', 'deny']);

const schema = z.object({
  tenant: z.string(),
  sequence: z.number().int().nonnegative(),
  iam: z.object({
    environment: z.object({
      managementGroups: z.array(z.object({ id, name: z.string() })),
      subscriptions: z.array(z.object({ id, name: z.string(), managementGroup: id })),
      resources: z.array(resource.extend({ purpose: z.string().optional() })),
      principals: z.array(
        z.object({
          id,
          name: z.string(),
          type: z.enum(['user', 'guest', 'group', 'servicePrincipal', 'managedIdentity']),
          title: z.string(),
          enabled: z.boolean(),
          memberOf: z.array(id).optional(),
          lastSignInDays: z.number().optional(),
          attachedTo: id.optional(),
        }),
      ),
      assignments: z.array(assignment),
    }),
    findings: z.array(
      z.object({
        assignmentId: id,
        category: z.enum(CATEGORIES),
        severity: z.enum(SEVERITIES),
        scfId: z.string().optional(),
        note: z.string().optional(),
      }),
    ),
    removed: z.array(assignment),
    log,
  }),
  policy: z.object({
    resources: z.array(resource),
    assignments: z.array(
      z.object({
        id,
        guardrailId: id,
        scope: id,
        mode,
        notScopes: z.array(id),
        history: z.array(mode),
      }),
    ),
    exemptions: z.array(
      z.object({
        id,
        assignmentId: id,
        scope: id,
        reason: z.string(),
        expiresOn: z.iso.datetime(),
      }),
    ),
    log,
  }),
});

export const parseSandbox = (value: unknown): Sandbox => schema.parse(value) as Sandbox;
