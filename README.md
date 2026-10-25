# NumCrunch

NumCrunch is an offline-first personal finance tracker built with Expo SDK 57, React Native, TypeScript, Expo Router, and SQLite. It is designed for mobile use and stores financial data on the device.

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

Transfers update both accounts atomically and are excluded from income and expense totals. The app does not use cloud sync; backups are the way to move data between devices.

## Tech stack

- Expo SDK 57 / React Native 0.86 / React 19
- Expo Router with file-based routes in `src/app/`
- `expo-sqlite` with versioned migrations (current schema version: 2)
- TypeScript 6

## Requirements

- Node.js 20 or newer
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

Transaction and account data is stored in a local SQLite database on the device. This app does not provide cloud synchronization. Keep a backup in a safe location before changing devices or reinstalling the app.

## Expo documentation

This project uses Expo SDK 57. Use the [SDK 57 documentation](https://docs.expo.dev/versions/v57.0.0/) when checking Expo package APIs and configuration.
