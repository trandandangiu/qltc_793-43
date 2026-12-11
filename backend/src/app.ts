import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler } from './middlewares/error-handler.js';
import { analyticsRouter } from './modules/analytics/analytics-router.js';
import { billingRouter } from './modules/billing/billing-router.js';
import { fixedExpensesRouter } from './modules/fixed-expenses/fixed-expenses-router.js';
import { settingsRouter } from './modules/settings/settings-router.js';
import { transactionsRouter } from './modules/transactions/transactions-router.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        const isAllowedLocal =
          origin === env.frontendUrl ||
          /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+):5138$/.test(
            origin,
          );
        callback(null, isAllowedLocal);
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'qltc-backend', port: env.port });
  });

  app.use('/api/settings', settingsRouter);
  app.use('/api/billing', billingRouter);
  app.use('/api/transactions', transactionsRouter);
  app.use('/api/fixed-expenses', fixedExpensesRouter);
  app.use('/api/analytics', analyticsRouter);

  app.use(errorHandler);
  return app;
}
