# NumCrunch

NumCrunch is an offline-first personal finance tracker built with Expo SDK 58, React Native, TypeScript, Expo Router, and SQLite. Financial data remains on the device unless and until cloud synchronization is enabled.

## Features

- Track income, expenses, and account-to-account transfers across cash, bank, savings, credit, and investment accounts.
- Store money as integer paise to avoid floating-point rounding errors.
- View account balances, net worth, monthly income and spending, recent activity, and a 14-day spending chart.
- Search and filter the transaction ledger by account, category, type, and date range.
- Classify expenses as personal, for others, or shared; shared expenses can record the number of people.
- Create custom income and expense categories.
- Review spending reports, savings rate, and category breakdowns; export reports as PDFs.
- Export and restore SQLite database backups, with integrity validation before restore.
- Protect the app with an optional four-digit PIN. The PIN is salted and hashed locally.
- Gate finance screens behind an email/password NumCrunch account. The API stores password hashes and user profiles in PostgreSQL; the app stores session tokens in the platform's secure credential store.

Transfers update both accounts atomically and are excluded from income and expense totals. Cloud authentication and incremental finance sync are implemented in the app and API; they require a deployed backend and database before use. Until that setup is completed, manual SQLite backups remain the way to move data between devices.

## Tech stack

- Expo SDK 58 / React Native 0.88 / React 19.3
- Expo Router with file-based routes in `src/app/`
- `expo-sqlite` with versioned migrations (current schema version: 6)
- TypeScript 6
- Express + TypeScript + PostgreSQL API in `backend/`

## Requirements

- Node.js 22.13 or newer (required by Expo SDK 58)
- npm (the repository includes `package-lock.json`)
- For native development builds: Android Studio/Android SDK or Xcode and macOS, as appropriate

## Install and run

```bash
npm install
npx expo start
```

Use the Expo CLI prompts to open the app on an available device or simulator. To start a platform-specific development session:

```bash
npm run android
npm run ios
npm run web
```

The project uses native modules including SQLite, so Expo Go may not include everything needed for all features. Create a development build for a complete native experience:

```bash
npx expo run:android
# On macOS:
npx expo run:ios
```

## Checks

```bash
npx expo lint
npx tsc --noEmit
node scripts/test-core.mjs
```

## Android builds with EAS

The EAS profiles are defined in `eas.json`. `preview` creates an installable APK, and `production` creates an Android App Bundle.

```bash
npx eas-cli build --profile preview --platform android
npx eas-cli build --profile production --platform android
```

To rename a downloaded APK using the repository helper on Windows:

```bash
npm run apk:rename
```

## V2 backend and sign-in

The app requires a NumCrunch account before opening finance screens. Login and registration use the API in `backend/`; user passwords are stored as bcrypt hashes, and rotating session tokens are stored by `expo-secure-store` on Android and iOS. A cached profile table is also kept in the local SQLite database. The first account signed into this install becomes linked to its existing local finance data; a different account is blocked on that install to prevent accidental cross-account exposure.

The API currently provides registration, sign-in, refresh, sign-out, profile, health endpoints, incremental finance sync, and PostgreSQL schema for the V2 data model. To use the login screen, first configure the local API and database by following [`backend/README.md`](backend/README.md), run the migration, and start the API. Set `EXPO_PUBLIC_API_BASE_URL` to the API origin; for a phone on the same Wi-Fi, use your computer's LAN IP and port 3000 instead of `localhost`. Then restart Expo and choose **Create account** to make the first login. Password recovery/email verification and scheduled backups are not active yet.

For API setup, see [`backend/README.md`](backend/README.md). Copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_BASE_URL` to the deployed API origin. Never put database credentials in Expo public variables; configure Aiven secrets only in the backend environment.

## Project structure

```text
src/
├── app/                  # Expo Router screens and modal routes
├── components/           # Reusable interface components
├── constants/            # Theme and default categories
├── database/             # SQLite setup, migrations, and repositories
├── hooks/                # React hooks
├── services/             # Backup, storage, and PDF export
├── types/                # Domain types
└── utils/                # Currency, dates, PIN, and expense split helpers
assets/Logos/             # App icon, splash art, and brand assets
scripts/                  # Verification and APK helper scripts
```

## Data and privacy

Transaction and account data is stored in a local SQLite database on the device. After you configure and deploy the API, you can sign in to sync it across your devices. Keep a manual backup before changing devices or reinstalling the app.

## Expo documentation

This project uses Expo SDK 58. Use the [SDK 58 documentation](https://docs.expo.dev/versions/v58.0.0/) when checking Expo package APIs and configuration.
