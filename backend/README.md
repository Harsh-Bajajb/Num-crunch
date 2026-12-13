# NumCrunch API

Modular Express and TypeScript API for NumCrunch. It is designed for Vercel's Node.js runtime and Aiven PostgreSQL. The mobile app remains local-first; credentials are checked against this API, while the device stores only rotating session tokens in Expo SecureStore.

## Modules

- `modules/auth`: registration, sign-in, token refresh, logout, and user profile.
- `modules/accounts`, `modules/categories`, `modules/transactions`: entity validation and PostgreSQL repository operations.
- `modules/sync`: authenticated incremental push/pull, revision checks, tombstones, and change cursors across finance modules.
- `modules/backup`: reserved for the scheduled server backup workflow, which is intentionally deferred.
- `db`: PostgreSQL pool and versioned SQL migrations.
- `middleware`: authentication and request policy.

## Local setup

1. Copy `.env.example` to `.env` and fill in local development values. Never commit `.env` or paste credentials into source files.
2. Use `PG_SSL_CA` or `PG_SSL_CA_FILE` for the Aiven CA certificate. The checked-in ignore rule excludes the local `aiven-ca.pem` file; production refuses to connect without a CA and verifies the server certificate.
3. Run `npm install`, then `npm run db:migrate` and `npm run dev`.
4. Set `EXPO_PUBLIC_API_BASE_URL` in the mobile app's root `.env` to the API origin (no `/api/v1` suffix). If testing on a phone, use the computer's LAN IP, such as `http://192.168.1.10:3000`, not `localhost`.
5. Start Expo from the project root and select **Create account** on the sign-in screen; registration creates the first `users` row.

The migration creates `users`, `auth_sessions`, and the user-scoped finance tables. Passwords are stored as bcrypt hashes. Access tokens expire in 15 minutes; refresh tokens are single-use, rotated, hashed in PostgreSQL, and expire after 30 days.

## Deploy to Vercel

Import this directory as the Vercel project root. Vercel detects `src/app.ts` as the Express application. Configure `DATABASE_URL`, `PG_SSL_CA`, `JWT_SECRET`, and optionally `CORS_ORIGINS` as Vercel environment variables; apply SQL migrations from a trusted workstation before enabling sign-in. Do not expose database credentials through `EXPO_PUBLIC_*` variables.

## Current scope

Authentication and incremental finance sync are implemented. Email verification, password reset email delivery, database-backed distributed rate limiting, and scheduled backups need their follow-on modules and service configuration; the API does not claim those features are live yet.
