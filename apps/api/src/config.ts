import 'dotenv/config';
import path from 'node:path';

export interface AppConfig {
  nodeEnv: string;
  port: number;
  corsOrigins: string[];
  publicApiUrl: string;
  trackingBaseUrl: string;
  databaseUrl: string;
  jwtAccessSecret: string;
  jwtRefreshSecret: string;
  jwtAccessTtl: string;
  jwtRefreshTtl: string;
  testMode: boolean;
  otpProvider: 'console' | 'whatsapp' | 'sms';
  paymentProvider: 'simulated' | 'jazzcash' | 'easypaisa';
  storageDriver: 'local' | 's3';
  uploadDir: string;
}

export function assertSafeConfig(env: NodeJS.ProcessEnv = process.env): void {
  const nodeEnv = (env.NODE_ENV || 'development').toLowerCase();
  const testMode = String(env.TEST_MODE || 'false').toLowerCase() === 'true';
  if (nodeEnv === 'production' && testMode) {
    throw new Error(
      'FATAL: TEST_MODE=true is forbidden when NODE_ENV=production. Refusing to start.',
    );
  }
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  assertSafeConfig(env);
  const nodeEnv = env.NODE_ENV || 'development';
  const testMode = String(env.TEST_MODE || 'false').toLowerCase() === 'true';
  const port = Number(env.PORT || 4000);
  const corsRaw =
    env.CORS_ORIGIN ||
    'http://localhost:8081,http://localhost:5173,http://localhost:5174,http://localhost:19006';

  const otpRaw = (env.OTP_PROVIDER || 'console').toLowerCase();
  const otpProvider =
    otpRaw === 'whatsapp' || otpRaw === 'sms' ? otpRaw : 'console';

  const payRaw = (
    env.PAYMENT_PROVIDER || (testMode ? 'simulated' : 'jazzcash')
  ).toLowerCase();
  const paymentProvider =
    payRaw === 'jazzcash' || payRaw === 'easypaisa' ? payRaw : 'simulated';

  const storageRaw = (env.STORAGE_DRIVER || 'local').toLowerCase();
  const storageDriver = storageRaw === 's3' ? 's3' : 'local';

  const uploadDir = path.resolve(
    process.cwd(),
    env.UPLOAD_DIR || (process.cwd().endsWith('apps/api') ? 'uploads' : 'apps/api/uploads'),
  );

  return {
    nodeEnv,
    port,
    corsOrigins: corsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    publicApiUrl: (env.PUBLIC_API_URL || `http://localhost:${port}`).replace(
      /\/+$/,
      '',
    ),
    trackingBaseUrl: (env.TRACKING_BASE_URL || 'http://localhost:5174').replace(
      /\/+$/,
      '',
    ),
    databaseUrl: env.DATABASE_URL || '',
    jwtAccessSecret:
      env.JWT_ACCESS_SECRET || 'dev-only-access-secret-do-not-use-in-prod',
    jwtRefreshSecret:
      env.JWT_REFRESH_SECRET || 'dev-only-refresh-secret-do-not-use-in-prod',
    jwtAccessTtl: env.JWT_ACCESS_TTL || '1h',
    jwtRefreshTtl: env.JWT_REFRESH_TTL || '30d',
    testMode,
    otpProvider,
    paymentProvider,
    storageDriver,
    uploadDir,
  };
}

export const config = loadConfig();

export function isTestMode(): boolean {
  assertSafeConfig(process.env);
  return String(process.env.TEST_MODE || 'false').toLowerCase() === 'true';
}
