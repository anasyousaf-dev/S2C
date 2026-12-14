import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config, isTestMode } from './config';
import { errorMiddleware } from './lib/errors';
import { authRouter } from './routes/auth';
import { zonesRouter } from './routes/zones';
import { ordersRouter, sellerRouter, trackingRouter } from './routes/orders';
import { riderRouter } from './routes/rider';
import { paymentsRouter } from './routes/payments';
import { notificationsRouter } from './routes/notifications';
import { adminRouter } from './routes/admin';
import { filesRouter } from './routes/files';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin) return cb(null, true);
        if (
          config.corsOrigins.includes('*') ||
          config.corsOrigins.includes(origin) ||
          origin.startsWith('http://localhost:') ||
          origin.startsWith('http://127.0.0.1:')
        ) {
          return cb(null, true);
        }
        return cb(null, false);
      },
      credentials: true,
    }),
  );

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/health', (_req, res) => {
    res.json({
      ok: true,
      service: 's2c-api',
      testMode: isTestMode(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/auth', authRouter);
  app.use('/zones', zonesRouter);
  app.use('/orders', ordersRouter);
  app.use('/seller', sellerRouter);
  app.use('/track', trackingRouter);
  app.use('/rider', riderRouter);
  app.use('/payments', paymentsRouter);
  app.use('/notifications', notificationsRouter);
  app.use('/admin', adminRouter);
  app.use('/files', filesRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Route not found', code: 'NOT_FOUND' });
  });

  app.use(errorMiddleware);
  return app;
}
