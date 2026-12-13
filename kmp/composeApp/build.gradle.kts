plugins {
    alias(libs.plugins.androidApplication)
    alias(libs.plugins.composeMultiplatform)
    alias(libs.plugins.composeCompiler)
    alias(libs.plugins.kotlinMultiplatform)
    alias(libs.plugins.kotlinSerialization)
}

val configuredApiBase = providers.gradleProperty("NUMCRUNCH_API_BASE_URL").orNull
    ?: rootProject.file("../.env").takeIf { it.exists() }?.readLines()?.firstOrNull { it.startsWith("EXPO_PUBLIC_API_BASE_URL=") }?.substringAfter("=")?.trim()?.trim('"', '\'')
    ?: ""
val escapedApiBase = configuredApiBase.replace("\\", "\\\\").replace("\"", "\\\"")

kotlin {
    androidTarget()
    listOf(iosArm64(), iosSimulatorArm64(), iosX64()).forEach { iosTarget ->
        iosTarget.binaries.framework {
            baseName = "ComposeApp"
            isStatic = true
        }
    }

    sourceSets {
        androidMain.dependencies {
            implementation(libs.androidx.activity.compose)
            implementation(project(":parser-core"))
            implementation(libs.sqldelight.driver.android)
        }
        commonMain.dependencies {
            implementation(compose.runtime)
            implementation(compose.foundation)
            implementation(compose.material3)
            implementation(compose.ui)
            implementation(libs.sqldelight.runtime)
            implementation(libs.kotlinx.datetime)
            implementation(libs.kotlinx.serialization.json)
        }
        androidMain.dependencies {
            implementation(libs.sqldelight.driver.android)
        }
        iosMain.dependencies {
            implementation(libs.sqldelight.driver.native)
        }
    }
}

android {
    namespace = "com.numcrunch.tracker"
    compileSdk = 36
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_21
        targetCompatibility = JavaVersion.VERSION_21
    }

    defaultConfig {
        applicationId = "com.numcrunch.tracker.kmp"
        minSdk = 24
        targetSdk = 36
        versionCode = 10500
        versionName = "1.5.0"
        buildConfigField("String", "API_BASE_URL", "\"$escapedApiBase\"")
        manifestPlaceholders["usesCleartextTraffic"] = "false"
    }
    buildTypes {
        getByName("debug") {
            manifestPlaceholders["usesCleartextTraffic"] = configuredApiBase.startsWith("http://", ignoreCase = true).toString()
        }
    }
    buildFeatures { buildConfig = true }
}
