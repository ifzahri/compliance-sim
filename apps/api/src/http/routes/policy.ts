import type { FastifyInstance } from 'fastify';
import type { PolicyDefinition } from '@sandbox/policy-engine';
import type { PolicyService } from '../../application/policy-service';
import {
  ExemptionBody,
  GuardrailAssignment,
  IdParams,
  LibraryQuery,
  ModeChange,
  RuleTest,
} from '../schemas';

export function policyRoutes(app: FastifyInstance, policy: PolicyService) {
  app.get('/api/policy', async () => policy.overview());
  app.get('/api/library', async (req) => {
    const { q, category, limit } = LibraryQuery.parse(req.query);
    return policy.searchLibrary(q, category, limit);
  });
  app.post('/api/policy/assignments', async (req, reply) =>
    reply.status(201).send(policy.assign(GuardrailAssignment.parse(req.body))),
  );
  app.patch('/api/policy/assignments/:id', async (req) =>
    policy.changeMode(IdParams.parse(req.params).id, ModeChange.parse(req.body).mode),
  );
  app.delete('/api/policy/assignments/:id', async (req, reply) => {
    policy.remove(IdParams.parse(req.params).id);
    return reply.status(204).send();
  });
  app.post('/api/policy/exemptions', async (req, reply) =>
    reply.status(201).send(policy.exempt(ExemptionBody.parse(req.body))),
  );
  app.delete('/api/policy/exemptions/:id', async (req, reply) => {
    policy.removeExemption(IdParams.parse(req.params).id);
    return reply.status(204).send();
  });
  app.post('/api/policy/deployments/:id', async (req) =>
    policy.deploy(IdParams.parse(req.params).id),
  );
  app.post('/api/policy/guardrails/:id/test', async (req) => {
    const rule = req.body ? RuleTest.parse(req.body).policyRule : undefined;
    return policy.test(
      IdParams.parse(req.params).id,
      rule as PolicyDefinition['policyRule'] | undefined,
    );
  });
  app.post('/api/policy/score', async () => policy.score());
}
