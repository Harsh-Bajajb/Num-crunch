import { createHash, randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { SignOptions } from 'jsonwebtoken';
import { PoolClient } from 'pg';
import { env } from '../../config/env.js';
import { pool } from '../../db/pool.js';
import { ApiError } from '../../shared/errors.js';
import { LoginInput, RegisterInput } from './auth.schema.js';
import { AuthRepository, UserRecord } from './auth.repository.js';

const ACCESS_TTL_SECONDS = 15 * 60;
const REFRESH_TTL_DAYS = 30;

export interface PublicUser {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
}

function publicUser(user: Pick<UserRecord, 'id' | 'email' | 'display_name' | 'created_at'>): PublicUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.display_name,
    createdAt: new Date(user.created_at).toISOString(),
  };
}

function newRefreshToken(sessionId: string): string {
  return `${sessionId}.${randomBytes(32).toString('base64url')}`;
}

function tokenHash(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function issueAccessToken(userId: string, sessionId: string): string {
  const options: SignOptions = { expiresIn: ACCESS_TTL_SECONDS, issuer: 'numcrunch-api', audience: 'numcrunch-app' };
  return jwt.sign({ sub: userId, sid: sessionId }, env.JWT_SECRET!, options);
}

async function createSession(client: PoolClient, user: UserRecord | Omit<UserRecord, 'password_hash'>) {
  const sessionId = randomUUID();
  const refreshToken = newRefreshToken(sessionId);
  const refreshExpiresAt = new Date(Date.now() + REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);
  await client.query(
    'INSERT INTO auth_sessions (id, user_id, refresh_token_hash, expires_at) VALUES ($1, $2, $3, $4)',
    [sessionId, user.id, tokenHash(refreshToken), refreshExpiresAt]
  );
  return {
    user: publicUser(user),
    accessToken: issueAccessToken(user.id, sessionId),
    refreshToken,
    accessExpiresAt: Date.now() + ACCESS_TTL_SECONDS * 1000,
  };
}

export const AuthService = {
  async register(input: RegisterInput) {
    const passwordHash = await bcrypt.hash(input.password, 12);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const inserted = await client.query<UserRecord>(
        `INSERT INTO users (id, email, display_name, password_hash)
         VALUES ($1, $2, $3, $4)
         RETURNING id, email, display_name, password_hash, created_at`,
        [randomUUID(), input.email, input.displayName, passwordHash]
      );
      const session = await createSession(client, inserted.rows[0]!);
      await client.query('COMMIT');
      return session;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      if ((error as { code?: string }).code === '23505') {
        throw new ApiError(409, 'An account with this email already exists.', 'EMAIL_IN_USE');
      }
      throw error;
    } finally {
      client.release();
    }
  },

  async signIn(input: LoginInput) {
    const user = await AuthRepository.findUserByEmail(input.email);
    if (!user || !(await bcrypt.compare(input.password, user.password_hash))) {
      throw new ApiError(401, 'Email or password is incorrect.', 'INVALID_CREDENTIALS');
    }
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const session = await createSession(client, user);
      await client.query('COMMIT');
      return session;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  },

  async refresh(refreshToken: string) {
    const sessionId = refreshToken.split('.', 1)[0];
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const existing = await client.query<{ id: string; user_id: string; refresh_token_hash: string; expires_at: Date; revoked_at: Date | null }>(
        'SELECT id, user_id, refresh_token_hash, expires_at, revoked_at FROM auth_sessions WHERE id = $1 FOR UPDATE',
        [sessionId]
      );
      const session = existing.rows[0];
      const valid = session
        && !session.revoked_at
        && new Date(session.expires_at).getTime() > Date.now()
        && session.refresh_token_hash === tokenHash(refreshToken);
      if (!valid) throw new ApiError(401, 'Your session has expired. Sign in again.', 'SESSION_EXPIRED');

      const userResult = await client.query<Omit<UserRecord, 'password_hash'>>(
        'SELECT id, email, display_name, created_at FROM users WHERE id = $1',
        [session.user_id]
      );
      const user = userResult.rows[0];
      if (!user) throw new ApiError(401, 'Your account is no longer available.', 'ACCOUNT_UNAVAILABLE');

      await client.query('UPDATE auth_sessions SET revoked_at = now() WHERE id = $1', [session.id]);
      const next = await createSession(client, user);
      await client.query('COMMIT');
      return next;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  },

  async signOut(refreshToken: string) {
    await pool.query(
      'UPDATE auth_sessions SET revoked_at = now() WHERE refresh_token_hash = $1 AND revoked_at IS NULL',
      [tokenHash(refreshToken)]
    );
  },

  async getUser(userId: string) {
    const user = await AuthRepository.findUserById(userId);
    if (!user) throw new ApiError(404, 'Account not found.', 'ACCOUNT_NOT_FOUND');
    return publicUser(user);
  },
};

export function verifyAccessToken(token: string): { userId: string; sessionId: string } {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET!, {
      issuer: 'numcrunch-api',
      audience: 'numcrunch-app',
    });
    if (typeof payload === 'string' || !payload.sub || typeof payload.sid !== 'string') {
      throw new Error('Invalid token claims');
    }
    return { userId: payload.sub, sessionId: payload.sid };
  } catch {
    throw new ApiError(401, 'Sign in to continue.', 'AUTH_REQUIRED');
  }
}

export async function isSessionActive(userId: string, sessionId: string): Promise<boolean> {
  const result = await pool.query(
    `SELECT 1 FROM auth_sessions
     WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL AND expires_at > now()`,
    [sessionId, userId]
  );
  return result.rowCount === 1;
}
