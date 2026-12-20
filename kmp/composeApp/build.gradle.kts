import java.net.URI

plugins {
    alias(libs.plugins.androidApplication)
    alias(libs.plugins.composeMultiplatform)
    alias(libs.plugins.composeCompiler)
    alias(libs.plugins.kotlinMultiplatform)
    alias(libs.plugins.kotlinSerialization)
}

fun envFileApiBase(): String {
    val lines = rootProject.file("../.env").takeIf { it.exists() }?.readLines().orEmpty()
    val configured = lines.firstOrNull { it.startsWith("NUMCRUNCH_DEBUG_API_BASE_URL=") }
        ?: lines.firstOrNull { it.startsWith("EXPO_PUBLIC_API_BASE_URL=") }
    return configured?.substringAfter("=")?.trim()?.trim('"', '\'').orEmpty()
}

fun escapedBuildConfig(value: String): String = value.replace("\\", "\\\\").replace("\"", "\\\"")

// Debug builds use the developer's LAN backend from .env. Release builds never
// inherit that value and require a public HTTPS API URL passed explicitly.
val debugApiBase = providers.gradleProperty("NUMCRUNCH_DEBUG_API_BASE_URL").orNull
    ?: providers.environmentVariable("NUMCRUNCH_DEBUG_API_BASE_URL").orNull
    ?: providers.gradleProperty("NUMCRUNCH_API_BASE_URL").orNull
    ?: providers.environmentVariable("NUMCRUNCH_API_BASE_URL").orNull
    ?: envFileApiBase()
val releaseApiBase = providers.gradleProperty("NUMCRUNCH_RELEASE_API_BASE_URL").orNull
    ?: providers.environmentVariable("NUMCRUNCH_RELEASE_API_BASE_URL").orNull
    ?: providers.gradleProperty("NUMCRUNCH_API_BASE_URL").orNull
    ?: providers.environmentVariable("NUMCRUNCH_API_BASE_URL").orNull
    ?: ""

fun validateReleaseApiBase(value: String) {
    val uri = runCatching { URI(value) }.getOrNull()
    val host = uri?.host?.lowercase()
    val octets = host?.split('.')?.mapNotNull { it.toIntOrNull() }
    val privateIpv4 = octets?.size == 4 && (
        octets[0] == 10 ||
            (octets[0] == 172 && octets[1] in 16..31) ||
            (octets[0] == 192 && octets[1] == 168) ||
            octets[0] == 127 ||
            (octets[0] == 169 && octets[1] == 254)
        )
    val localHost = host == "localhost" || host == "::1" || host == "0.0.0.0" || host?.endsWith(".local") == true
    if (uri?.scheme != "https" || host.isNullOrBlank() || privateIpv4 || localHost || host.startsWith("fe80:")) {
        throw GradleException(
            "Release APK requires a public HTTPS API URL. Set NUMCRUNCH_RELEASE_API_BASE_URL, " +
                "for example with -PNUMCRUNCH_RELEASE_API_BASE_URL=https://your-api.vercel.app",
        )
    }
}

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
            implementation("androidx.core:core:1.16.0")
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
        versionCode = 10600
        versionName = "1.6.0"
        manifestPlaceholders["usesCleartextTraffic"] = "false"
    }
    signingConfigs {
        create("release") {
            val keyStorePath = providers.environmentVariable("ANDROID_KEYSTORE_FILE").orNull
            val keyStorePassword = providers.environmentVariable("ANDROID_KEYSTORE_PASSWORD").orNull
            val keyAliasValue = providers.environmentVariable("ANDROID_KEY_ALIAS").orNull
            val keyPasswordValue = providers.environmentVariable("ANDROID_KEY_PASSWORD").orNull
            if (!keyStorePath.isNullOrBlank() && !keyStorePassword.isNullOrBlank() &&
                !keyAliasValue.isNullOrBlank() && !keyPasswordValue.isNullOrBlank()
            ) {
                storeFile = file(keyStorePath)
                storePassword = keyStorePassword
                keyAlias = keyAliasValue
                keyPassword = keyPasswordValue
            }
        }
    }
    buildTypes {
        getByName("debug") {
            buildConfigField("String", "API_BASE_URL", "\"${escapedBuildConfig(debugApiBase)}\"")
            manifestPlaceholders["usesCleartextTraffic"] = debugApiBase.startsWith("http://", ignoreCase = true).toString()
        }
        getByName("release") {
            buildConfigField("String", "API_BASE_URL", "\"${escapedBuildConfig(releaseApiBase)}\"")
            signingConfig = signingConfigs.getByName("release")
        }
    }
    buildFeatures { buildConfig = true }
}

tasks.configureEach {
    if (name in setOf("preReleaseBuild", "assembleRelease", "bundleRelease", "packageRelease")) {
        doFirst { validateReleaseApiBase(releaseApiBase) }
    }
}
