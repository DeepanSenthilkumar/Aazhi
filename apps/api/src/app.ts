import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import jwt from '@fastify/jwt';
import multipart from '@fastify/multipart';
import { ZodError } from 'zod';
import { healthSchema } from '@aazhi/shared';
import authRoutes from './routes/auth.routes';
import publicRoutes from './routes/public.routes';
import adminRoutes from './routes/admin.routes';
import { authenticate, type AccessPayload } from './lib/auth';

declare module 'fastify' {
  interface FastifyInstance {
    config: { NODE_ENV: string };
    authenticate: typeof authenticate;
  }
}
declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: AccessPayload;
    user: AccessPayload;
  }
}

/**
 * Builds the Fastify app (plugins, routes, error handler) without calling
 * listen(). Shared by the local dev server (src/index.ts) and the Vercel
 * serverless entry (api/index.ts) so both run identical code.
 */
export function buildApp() {
  const NODE_ENV = process.env.NODE_ENV ?? 'development';
  const JWT_SECRET = process.env.JWT_SECRET;
  if (!JWT_SECRET) {
    if (NODE_ENV === 'production') throw new Error('JWT_SECRET must be set in production');
    // eslint-disable-next-line no-console
    console.warn('[aazhi-api] JWT_SECRET missing — using dev-only insecure secret');
  }
  const WEB_ORIGIN = (process.env.WEB_ORIGIN ?? 'http://localhost:5173').split(',');

  const app = Fastify({ logger: true, bodyLimit: 1_048_576 });

  app.decorate('config', { NODE_ENV });
  app.decorate('authenticate', authenticate);

  app.register(cors, { origin: WEB_ORIGIN, credentials: true });
  app.register(cookie);
  app.register(jwt, { secret: JWT_SECRET ?? 'dev-only-insecure-secret', sign: { expiresIn: '15m' } });
  app.register(multipart, { limits: { fileSize: 8 * 1024 * 1024, files: 1 } });

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof ZodError) {
      return reply.status(422).send({
        error: 'Validation failed',
        issues: error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    if (error.statusCode && error.statusCode < 500) {
      return reply.status(error.statusCode).send({ error: error.message });
    }
    app.log.error(error);
    return reply.status(500).send({ error: 'Internal server error' });
  });

  app.get('/api/health', async () =>
    healthSchema.parse({ ok: true, service: 'aazhi-api', timestamp: new Date().toISOString() }));

  app.register(authRoutes, { prefix: '/api/v1/auth' });
  app.register(publicRoutes, { prefix: '/api/v1' });
  app.register(adminRoutes, { prefix: '/api/v1/admin' });

  return app;
}

export default buildApp;
