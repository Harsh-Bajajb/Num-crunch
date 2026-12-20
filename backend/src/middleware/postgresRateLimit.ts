import { createHmac } from 'node:crypto';
import type { RequestHandler } from 'express';
import { env } from '../config/env.js';
import { pool } from '../db/pool.js';

interface RateLimitOptions {
  bucket: string;
  windowMs: number;
  limit: number;
  message: string;
}

let cleanupCounter = 0;

/** Shared fixed-window limiter. Only an HMAC of the client address is stored. */
export function postgresRateLimit(options: RateLimitOptions): RequestHandler {
  return (req, res, next) => {
    void (async () => {
      const clientAddress = req.ip ?? req.socket.remoteAddress ?? 'unknown';
      const keyHash = createHmac('sha256', env.JWT_SECRET!)
        .update(`${options.bucket}\0${clientAddress}`)
        .digest('hex');

      const result = await pool.query<{ hit_count: number; expires_at: Date }>(
        `INSERT INTO auth_rate_limits (key_hash, hit_count, window_started_at, expires_at)
         VALUES ($1, 1, now(), now() + ($2::double precision * interval '1 millisecond'))
         ON CONFLICT (key_hash) DO UPDATE SET
           hit_count = CASE
             WHEN auth_rate_limits.expires_at <= now() THEN 1
             ELSE LEAST(auth_rate_limits.hit_count + 1, $3::integer)
           END,
           window_started_at = CASE
             WHEN auth_rate_limits.expires_at <= now() THEN now()
             ELSE auth_rate_limits.window_started_at
           END,
           expires_at = CASE
             WHEN auth_rate_limits.expires_at <= now()
               THEN now() + ($2::double precision * interval '1 millisecond')
             ELSE auth_rate_limits.expires_at
           END
         RETURNING hit_count, expires_at`,
        [keyHash, options.windowMs, options.limit + 1],
      );

      const hitCount = result.rows[0]!.hit_count;
      const resetAt = result.rows[0]!.expires_at;
      const retryAfterSeconds = Math.max(1, Math.ceil((resetAt.getTime() - Date.now()) / 1000));
      res.setHeader('RateLimit-Limit', options.limit);
      res.setHeader('RateLimit-Remaining', Math.max(0, options.limit - hitCount));
      res.setHeader('RateLimit-Reset', retryAfterSeconds);

      cleanupCounter++;
      if (cleanupCounter >= 128) {
        cleanupCounter = 0;
        await pool.query('DELETE FROM auth_rate_limits WHERE expires_at <= now()').catch(() => undefined);
      }

      if (hitCount > options.limit) {
        res.setHeader('Retry-After', retryAfterSeconds);
        res.status(429).json({ message: options.message });
        return;
      }
      next();
    })().catch(next);
  };
}
