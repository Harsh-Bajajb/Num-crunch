package com.numcrunch.tracker.platform

import com.numcrunch.tracker.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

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
