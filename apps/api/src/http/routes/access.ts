import type { FastifyInstance } from 'fastify';
import type { AccessService } from '../../application/access-service';
import { AccessQuestion, FindingBody, IdParams, RoleAssignment } from '../schemas';

export function accessRoutes(app: FastifyInstance, access: AccessService) {
  app.get('/api/iam', async () => access.overview());
  app.get('/api/iam/roles', async () => access.roles());
  app.get('/api/iam/roles/:id', async (req) => access.role(IdParams.parse(req.params).id));
  app.get('/api/iam/principals/:id', async (req) => access.accessOf(IdParams.parse(req.params).id));
  app.post('/api/iam/check', async (req) => access.check(AccessQuestion.parse(req.body)));
  app.post('/api/iam/assignments', async (req, reply) =>
    reply.status(201).send(access.assign(RoleAssignment.parse(req.body))),
  );
  app.delete('/api/iam/assignments/:id', async (req) =>
    access.remove(IdParams.parse(req.params).id),
  );
  app.put('/api/iam/findings', async (req) => access.recordFinding(FindingBody.parse(req.body)));
  app.delete('/api/iam/findings/:id', async (req, reply) => {
    access.deleteFinding(IdParams.parse(req.params).id);
    return reply.status(204).send();
  });
  app.post('/api/iam/score', async () => access.score());
}
