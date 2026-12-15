# NumCrunch

NumCrunch is an offline-first personal finance app. The current Android application is built with Kotlin Multiplatform and Compose; the Express API and PostgreSQL database provide sign-in and cross-device sync.

## Project layout

- `kmp/` — Kotlin Multiplatform app and Android APK build.
- `backend/` — Express API, PostgreSQL migrations, and deployment instructions.
- `kmp/parser-core/` — shared bank-message parser and its notices/licenses.
- `reference_ui/` — retained UI prototype and design reference.
- `legacy-expo/` — archived Expo implementation retained while KMP feature parity is completed.

## Run the Android app

Install Android Studio with Android SDK tools and JDK 21. For a local debug APK:

```powershell
cd kmp
./gradlew.bat :composeApp:assembleDebug
```

The APK is written to `kmp/composeApp/build/outputs/apk/debug/composeApp-debug.apk`. The local `.env` value `NUMCRUNCH_DEBUG_API_BASE_URL` is used by debug builds. For a phone on the same Wi-Fi, this can be the computer's LAN address, such as `http://192.168.1.10:3000`.

Release APKs require a public HTTPS API origin and never inherit the local `.env` URL:

```powershell
cd kmp
./gradlew.bat :composeApp:assembleRelease -PNUMCRUNCH_RELEASE_API_BASE_URL=https://YOUR-API-DOMAIN
```

See [`kmp/README.md`](kmp/README.md) for API URL configuration and APK output details.

## Run the API locally

Install the backend dependencies, configure `backend/.env` with the Aiven PostgreSQL settings, apply migrations, and run the server:

```powershell
cd backend
npm ci
npm run db:migrate
npm run dev
```

The API deployment and database requirements are in [`backend/README.md`](backend/README.md). Keep database credentials, certificates, and JWT secrets in backend environment variables; the mobile app only needs the public API origin.

## Current platform scope

Android is the active KMP application target. The iOS KMP implementation remains paused. The earlier Expo app is kept under `legacy-expo/` as a reference until the remaining KMP feature-parity work is complete.
