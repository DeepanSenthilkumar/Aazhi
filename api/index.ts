import type { IncomingMessage, ServerResponse } from 'node:http';
import { buildApp } from '../apps/api/src/app';

// Single-project deployment: this root-level function serves the whole API.
// vercel.json rewrites /api/* here. Vercel's Node runtime hands us the raw
// (req, res); Fastify routes them directly via app.routing, which preserves the
// original /api/... path so Fastify's own router matches health + v1 routes.
const app = buildApp();
const ready = app.ready();

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  await ready;
  app.routing(req, res);
}
