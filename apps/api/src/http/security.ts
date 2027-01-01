import type { FastifyInstance } from 'fastify';
import { LOOPBACK, SAFE_METHODS } from './constants';

const hostname = (host: string | undefined) => {
  try {
    return new URL(`http://${host}`).hostname;
  } catch {
    return undefined;
  }
};

/**
 * The API has no sign-in, so the browser is the main way in for an attacker:
 * - the Host check stops DNS rebinding, where a hostile domain resolves to this computer;
 * - the Origin check stops other websites, and other local apps, from sending changes.
 */
export function protect(app: FastifyInstance, allowedOrigins: readonly string[]) {
  const origins = new Set(allowedOrigins);

  app.addHook('onRequest', async (req, reply) => {
    const { host, origin, 'sec-fetch-site': site } = req.headers;
    if (!LOOPBACK.has(hostname(host) ?? ''))
      return reply.status(403).send({ error: 'Unexpected host' });
    const foreign = origin !== undefined ? !origins.has(origin) : site === 'cross-site';
    if (foreign && (origin !== undefined || !SAFE_METHODS.has(req.method)))
      return reply.status(403).send({ error: 'Requests from other sites are not allowed' });
  });

  app.addHook('onSend', async (_req, reply) => {
    reply.headers({
      'cache-control': 'no-store',
      'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
      'cross-origin-resource-policy': 'same-origin',
      'referrer-policy': 'no-referrer',
      'x-content-type-options': 'nosniff',
    });
  });
}
