/**
 * Aazhi API — Fastify + Prisma + zod.
 * Phase 2 scaffold: hardened server bootstrap, health route, and the auth
 * route shell wired to the shared zod contracts. CRUD modules land next.
 */
import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import { ZodError } from 'zod';
import { healthSchema, loginSchema } from '@aazhi/shared';

const PORT = Number(process.env.PORT ?? 8080);
const JWT_SECRET = process.env.JWT_SECRET;
const WEB_ORIGIN = process.env.WEB_ORIGIN ?? 'http://localhost:5173';

if (!JWT_SECRET && process.env.NODE_ENV === 'production') {
  // Fail fast: never boot with an unsigned token surface.
  throw new Error('JWT_SECRET must be set in production');
}

const app = Fastify({
  logger: true,
  // Reject oversized payloads early (image uploads go through multipart limits).
  bodyLimit: 1_048_576,
});

app.register(cors, {
  origin: WEB_ORIGIN.split(','),
  credentials: true, // refresh cookie is httpOnly + SameSite=Strict
});
app.register(cookie);
app.register(jwt, {
  secret: JWT_SECRET ?? 'dev-only-insecure-secret',
  sign: { expiresIn: '15m' }, // short-lived access token by design
});

/* ------------------------------ validation hook ----------------------------- */
app.setErrorHandler((error, _request, reply) => {
  if (error instanceof ZodError) {
    return reply.status(422).send({
      error: 'Validation failed',
      issues: error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }
  app.log.error(error);
  return reply.status(500).send({ error: 'Internal server error' });
});

/* ----------------------------------- routes --------------------------------- */
app.get('/api/health', async () =>
  healthSchema.parse({
    ok: true,
    service: 'aazhi-api',
    timestamp: new Date().toISOString(),
  }),
);

app.post('/api/v1/auth/login', async (request, reply) => {
  const dto = loginSchema.parse(request.body);
  // Phase 2: Prisma lookup + Argon2id verify + rotating refresh cookie.
  request.log.info({ email: dto.email }, 'login attempt (stub)');
  return reply.status(501).send({ error: 'Auth persistence lands with the Neon connection' });
});

/* ----------------------------------- boot ----------------------------------- */
const start = async (): Promise<void> => {
  try {
    await app.listen({ port: PORT, host: '0.0.0.0' });
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

void start();