import http from 'node:http';
import { assertSafeConfig, config, isTestMode } from './config';
import { createApp } from './app';
import { attachSocketServer } from './lib/socket';
import { prisma } from './lib/prisma';
import { rotateExpiredOffers } from './services/batchService';

async function main() {
  assertSafeConfig(process.env);
  await prisma.$connect();

  const app = createApp();
  const server = http.createServer(app);
  attachSocketServer(server);

  // Periodically rotate expired rider batch offers every 15s
  const offerSweep = setInterval(() => {
    rotateExpiredOffers().catch((err) => {
      console.error('[offer-sweep] error:', err);
    });
  }, 15_000);
  offerSweep.unref();

  server.listen(config.port, () => {
    console.log(
      `[s2c-api] listening on http://localhost:${config.port} (NODE_ENV=${config.nodeEnv}, TEST_MODE=${isTestMode()})`,
    );
  });

  const shutdown = async () => {
    clearInterval(offerSweep);
    server.close();
    await prisma.$disconnect();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[s2c-api] startup failed:', err);
  process.exit(1);
});
