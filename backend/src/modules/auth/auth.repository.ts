import { randomUUID } from 'node:crypto';
import { pool } from '../../db/pool.js';

export interface UserRecord {
  id: string;
  email: string;
  display_name: string;
  password_hash: string;
  created_at: Date;
  email_verified_at: Date | null;
}

export const AuthRepository = {
  async createUser(input: { email: string; displayName: string; passwordHash: string }): Promise<UserRecord> {
    const result = await pool.query<UserRecord>(
      `INSERT INTO users (id, email, display_name, password_hash)
       VALUES ($1, $2, $3, $4)
       RETURNING id, email, display_name, password_hash, created_at, email_verified_at`,
      [randomUUID(), input.email, input.displayName, input.passwordHash]
    );
    return result.rows[0]!;
  },

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const result = await pool.query<UserRecord>(
      'SELECT id, email, display_name, password_hash, created_at, email_verified_at FROM users WHERE email = $1',
      [email]
    );
    return result.rows[0] ?? null;
  },

  async findUserById(id: string): Promise<Omit<UserRecord, 'password_hash'> | null> {
    const result = await pool.query<Omit<UserRecord, 'password_hash'>>(
      'SELECT id, email, display_name, created_at, email_verified_at FROM users WHERE id = $1',
      [id]
    );
    return result.rows[0] ?? null;
  },
};
