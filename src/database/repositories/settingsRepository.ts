import { getDatabase } from '../db';
import { generateSalt, hashPin, verifyPin } from '../../utils/pin';

export class SettingsRepository {
  static async get(key: string): Promise<string | null> {
    const db = await getDatabase();
    const result = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
    return result?.value ?? null;
  }

  static async set(key: string, value: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync(
      `INSERT INTO settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [key, value]
    );
  }

  static async remove(key: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM settings WHERE key = ?', [key]);
  }

  // PIN Protection helpers
  static async hasPin(): Promise<boolean> {
    const hash = await this.get('pin_hash');
    return Boolean(hash && hash.length > 0);
  }

  static async setPin(newPin: string): Promise<void> {
    const salt = generateSalt(16);
    const hash = hashPin(newPin, salt);
    await this.set('pin_salt', salt);
    await this.set('pin_hash', hash);
  }

  static async verifyPin(enteredPin: string): Promise<boolean> {
    const salt = await this.get('pin_salt');
    const hash = await this.get('pin_hash');
    if (!salt || !hash) {
      return false;
    }
    return verifyPin(enteredPin, salt, hash);
  }

  static async removePin(): Promise<void> {
    await this.remove('pin_salt');
    await this.remove('pin_hash');
  }
}
