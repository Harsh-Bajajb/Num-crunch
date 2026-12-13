# NumCrunch Kotlin Multiplatform

This folder contains the staged Kotlin Multiplatform port. The existing Expo app and Express/PostgreSQL service remain in the repository.

## Android status

- Compose screens use the existing NumCrunch visual style and persist accounts, categories, transactions, reports, and local settings in SQLite.
- Email/password sign-in and token refresh use the existing `/api/v1/auth` API. Android keeps the session encrypted with the Android Keystore.
- Cross-device sync pushes local changes and pulls server changes. Settings shows pending changes and lets the user choose a local or cloud version when a record conflicts.
- The PIN uses four separate digit fields and is stored as a salted hash on the device.
- **Scan bank messages** requests Android SMS read permission, scans up to the 500 most recent inbox messages, and lists only messages parsed as supported INR income or expense transactions. Selecting a result opens an editable review form with suggested account/category, amount, merchant, date, and an optional comment. Saving a reviewed message prevents importing it again.
- SMS parser source is attributed and licensed in [`parser-core/NOTICE.md`](parser-core/NOTICE.md) and [`parser-core/LICENSE`](parser-core/LICENSE).

The SMS scan is on demand; it does not monitor incoming messages in the background. SMS access is limited to Android. The iOS target remains paused and its cloud/SMS platform implementations are not complete.

## Build Android debug APK

With a compatible JDK and Android SDK installed:

```powershell
./gradlew.bat :composeApp:assembleDebug
```

The APK is written to `composeApp/build/outputs/apk/debug/composeApp-debug.apk`.
