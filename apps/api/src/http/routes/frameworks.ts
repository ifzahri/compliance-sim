import type { FastifyInstance } from 'fastify';
import type { FrameworkService } from '../../application/framework-service';
import { ControlParams, IdParams } from '../schemas';

export function frameworkRoutes(app: FastifyInstance, frameworks: FrameworkService) {
  app.get('/api/frameworks', async () => frameworks.list());
  app.get('/api/frameworks/:id/controls', async (req) =>
    frameworks.controls(IdParams.parse(req.params).id),
  );
  app.get('/api/frameworks/:id/controls/:controlId', async (req) => {
    const { id, controlId } = ControlParams.parse(req.params);
    return frameworks.control(id, controlId);
  });
}
