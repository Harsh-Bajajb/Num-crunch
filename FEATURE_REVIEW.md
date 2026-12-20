# NumCrunch feature review

## Current checklist

1. [x] Backup and restore: Settings can create/share local backups, list and restore on-device backups with a safety backup and confirmation; Reports can export/share a PDF. Importing a backup received from another device is not supported yet.
2. [x] Reports: summary, category breakdown, and daily totals exclude soft-deleted transactions.
3. [x] Editing: transaction edits retain the stored note, transfer destination, and expense purpose/people count; account edits retain the existing color and database icon while updating the editable account fields.
4. [x] Authentication: local app access is available without cloud sign-in; cloud login is reached from Settings.
5. [x] Local-first: local records work without cloud, and cloud linking queues a local snapshot for sync.
6. [x] Currency: use Indian digit grouping and format negative rupee values correctly.
7. [x] Android polish: reviewed Android layout/navigation basics and release configuration; added edit/auth Back navigation, fixed stale edit state after cancel, enabled keyboard resize, added the launcher icon, and fixed dashboard summary value clipping. Latest build installed and checked on-device.
8. [ ] Backend account security: shared PostgreSQL rate limiting, email confirmation, and password recovery are implemented in code; configure Resend and apply migrations 002/003 before deployment.
9. [ ] Google sign-in (later): configure OAuth clients and signing fingerprints, verify ID tokens in the backend, and issue NumCrunch sessions.
10. [ ] App currency: add a Settings selector, default it from the device region, and convert transaction values using verified exchange rates while preserving the original amount and rate date.
11. [ ] Android releases: sign APKs securely, build and attach an APK to GitHub Releases on new version tags, and let the app check GitHub Releases for updates.
12. [ ] Category icons: category icons appeared changed during on-device verification of points 1 and 2; investigate and restore the intended icons.
13. [ ] Server database backups: choose and configure a PostgreSQL backup/retention and restore process separately from the mobile app.

Points 1, 2, and 7 have been checked on-device. Point 3 passed Android debug build verification. Points 4 and 5 are implemented in the KMP app; point 6 is implemented in the shared currency formatter. Point 8 is implemented in code but requires environment setup and migrations 002/003 before deployment. Server database backups remain a separate open item. The category icon issue remains open. Checkboxes track implementation status, while runtime and production verification are recorded separately in the conversation.
