import * as FileSystem from 'expo-file-system/legacy';
import * as SQLite from 'expo-sqlite';
import { closeDatabase, DB_NAME, getDatabase } from '../database/db';
import { StorageService } from './storageService';

export class BackupService {
  /**
   * Helper to get database file path on device
   */
  static getDbFilePath(): string {
    const base = FileSystem.documentDirectory || '';
    return `${base}SQLite/${DB_NAME}`;
  }

  /**
   * Creates a full SQLite database backup and exports to Documents/PersonalFinanceTracker/Backups/
   */
  static async createBackup(): Promise<{
    success: boolean;
    filePath: string;
    safSaved: boolean;
    message: string;
  }> {
    try {
      const db = await getDatabase();

      // Check database integrity prior to backup
      const integrity = await db.getFirstAsync<{ integrity_check: string }>('PRAGMA integrity_check;');
      if (integrity?.integrity_check !== 'ok') {
        throw new Error(`Database integrity check failed: ${integrity?.integrity_check}`);
      }

      // Serialize current database using expo-sqlite serializeAsync
      const serializedData = await db.serializeAsync();

      // Convert Uint8Array to base64
      let binaryStr = '';
      const len = serializedData.byteLength;
      for (let i = 0; i < len; i++) {
        binaryStr += String.fromCharCode(serializedData[i]);
      }
      // base64 encode
      const base64Content = btoa(binaryStr);

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `FinanceTracker_Backup_${timestamp.substring(0, 19)}.db`;

      const result = await StorageService.exportFile({
        filename,
        mimeType: 'application/x-sqlite3',
        subfolder: 'Backups',
        base64Data: base64Content,
      });

      return result;
    } catch (error: any) {
      return {
        success: false,
        filePath: '',
        safSaved: false,
        message: `Backup failed: ${error.message}`,
      };
    }
  }

  /**
   * Validates a backup file before restoring
   */
  static async validateBackupFile(fileUri: string): Promise<{ valid: boolean; reason?: string }> {
    try {
      const fileInfo = await FileSystem.getInfoAsync(fileUri);
      if (!fileInfo.exists) {
        return { valid: false, reason: 'Selected backup file does not exist.' };
      }
      if (fileInfo.size && fileInfo.size < 100) {
        return { valid: false, reason: 'File is too small to be a valid SQLite database.' };
      }

      // Check SQLite 3 Header (Magic 16 bytes: "SQLite format 3\0")
      // Read first 64 bytes as base64
      const headerBase64 = await FileSystem.readAsStringAsync(fileUri, {
        encoding: FileSystem.EncodingType.Base64,
        length: 32,
        position: 0,
      });

      const decoded = atob(headerBase64);
      if (!decoded.startsWith('SQLite format 3')) {
        return {
          valid: false,
          reason: 'Invalid file format: File is not a valid SQLite 3 database.',
        };
      }

      return { valid: true };
    } catch (e: any) {
      return { valid: false, reason: `Verification error: ${e.message}` };
    }
  }

  /**
   * Safely restore a validated database backup
   */
  static async restoreBackup(fileUri: string): Promise<{ success: boolean; message: string }> {
    try {
      const validation = await this.validateBackupFile(fileUri);
      if (!validation.valid) {
        return { success: false, message: validation.reason || 'Invalid backup file.' };
      }

      // 1. Close active DB connection
      await closeDatabase();

      // 2. Overwrite active database file safely
      const targetDbPath = this.getDbFilePath();
      const targetDir = targetDbPath.substring(0, targetDbPath.lastIndexOf('/'));
      const dirInfo = await FileSystem.getInfoAsync(targetDir);
      if (!dirInfo.exists) {
        await FileSystem.makeDirectoryAsync(targetDir, { intermediates: true });
      }

      await FileSystem.copyAsync({
        from: fileUri,
        to: targetDbPath,
      });

      // 3. Re-open and verify database integrity & schema
      const restoredDb = await getDatabase();
      const integrity = await restoredDb.getFirstAsync<{ integrity_check: string }>('PRAGMA integrity_check;');
      if (integrity?.integrity_check !== 'ok') {
        throw new Error('Restored database failed SQLite integrity check.');
      }

      // Verify that accounts table exists
      const test = await restoredDb.getFirstAsync<{ count: number }>(
        "SELECT count(*) as count FROM sqlite_master WHERE type='table' AND name='accounts'"
      );
      if (!test || test.count === 0) {
        throw new Error('Restored database is missing essential finance tracker tables.');
      }

      return { success: true, message: 'Database restored successfully!' };
    } catch (err: any) {
      // Re-open DB in case of error
      await getDatabase().catch(() => {});
      return { success: false, message: `Restore failed: ${err.message}` };
    }
  }

  /**
   * List local backups stored in the app's backup directory
   */
  static async listLocalBackups(): Promise<{ name: string; uri: string; size: number; modificationTime: number }[]> {
    const { backupsDir } = await StorageService.ensureLocalDirectories();
    const files = await FileSystem.readDirectoryAsync(backupsDir);
    const backups: { name: string; uri: string; size: number; modificationTime: number }[] = [];

    for (const f of files) {
      if (f.endsWith('.db') || f.endsWith('.sqlite')) {
        const fullUri = `${backupsDir}${f}`;
        const info = await FileSystem.getInfoAsync(fullUri);
        if (info.exists) {
          backups.push({
            name: f,
            uri: fullUri,
            size: info.size || 0,
            modificationTime: info.modificationTime || Date.now(),
          });
        }
      }
    }

    return backups.sort((a, b) => b.modificationTime - a.modificationTime);
  }
}
