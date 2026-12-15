import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { getDatabase } from '../database/db';
import { SettingsRepository } from '../database/repositories/settingsRepository';
import { AuthCredentials, AuthSession, AuthUser } from '../types/auth';
import { queueInitialSnapshot } from './syncQueue';

const SESSION_KEY = 'numcrunch.auth.session.v1';
const OWNER_KEY = 'auth_owner_user_id';
const API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL || '').replace(/\/+$/, '');
let webSession: string | null = null;
let restoreSessionInFlight: Promise<AuthSession | null> | null = null;
let sessionWriteQueue: Promise<void> = Promise.resolve();

export class AuthServiceError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = 'AuthServiceError';
  }
}

async function readSession(): Promise<string | null> {
  if (Platform.OS === 'web') return webSession;
  return SecureStore.getItemAsync(SESSION_KEY);
}

async function writeSession(value: string | null): Promise<void> {
  if (Platform.OS === 'web') {
    webSession = value;
    return;
  }
  if (value === null) return SecureStore.deleteItemAsync(SESSION_KEY);
  await SecureStore.setItemAsync(SESSION_KEY, value);
}

async function request<T>(path: string, body: unknown, accessToken?: string): Promise<T> {
  if (!API_BASE_URL) {
    throw new AuthServiceError(
      'Cloud sign-in is not configured yet. Set EXPO_PUBLIC_API_BASE_URL after the backend is deployed.'
    );
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/v1${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify(body),
    });
  } catch {
    throw new AuthServiceError('Could not reach NumCrunch. Check your connection and try again.');
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = typeof payload.message === 'string' ? payload.message : 'Request failed. Please try again.';
    throw new AuthServiceError(message, response.status);
  }
  return payload as T;
}

async function cacheUser(user: AuthUser): Promise<void> {
  const db = await getDatabase();
  const operation = async () => db.withExclusiveTransactionAsync(async (transaction) => {
    const now = new Date().toISOString();
    const owner = await transaction.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', [OWNER_KEY]);
    if (owner && owner.value !== user.id) {
      throw new AuthServiceError(
        'This device already contains finance data linked to another account. Sign in with that account to protect the existing data.'
      );
    }
    await transaction.runAsync(
      `INSERT INTO users (id, email, display_name, created_at, updated_at, last_login_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET email = excluded.email, display_name = excluded.display_name,
         updated_at = excluded.updated_at, last_login_at = excluded.last_login_at`,
      [user.id, user.email, user.displayName, user.createdAt, now, now]
    );
    if (!owner) {
      await queueInitialSnapshot(transaction);
      await transaction.runAsync('INSERT INTO settings(key,value) VALUES(?,?)', [OWNER_KEY, user.id]);
    }
  });
  const next = sessionWriteQueue.then(operation);
  sessionWriteQueue = next.then(() => undefined, () => undefined);
  await next;
}

async function saveSession(session: AuthSession): Promise<AuthSession> {
  try {
    await cacheUser(session.user);
  } catch (error) {
    await request('/auth/logout', { refreshToken: session.refreshToken }, session.accessToken).catch(() => undefined);
    throw error;
  }
  try {
    await writeSession(JSON.stringify(session));
  } catch {
    await request('/auth/logout', { refreshToken: session.refreshToken }, session.accessToken).catch(() => undefined);
    throw new AuthServiceError('Could not securely save this session on the device. Sign-in was stopped.');
  }
  return session;
}

export class AuthService {
  static async register(credentials: AuthCredentials): Promise<AuthSession> {
    const result = await request<AuthSession>('/auth/register', credentials);
    return saveSession(result);
  }

  static async signIn(credentials: AuthCredentials): Promise<AuthSession> {
    const result = await request<AuthSession>('/auth/login', credentials);
    return saveSession(result);
  }

  static restoreSession(): Promise<AuthSession | null> {
    if (restoreSessionInFlight) return restoreSessionInFlight;
    restoreSessionInFlight = restoreSessionFromStorage().finally(() => { restoreSessionInFlight = null; });
    return restoreSessionInFlight;
  }

  static async signOut(): Promise<void> {
    const session = await this.restoreSession();
    if (session) {
      try {
        await request('/auth/logout', { refreshToken: session.refreshToken }, session.accessToken);
      } catch {
        // Clearing the local credentials is enough to close this device's gate.
      }
    }
    await writeSession(null);
  }

  static async getCachedUser(): Promise<AuthUser | null> {
    const raw = await readSession();
    if (!raw) return null;
    try {
      return (JSON.parse(raw) as AuthSession).user;
    } catch {
      return null;
    }
  }
}

async function restoreSessionFromStorage(): Promise<AuthSession | null> {
    const raw = await readSession();
    if (!raw) return null;

    let session: AuthSession;
    try {
      session = JSON.parse(raw) as AuthSession;
      if (!session.user?.id || !session.accessToken || !session.refreshToken) throw new Error('Invalid session');
    } catch {
      await writeSession(null);
      return null;
    }

    const ownerId = await SettingsRepository.get(OWNER_KEY);
    if (ownerId && ownerId !== session.user.id) {
      await writeSession(null);
      return null;
    }

    if (session.accessExpiresAt > Date.now() + 30_000) return session;

    try {
      const refreshed = await request<AuthSession>('/auth/refresh', { refreshToken: session.refreshToken });
      return saveSession(refreshed);
    } catch (error) {
      if (error instanceof AuthServiceError && error.status === 401) {
        await writeSession(null);
        return null;
      }
      // Preserve the last valid local session while offline. The server will
      // reject expired access tokens, but the local ledger remains available.
      return session;
    }
}
