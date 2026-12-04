import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { env, getDischargeBridgeEndpoint, isSupabaseConfigured } from './config/env.js';
import apiRoutes from './routes/index.js';
import { HttpError } from './utils/errors.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.clientOrigin.split(',').map((o) => o.trim()),
      credentials: false,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'mock-hms-server',
      hospital_id: env.hospitalId,
      hospital_name: env.hospitalName,
      supabase_configured: isSupabaseConfigured(),
      dischargebridge_endpoint: getDischargeBridgeEndpoint(),
      dischargebridge_secret_configured: Boolean(env.dischargeBridgeSecret),
    });
  });

  app.use('/api', apiRoutes);

  app.use((_req, res) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'Requested API route does not exist.',
      },
    });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) {
      return res.status(err.statusCode).json({
        error: {
          code: err.code,
          message: err.message,
          ...(err.details ? { details: err.details } : {}),
        },
      });
    }

    const fallback = err as Error & { statusCode?: number; code?: string };
    const statusCode = fallback.statusCode || 500;
    return res.status(statusCode).json({
      error: {
        code: fallback.code || 'INTERNAL_SERVER_ERROR',
        message: fallback.message || 'An unexpected server error occurred.',
      },
    });
  });

  return app;
}
