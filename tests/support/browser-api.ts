import http from 'node:http';

async function main() {
  const databaseUrl = new URL(process.env.TEST_DATABASE_URL || '');
  if (
    databaseUrl.protocol !== 'postgresql:' ||
    !['127.0.0.1', 'localhost'].includes(databaseUrl.hostname) ||
    !/^\/s2c_test(?:_[a-z0-9_]+)?$/.test(databaseUrl.pathname)
  ) {
    throw new Error('Browser tests require a local s2c_test database.');
  }
  Object.assign(process.env, {
    DATABASE_URL: databaseUrl.href,
    NODE_ENV: 'test',
    TEST_MODE: 'true',
    OTP_PROVIDER: 'console',
    PAYMENT_PROVIDER: 'simulated',
    ADMIN_NAME: 'Browser Test Administrator',
    ADMIN_PHONE: '03009990091',
    ADMIN_PASSWORD: 'BrowserTestAdmin!91',
  });

  const { seedDatabase } = await import('../../apps/api/prisma/seed');
  const { createApp } = await import('../../apps/api/src/app');
  const { attachSocketServer } = await import('../../apps/api/src/lib/socket');
  await seedDatabase();
  const server = http.createServer(createApp());
  attachSocketServer(server);
  server.listen(4000, '127.0.0.1');
}

void main().catch(() => {
  console.error(
    'Could not start the browser test API. Check the local test database and migrations.',
  );
  process.exitCode = 1;
});
