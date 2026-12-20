package com.numcrunch.tracker.platform

import com.numcrunch.tracker.BuildConfig
import android.content.Intent
import android.net.Uri
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

actual suspend fun checkForAppUpdate(): AppUpdate? = withContext(Dispatchers.IO) {
    val connection = (URL("https://api.github.com/repos/Harsh-Bajajb/Num-crunch/releases/latest").openConnection() as HttpURLConnection).apply {
        requestMethod = "GET"
        connectTimeout = 10_000
        readTimeout = 15_000
        setRequestProperty("Accept", "application/vnd.github+json")
        setRequestProperty("User-Agent", "NumCrunch-Android")
        setRequestProperty("X-GitHub-Api-Version", "2022-11-28")
    }
    try {
        val code = connection.responseCode
        if (code == 404) return@withContext null
        check(code in 200..299) { "Could not check GitHub Releases ($code)." }
        val release = JSONObject(connection.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() })
        val version = release.optString("tag_name").removePrefix("v").substringBefore('-')
        if (version.isBlank() || compareVersions(version, BuildConfig.VERSION_NAME) <= 0) return@withContext null
        val assets = release.optJSONArray("assets") ?: return@withContext null
        val apkUrl = (0 until assets.length()).asSequence()
            .mapNotNull { assets.optJSONObject(it) }
            .firstOrNull { it.optString("name").endsWith(".apk", ignoreCase = true) }
            ?.optString("browser_download_url")
            ?.takeIf { it.startsWith("https://github.com/", ignoreCase = true) }
            ?: return@withContext null
        AppUpdate(version, apkUrl)
    } finally {
        connection.disconnect()
    }
}

private fun compareVersions(left: String, right: String): Int {
    val a = left.split('.').map { it.toIntOrNull() ?: 0 }
    val b = right.split('.').map { it.toIntOrNull() ?: 0 }
    for (index in 0 until maxOf(a.size, b.size)) {
        val comparison = (a.getOrElse(index) { 0 }).compareTo(b.getOrElse(index) { 0 })
        if (comparison != 0) return comparison
    }
    return 0
}

actual fun openExternalUrl(url: String) {
    require(url.startsWith("https://github.com/", ignoreCase = true)) { "Only GitHub release downloads can be opened here." }
    val context = FinanceAndroidContext.value
    context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
}

actual suspend fun cloudRequest(
    path: String,
    method: String,
    body: String?,
    accessToken: String?,
): String = withContext(Dispatchers.IO) {
    val base = BuildConfig.API_BASE_URL.trimEnd('/')
    require(base.isNotBlank()) {
        "Cloud sign-in is not configured. Set NUMCRUNCH_DEBUG_API_BASE_URL in the root .env or provide a release API URL at build time."
    }
    val connection = (URL("$base/api/v1$path").openConnection() as HttpURLConnection).apply {
        requestMethod = method
        connectTimeout = 10_000
        readTimeout = 15_000
        setRequestProperty("Accept", "application/json")
        if (body != null) {
            doOutput = true
            setRequestProperty("Content-Type", "application/json")
        }
        if (accessToken != null) {
            setRequestProperty("Authorization", "Bearer $accessToken")
        }
    }
    try {
        if (body != null) {
            connection.outputStream.bufferedWriter(Charsets.UTF_8).use { it.write(body) }
        }
        val code = connection.responseCode
        if (code == 204) return@withContext "{}"
        val text = (if (code in 200..299) connection.inputStream else connection.errorStream)
            ?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }.orEmpty()
        if (code !in 200..299) {
            val message = runCatching { JSONObject(text).optString("message") }.getOrNull().orEmpty()
            error(message.ifBlank { "Cloud request failed ($code)." } + " [$code]")
        }
        text
    } finally {
        connection.disconnect()
    }
}
