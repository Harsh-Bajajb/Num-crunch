# Repository guidance

The active mobile application is Kotlin Multiplatform in `kmp/`; Android is the current target. The iOS target remains paused. The former Expo application is archived in `older_code/legacy-expo/` and should only be changed when explicitly working on that archive.

## KMP app

- Put shared UI and application logic in `kmp/composeApp/src/commonMain/`.
- Put platform-specific APIs in the corresponding `androidMain/` or `iosMain/` source set. Do not add Android-only imports to `commonMain`.
- Build Android with `cd kmp; .\gradlew.bat :composeApp:assembleDebug` using JDK 21.
- Debug builds use `NUMCRUNCH_DEBUG_API_BASE_URL` from the root `.env` (the old `EXPO_PUBLIC_API_BASE_URL` key remains a compatibility fallback).
- Release builds must receive a public HTTPS origin with `-PNUMCRUNCH_RELEASE_API_BASE_URL=https://...`; they must not use a LAN or localhost address.

## Backend

- The Express API and database migrations are in `backend/`.
- Keep database URLs, PostgreSQL CA certificates, and JWT secrets in backend environment settings. Never put these in mobile build variables or commit local `.env` files.
- See `backend/README.md` for local development and Vercel deployment.

## Older code

- `older_code/legacy-expo/` preserves the former Expo app for reference only.
- `older_code/reference_ui/` contains a standalone UI prototype; it is not part of the Android build.
