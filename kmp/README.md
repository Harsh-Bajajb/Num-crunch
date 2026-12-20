# NumCrunch Kotlin Multiplatform

This is the active Kotlin Multiplatform application. The previous Expo app and UI prototype are archived under `older_code/`; the Express/PostgreSQL service remains active in `backend/`.

## Android status

- Compose screens use the existing NumCrunch visual style and persist accounts, categories, transactions, reports, and local settings in SQLite.
- Email/password sign-in and token refresh use the existing `/api/v1/auth` API. Android keeps the session encrypted with the Android Keystore.
- Cross-device sync pushes local changes and pulls server changes. Settings shows pending changes and lets the user choose a local or cloud version when a record conflicts.
- The PIN uses four separate digit fields and is stored as a salted hash on the device.
- **Scan bank messages** requests Android SMS read permission, scans up to the 500 most recent inbox messages, and lists only messages parsed as supported INR income or expense transactions. Selecting a result opens an editable review form with suggested account/category, amount, merchant, date, and an optional comment. Saving a reviewed message prevents importing it again.
- SMS parser source is attributed and licensed in [`parser-core/NOTICE.md`](parser-core/NOTICE.md) and [`parser-core/LICENSE`](parser-core/LICENSE).

The SMS scan is on demand; it does not monitor incoming messages in the background. SMS access is limited to Android. The iOS target remains paused and its cloud/SMS platform implementations are not complete.

## Android API URLs

Debug APKs read `NUMCRUNCH_DEBUG_API_BASE_URL` from the repository root `.env` by default, so local development can use the computer's LAN address (for example `http://192.168.1.10:3000`). The phone must be on the same Wi-Fi and the backend must be running. The former `EXPO_PUBLIC_API_BASE_URL` key is also recognized for existing local `.env` files.

Release APKs do not read `.env`. Pass the deployed backend's public HTTPS origin explicitly; a release build fails if the URL is missing, HTTP, localhost, or a private/LAN address. After deploying `backend/` to Vercel, use its assigned domain:

```powershell
cd kmp
./gradlew.bat :composeApp:assembleRelease -PNUMCRUNCH_RELEASE_API_BASE_URL=https://YOUR-API-DOMAIN
```

The release APK is written to `composeApp/build/outputs/apk/release/composeApp-release.apk`. Keep database credentials and JWT secrets in Vercel environment variables; only the public API origin is compiled into the app.

## GitHub APK releases and updates

Pushing a version tag such as `v1.6.0` runs `.github/workflows/android-release.yml`, builds a signed APK, and attaches it to a GitHub Release. The app's Settings screen can check the latest public GitHub Release and open its APK download; Android asks the user to confirm installation.

To keep existing V1.5.0 installs update-compatible, GitHub Actions must use the same signing key as the V1.5.0 APK. This workspace's V1.5.0 APK is signed with the local Android debug keystore. Do not replace that key for this release or Android will reject the update. In GitHub repository Settings → Secrets and variables → Actions, add these secrets:

- `ANDROID_KEYSTORE_BASE64`: base64 encoding of `%USERPROFILE%\.android\debug.keystore`
- `ANDROID_KEYSTORE_PASSWORD`: `android`
- `ANDROID_KEY_ALIAS`: `androiddebugkey`
- `ANDROID_KEY_PASSWORD`: `android`

Add the repository variable `NUMCRUNCH_RELEASE_API_BASE_URL` with the public HTTPS backend origin, such as `https://num-crunch-ou43-amber.vercel.app` (no `/api/v1` suffix). The keystore must remain a GitHub Actions secret and must not be committed. After configuring these values and pushing the workflow, push tag `v1.6.0` to publish the release.

## Build Android debug APK

With a compatible JDK and Android SDK installed:

```powershell
./gradlew.bat :composeApp:assembleDebug
```

The APK is written to `composeApp/build/outputs/apk/debug/composeApp-debug.apk`. To override the local URL without editing `.env`, pass `-PNUMCRUNCH_DEBUG_API_BASE_URL=http://YOUR-LAN-IP:3000`.
