import { randomBytes } from 'node:crypto';
import { hash, verify } from '@node-rs/argon2';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import prisma from './prisma';

export const REFRESH_COOKIE = 'aazhi_rt';
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
/** Access token lifetime — must match the `expiresIn: '15m'` JWT option in index.ts. */
export const ACCESS_TTL_SECONDS = 15 * 60;

/** Argon2id password hashing (memory-hard, side-channel resistant). */
export const hashPassword = (plain: string) => hash(plain);
export const verifyPassword = (plain: string, digest: string) => verify(digest, plain);

export const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export interface AccessPayload {
  sub: string;
  role: string;
  email: string;
}

export const signAccess = (app: FastifyInstance, payload: AccessPayload) =>
  app.jwt.sign(payload);

/** Creates a refresh token row; cookie carries `id.raw` so lookup + verify are both required. */
export async function issueRefreshToken(userId: string, reply: FastifyReply, secure: boolean) {
  const raw = randomBytes(48).toString('hex');
  const row = await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash: await hash(raw),
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    },
  });
  setRefreshCookie(reply, `${row.id}.${raw}`, secure);
  return row;
}

export function setRefreshCookie(reply: FastifyReply, value: string, secure: boolean) {
  reply.setCookie(REFRESH_COOKIE, value, {
    httpOnly: true,
    // Cross-origin (web and api on different hosts in production) requires
    // SameSite=None + Secure; local dev stays Strict on plaintext http.
    sameSite: secure ? 'none' : 'strict',
    secure,
    path: '/api/v1/auth',
    maxAge: Math.floor(REFRESH_TTL_MS / 1000),
  });
}

export function clearRefreshCookie(reply: FastifyReply, secure: boolean) {
  reply.clearCookie(REFRESH_COOKIE, { httpOnly: true, sameSite: secure ? 'none' : 'strict', secure, path: '/api/v1/auth' });
}

function parseRefreshCookie(request: FastifyRequest): { id: string; raw: string } | null {
  const value = request.cookies?.[REFRESH_COOKIE];
  if (!value) return null;
  const dot = value.indexOf('.');
  if (dot < 1) return null;
  return { id: value.slice(0, dot), raw: value.slice(dot + 1) };
}

/**
 * Rotation with reuse detection: a presented-but-revoked token means theft,
 * so the whole family (all rows of the user) is revoked.
 */
export async function rotateRefreshToken(request: FastifyRequest, reply: FastifyReply, secure: boolean) {
  const parsed = parseRefreshCookie(request);
  if (!parsed) return null;
  const row = await prisma.refreshToken.findUnique({
    where: { id: parsed.id },
    include: { user: true },
  });
  if (!row || row.expiresAt.getTime() < Date.now()) return null;
  if (row.revokedAt) {
    await prisma.refreshToken.updateMany({
      where: { userId: row.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return null;
  }
  if (!(await verify(row.tokenHash, parsed.raw))) return null;
  await prisma.refreshToken.update({ where: { id: row.id }, data: { revokedAt: new Date() } });
  await issueRefreshToken(row.userId, reply, secure);
  return row.user;
}

export async function revokeRefreshFromCookie(request: FastifyRequest) {
  const parsed = parseRefreshCookie(request);
  if (!parsed) return;
  await prisma.refreshToken
    .update({ where: { id: parsed.id }, data: { revokedAt: new Date() } })
    .catch(() => undefined);
}

/** Route guard — verifies the bearer access JWT and exposes request.user. */
export async function authenticate(request: FastifyRequest, reply: FastifyReply) {
  try {
    await request.jwtVerify();
  } catch {
    return reply.code(401).send({ error: 'Unauthorized' });
  }
  if (request.user.role !== 'ADMIN') {
    return reply.code(403).send({ error: 'Admin role required' });
  }
  return undefined;
}
