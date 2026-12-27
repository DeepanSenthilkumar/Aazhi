import type { FastifyInstance } from 'fastify';
import { loginSchema, tokenPairSchema } from '@aazhi/shared';
import prisma from '../lib/prisma';
import {
  signAccess, verifyPassword, issueRefreshToken, rotateRefreshToken,
  revokeRefreshFromCookie, clearRefreshCookie, ACCESS_TTL_SECONDS,
} from '../lib/auth';

/** POST /login, POST /refresh, POST /logout, GET /me */
export default async function authRoutes(app: FastifyInstance) {
  const secure = app.config.NODE_ENV === 'production';

  app.post('/login', async (request, reply) => {
    const dto = loginSchema.parse(request.body);
    const user = await prisma.user.findUnique({ where: { email: dto.email.toLowerCase() } });
    // Same 401 for unknown email and wrong password — no user enumeration.
    if (!user || !(await verifyPassword(dto.password, user.passwordHash))) {
      return reply.code(401).send({ error: 'Invalid credentials' });
    }
    const accessToken = signAccess(app, { sub: user.id, role: user.role, email: user.email });
    await issueRefreshToken(user.id, reply, secure);
    return tokenPairSchema.parse({
      accessToken,
      expiresInSeconds: ACCESS_TTL_SECONDS,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    });
  });

  app.post('/refresh', async (request, reply) => {
    const user = await rotateRefreshToken(request, reply, secure);
    if (!user) {
      clearRefreshCookie(reply, secure);
      return reply.code(401).send({ error: 'Session expired or revoked' });
    }
    const accessToken = signAccess(app, { sub: user.id, role: user.role, email: user.email });
    return tokenPairSchema.parse({
      accessToken,
      expiresInSeconds: ACCESS_TTL_SECONDS,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    });
  });

  app.post('/logout', async (request, reply) => {
    await revokeRefreshFromCookie(request);
    clearRefreshCookie(reply, secure);
    return { ok: true };
  });

  app.get('/me', { preHandler: [app.authenticate] }, async (request) => ({
    user: { id: request.user.sub, email: request.user.email, role: request.user.role },
  }));
}
