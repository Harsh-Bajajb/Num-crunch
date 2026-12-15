import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { SettingsRepository } from '../database/repositories/settingsRepository';

const SAF_KEY = 'saf_root_directory_uri';

export class StorageService {
  /**
   * Ensure local app document subdirectories exist
   */
  static async ensureLocalDirectories(): Promise<{ reportsDir: string; backupsDir: string }> {
    const base = FileSystem.documentDirectory || '';
    const reportsDir = `${base}PersonalFinanceTracker/Reports/`;
    const backupsDir = `${base}PersonalFinanceTracker/Backups/`;

    const repInfo = await FileSystem.getInfoAsync(reportsDir);
    if (!repInfo.exists) {
      await FileSystem.makeDirectoryAsync(reportsDir, { intermediates: true });
    }

    const backInfo = await FileSystem.getInfoAsync(backupsDir);
    if (!backInfo.exists) {
      await FileSystem.makeDirectoryAsync(backupsDir, { intermediates: true });
    }

    return { reportsDir, backupsDir };
  }

  /**
   * Get saved SAF root directory URI on Android
   */
  static async getSavedSafDirectory(): Promise<string | null> {
    if (Platform.OS !== 'android' || !FileSystem.StorageAccessFramework) {
      return null;
    }
    return await SettingsRepository.get(SAF_KEY);
  }

  /**
   * Request user to pick a directory via Android Storage Access Framework
   */
  static async requestSafPermission(): Promise<string | null> {
    if (Platform.OS !== 'android' || !FileSystem.StorageAccessFramework) {
      return null;
    }
    try {
      const permissions = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
      if (permissions.granted) {
        await SettingsRepository.set(SAF_KEY, permissions.directoryUri);
        return permissions.directoryUri;
      }
      return null;
    } catch {
      return null;
    }
  }

  /**
   * Save a file to Android SAF folder or fallback to local documents
   */
  static async exportFile(params: {
    filename: string;
    mimeType: string;
    subfolder: 'Reports' | 'Backups';
    base64Data?: string;
    sourceFileUri?: string;
  }): Promise<{ success: boolean; filePath: string; localTargetUri: string; safSaved: boolean; message: string }> {
    const { filename, mimeType, subfolder, base64Data, sourceFileUri } = params;
    const { reportsDir, backupsDir } = await this.ensureLocalDirectories();
    const localDir = subfolder === 'Reports' ? reportsDir : backupsDir;
    const localTargetUri = `${localDir}${filename}`;

    // 1. Save local copy first for absolute reliability
    try {
      if (base64Data) {
        // Direct in-memory base64 write - completely avoids cache/Print unreadable sandbox permission errors
        await FileSystem.writeAsStringAsync(localTargetUri, base64Data, {
          encoding: FileSystem.EncodingType.Base64,
        });
      } else if (sourceFileUri) {
        await FileSystem.copyAsync({ from: sourceFileUri, to: localTargetUri });
      }
    } catch (e: any) {
      return {
        success: false,
        filePath: '',
        localTargetUri: '',
        safSaved: false,
        message: `Failed to save file locally: ${e.message}`,
      };
    }

    // 2. Try Android Storage Access Framework
    let safSaved = false;
    let finalPath = localTargetUri;

    if (Platform.OS === 'android' && FileSystem.StorageAccessFramework) {
      try {
        let rootUri = await this.getSavedSafDirectory();
        if (!rootUri) {
          rootUri = await this.requestSafPermission();
        }

        if (rootUri) {
          // Read content to write to SAF
          const content = base64Data || (await FileSystem.readAsStringAsync(localTargetUri, {
            encoding: FileSystem.EncodingType.Base64,
          }));

          // Create file in user's selected SAF location
          const safFileUri = await FileSystem.StorageAccessFramework.createFileAsync(
            rootUri,
            filename,
            mimeType
          );

          await FileSystem.StorageAccessFramework.writeAsStringAsync(safFileUri, content, {
            encoding: FileSystem.EncodingType.Base64,
          });

          safSaved = true;
          finalPath = `Documents/PersonalFinanceTracker/${subfolder}/${filename}`;
        }
      } catch (err: any) {
        console.warn('SAF write attempt warning:', err);
      }
    }

    return {
      success: true,
      filePath: finalPath,
      localTargetUri,
      safSaved,
      message: safSaved
        ? `Saved to Documents/PersonalFinanceTracker/${subfolder}/${filename}`
        : `Saved locally to app storage (${filename})`,
    };
  }

  /**
   * Share file if user wants to open/send it
   */
  static async shareFile(fileUri: string, mimeType?: string): Promise<boolean> {
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(fileUri, { mimeType });
      return true;
    }
    return false;
  }
}
