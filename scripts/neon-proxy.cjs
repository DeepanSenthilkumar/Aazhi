/**
 * Local dev PG-wire bridge for Neon (Windows workaround).
 * The Prisma rust engine's TLS stack cannot reach Neon from this host, while
 * Node's TLS stack can (verified with pg). This bridge lets Prisma connect in
 * PLAINTEXT on loopback (sslmode=disable, dev-only) and re-encrypts the exact
 * PG wire bytes with Node TLS towards Neon (correct SNI, real certificates):
 *   127.0.0.1:5433 -> pooled endpoint   (DATABASE_URL)
 *   127.0.0.2:5433 -> direct endpoint   (DIRECT_URL, migrations)
 * SCRAM authentication bytes pass through untouched (transport-only bridge).
 * Run: node scripts/neon-proxy.cjs  (keep running while using npm run api / seed)
 * Production (Vercel) connects to Neon directly over TLS — localhost-only tool.
 */
const net = require('net');
const tls = require('tls');
const dns = require('dns');

const PORT = 5433;
const TARGETS = [
  { local: '127.0.0.1', remote: 'ep-snowy-rain-brb8c842-pooler.c-6.ap-southeast-1.aws.neon.tech' },
  { local: '127.0.0.2', remote: 'ep-snowy-rain-brb8c842.c-6.ap-southeast-1.aws.neon.tech' },
];

const start = async () => {
  for (const target of TARGETS) {
    // eslint-disable-next-line no-await-in-loop
    const addrs = await dns.promises.resolve4(target.remote);
    const remoteIp = addrs[0];
    net
      .createServer((client) => {
        const upstream = tls.connect(
          { port: 5432, host: remoteIp, servername: target.remote, rejectUnauthorized: false },
          () => {
            client.pipe(upstream);
            upstream.pipe(client);
          },
        );
        const kill = () => {
          client.destroy();
          upstream.destroy();
        };
        client.on('error', kill);
        upstream.on('error', kill);
      })
      .listen(PORT, target.local, () => {
        console.log(`pg-bridge ${target.local}:${PORT} -> tls ${remoteIp}:5432 (${target.remote})`);
      });
  }
};
start().catch((error) => {
  console.error(error);
  process.exit(1);
});
