import Fastify, { type FastifyError } from 'fastify';
import { ZodError } from 'zod';
import { DomainError } from '../domain/errors';
import { accessRoutes } from './routes/access';
import { frameworkRoutes } from './routes/frameworks';
import { policyRoutes } from './routes/policy';
import { workspaceRoutes } from './routes/workspace';
import { protect } from './security';
import { STATUS } from './constants';
import type { Services } from './interfaces';

export function buildServer(services: Services, allowedOrigins: readonly string[]) {
  const app = Fastify({ bodyLimit: 128 * 1024, requestTimeout: 10_000 });
  protect(app, allowedOrigins);

  app.setErrorHandler((error: FastifyError, _req, reply) => {
    if (error instanceof DomainError)
      return reply.status(STATUS[error.kind]).send({ error: error.message });
    if (error instanceof ZodError)
      return reply.status(400).send({
        error: error.issues
          .map((i) =>
            i.path[0] === 'policyRule'
              ? `The rule needs a valid "${i.path.slice(1).join('.') || 'if and then'}" part`
              : i.message,
          )
          .join('; '),
      });
    if (error.statusCode && error.statusCode < 500)
      return reply.status(error.statusCode).send({ error: error.message });
    // Details stay in the terminal: they can reveal file paths.
    console.error(error);
    return reply.status(500).send({ error: 'Something went wrong. See the API log.' });
  });

  workspaceRoutes(app, services.workspace);
  accessRoutes(app, services.access);
  policyRoutes(app, services.policy);
  frameworkRoutes(app, services.frameworks);
  return app;
}
