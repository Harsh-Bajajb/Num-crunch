# NumCrunch Kotlin Multiplatform migration

This is the parallel Kotlin Multiplatform application workspace. The Expo application remains available during the staged migration, and the existing Express/PostgreSQL API remains the backend.

The first KMP slice has shared Compose UI for Android and iOS and working overview, account-list, transaction-list, and add-transaction screens. The Android debug APK builds successfully. The iOS SwiftUI host and Xcode project are scaffolded, but need validation on macOS with Xcode.

This is not yet a feature-complete replacement. The new screens currently use in-memory sample data. Local SQLite persistence, account/category CRUD, reports, PIN lock, auth/session storage, incremental sync, backup/export, and migration of existing on-device Expo databases still need to be ported before the Expo app can be retired. SMS import was intentionally removed.

## Build

Open this directory in current Android Studio with the Kotlin Multiplatform plugin, or run `gradlew.bat :composeApp:assembleDebug` after installing a compatible JDK and Android SDK. iOS builds require macOS and Xcode.

The KMP toolchain setup and target layout follow the [official Kotlin Multiplatform quickstart](https://kotlinlang.org/docs/multiplatform/quickstart.html).
