import express from 'express';
import cors from 'cors';
import { createRequire } from 'node:module';
import type { RequestHandler } from 'express';
import { env, assertAuthConfiguration } from './config/env.js';
import { pool } from './db/pool.js';
import authRoutes from './modules/auth/auth.routes.js';
import syncRoutes from './modules/sync/sync.routes.js';
import { ApiError } from './shared/errors.js';

// Helmet 8 exposes conditional ESM/CJS entry points whose default import type
// can be misread by Vercel's TypeScript analyzer. Load its CommonJS entry from
// this ESM module using Node's supported interop helper.
const require = createRequire(import.meta.url);
const helmet = require('helmet') as () => RequestHandler;

assertAuthConfiguration();

const app = express();
const allowedOrigins = env.CORS_ORIGINS?.split(',').map((origin) => origin.trim()).filter(Boolean) ?? [];

app.disable('x-powered-by');
if (env.NODE_ENV === 'production') app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (
      !origin ||
      env.NODE_ENV !== 'production' ||
      allowedOrigins.includes('*') ||
      allowedOrigins.includes(origin)
    ) {
      return callback(null, true);
    }
    return callback(new ApiError(403, 'This origin is not allowed.', 'ORIGIN_NOT_ALLOWED'));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Authorization', 'Content-Type'],
  maxAge: 600,
}));
app.use(express.json({ limit: '256kb' }));
app.use(express.urlencoded({ extended: false, limit: '8kb' }));

app.get('/api/v1/health', (_req, res) => res.json({ status: 'ok', service: 'numcrunch-api' }));
app.get('/api/v1/health/ready', async (_req, res, next) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ready', database: 'connected' });
  } catch (error) {
    next(error);
  }
});
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/sync', syncRoutes);

app.use((_req, _res, next) => next(new ApiError(404, 'Route not found.', 'NOT_FOUND')));
app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (error instanceof ApiError) {
    return res.status(error.status).json({ message: error.message, code: error.code });
  }
  if (error instanceof SyntaxError && 'status' in error && (error as { status?: number }).status === 400 && 'body' in error) {
    return res.status(400).json({ message: 'Invalid JSON request payload.', code: 'BAD_REQUEST' });
  }
  // Avoid logging request bodies or database connection strings.
  console.error('Unhandled API error:', error instanceof Error ? error.message : 'Unknown error');
  return res.status(500).json({ message: 'An unexpected server error occurred.', code: 'INTERNAL_ERROR' });
});

export default app;
