@file:OptIn(kotlin.time.ExperimentalTime::class)

package com.numcrunch.tracker.sync

import com.numcrunch.tracker.data.FinanceStore
import com.numcrunch.tracker.platform.cloudRequest
import com.numcrunch.tracker.platform.readSecureCloudSession
import com.numcrunch.tracker.platform.writeSecureCloudSession
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

@Serializable
data class CloudUser(
    val id: String,
    val email: String,
    val displayName: String? = null,
    val createdAt: String,
)

@Serializable
data class CloudSession(
    val user: CloudUser,
    val accessToken: String,
    val refreshToken: String,
    val accessExpiresAt: Long,
)

sealed interface CloudAuthResult {
    data class SignedIn(val session: CloudSession) : CloudAuthResult
    data class EmailConfirmationRequired(val email: String) : CloudAuthResult
}

@Serializable
private data class AuthRequest(
    val email: String,
    val password: String,
    val displayName: String? = null,
)

@Serializable
private data class RefreshRequest(val refreshToken: String)

@Serializable
private data class EmailRequest(val email: String)

@Serializable
private data class EmailActionResponse(val message: String)

@Serializable
private data class RegistrationResponse(val verificationRequired: Boolean, val email: String)

private val cloudJson = Json { ignoreUnknownKeys = true }

object CloudAuth {
    suspend fun restore(store: FinanceStore): CloudSession? {
        val raw = readSecureCloudSession() ?: return null
        val current = runCatching { cloudJson.decodeFromString<CloudSession>(raw) }.getOrNull()
            ?: run {
                writeSecureCloudSession(null)
                return null
            }
        return try {
            ensureFresh(current, store)
        } catch (e: Exception) {
            if (e.message?.contains("401") == true) null else current
        }
    }

    suspend fun ensureFresh(session: CloudSession, store: FinanceStore): CloudSession {
        if (session.accessExpiresAt > kotlin.time.Clock.System.now().toEpochMilliseconds() + 30_000) return session
        return try {
            val refreshed = cloudJson.decodeFromString<CloudSession>(
                cloudRequest("/auth/refresh", "POST", cloudJson.encodeToString(RefreshRequest(session.refreshToken)), null)
            )
            accept(refreshed, store)
            refreshed
        } catch (e: Exception) {
            if (e.message?.contains("401") == true) writeSecureCloudSession(null)
            throw e
        }
    }

    suspend fun signIn(email: String, password: String, store: FinanceStore): CloudSession {
        val session = cloudJson.decodeFromString<CloudSession>(
            cloudRequest("/auth/login", "POST", cloudJson.encodeToString(AuthRequest(email.trim(), password)), null)
        )
        accept(session, store)
        return session
    }

    suspend fun register(name: String, email: String, password: String, store: FinanceStore): CloudAuthResult {
        val raw = cloudRequest("/auth/register", "POST", cloudJson.encodeToString(AuthRequest(email.trim(), password, name.trim())), null)
        val pending = runCatching { cloudJson.decodeFromString<RegistrationResponse>(raw) }.getOrNull()
        if (pending?.verificationRequired == true) {
            return CloudAuthResult.EmailConfirmationRequired(pending.email)
        }

        // Older deployments return a session immediately. Accept that response during
        // rollout so account creation remains usable until the new backend is deployed.
        val legacySession = runCatching { cloudJson.decodeFromString<CloudSession>(raw) }.getOrNull()
        if (legacySession != null) {
            accept(legacySession, store)
            return CloudAuthResult.SignedIn(legacySession)
        }
        error("The backend returned an unsupported account-creation response. Deploy the current API and apply its migrations.")
    }

    suspend fun requestPasswordReset(email: String): String = cloudJson.decodeFromString<EmailActionResponse>(
        cloudRequest("/auth/password-reset/request", "POST", cloudJson.encodeToString(EmailRequest(email.trim())), null)
    ).message

    suspend fun resendEmailVerification(email: String): String = cloudJson.decodeFromString<EmailActionResponse>(
        cloudRequest("/auth/email-verification/resend", "POST", cloudJson.encodeToString(EmailRequest(email.trim())), null)
    ).message

    suspend fun signOut(session: CloudSession?) {
        if (session != null) {
            runCatching {
                cloudRequest("/auth/logout", "POST", cloudJson.encodeToString(RefreshRequest(session.refreshToken)), session.accessToken)
            }
        }
        writeSecureCloudSession(null)
    }

    private suspend fun accept(session: CloudSession, store: FinanceStore) {
        try {
            store.claimCloudUser(session.user)
        } catch (e: Exception) {
            runCatching {
                cloudRequest("/auth/logout", "POST", cloudJson.encodeToString(RefreshRequest(session.refreshToken)), session.accessToken)
            }
            throw e
        }
        writeSecureCloudSession(cloudJson.encodeToString(session))
    }
}
