import type { FastifyInstance } from 'fastify';
import type { WorkspaceService } from '../../application/workspace-service';
import { ControlQuery } from '../schemas';

export function workspaceRoutes(app: FastifyInstance, workspace: WorkspaceService) {
  app.get('/api/meta', () => workspace.overview());
  app.get('/api/controls', async (req) => {
    const { q, domain } = ControlQuery.parse(req.query);
    return workspace.controls(q, domain);
  });
  app.get('/api/report', async (_req, reply) =>
    reply.type('text/markdown; charset=utf-8').send(workspace.report()),
  );
  app.post('/api/reset', async (_req, reply) => {
    workspace.reset();
    return reply.status(204).send();
  });
}
