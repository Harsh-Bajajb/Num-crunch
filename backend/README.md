# NumCrunch API

Modular Express and TypeScript API for NumCrunch. It is designed for Vercel's Node.js runtime and Aiven PostgreSQL. The Android app remains local-first; credentials are checked against this API, while the device stores its session token encrypted with the Android Keystore.

## Modules

- `modules/auth`: registration, sign-in, token refresh, logout, and user profile.
- `modules/accounts`, `modules/categories`, `modules/transactions`: entity validation and PostgreSQL repository operations.
- `modules/sync`: authenticated incremental push/pull, revision checks, tombstones, and change cursors across finance modules.
- `modules/backup`: reserved for the scheduled server backup workflow, which is intentionally deferred.
- `db`: PostgreSQL pool and versioned SQL migrations.
- `middleware`: authentication and request policy.

## Local setup

1. `.env.example` is a names-only template. Copy it to `.env`, then put local development values and credentials in `.env`. The application loads `.env`; it never reads credentials from `.env.example`. Never commit `.env` or paste credentials into source files.
2. Use `PG_SSL_CA` or `PG_SSL_CA_FILE` for the Aiven CA certificate. The checked-in ignore rule excludes the local `aiven-ca.pem` file; production refuses to connect without a CA and verifies the server certificate.
3. Run `npm install`, then `npm run db:migrate` and `npm run dev`.
4. Set `NUMCRUNCH_DEBUG_API_BASE_URL` in the repository root `.env` to the API origin (no `/api/v1` suffix). If testing on a phone, use the computer's LAN IP, such as `http://192.168.1.10:3000`, not `localhost`.
5. For confirmation and password recovery, configure `RESEND_API_KEY`, `EMAIL_FROM`, and `PUBLIC_API_ORIGIN`. Verify the sender domain with Resend. Keep the API key out of source control and mobile build settings.
6. Apply migrations with `npm run db:migrate` before deploying. New accounts remain pending until the email link is confirmed; local-only use remains available.

The migration creates `users`, `auth_sessions`, and the user-scoped finance tables. Passwords are stored as bcrypt hashes. Access tokens expire in 15 minutes; refresh tokens are single-use, rotated, hashed in PostgreSQL, and expire after 30 days.

## Deploy to Vercel

Import this directory as the Vercel project root. Vercel detects `src/app.ts` as the Express application. Configure `DATABASE_URL`, `PG_SSL_CA`, `JWT_SECRET`, and optionally `CORS_ORIGINS` as Vercel environment variables. For email flows, also set `RESEND_API_KEY`, `EMAIL_FROM`, and `PUBLIC_API_ORIGIN` (`https://` origin). Apply SQL migrations from a trusted workstation before enabling sign-in. Keep database and email credentials out of the mobile app. After deployment, build the mobile release APK with `-PNUMCRUNCH_RELEASE_API_BASE_URL=https://YOUR-API-DOMAIN`.

## Current scope

Authentication and incremental finance sync are implemented. Registration and sign-in use shared PostgreSQL-backed request counters (migration 002), preserving the 12-attempt/15-minute policy across Vercel instances. Email confirmation and password recovery use Resend and one-time hashed tokens (migration 003); configure email environment variables and apply migrations before deploying. Server database backups are managed separately from mobile backups and remain deferred.
