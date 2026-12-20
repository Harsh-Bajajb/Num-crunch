package com.numcrunch.tracker.platform

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.PBEKeySpec

private const val cloudSessionKey = "numcrunch.auth.session.v1"
private const val cloudKeyAlias = "numcrunch.session.aes.v1"

actual fun readSecureCloudSession(): String? = runCatching {
    val packed = FinanceAndroidContext.value
        .getSharedPreferences("numcrunch_secure", Context.MODE_PRIVATE)
        .getString(cloudSessionKey, null) ?: return null
    val bytes = Base64.decode(packed, Base64.NO_WRAP)
    val iv = bytes.copyOfRange(0, 12)
    val encrypted = bytes.copyOfRange(12, bytes.size)
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.DECRYPT_MODE, sessionKey(), GCMParameterSpec(128, iv))
    String(cipher.doFinal(encrypted), Charsets.UTF_8)
}.getOrNull()

actual fun writeSecureCloudSession(value: String?) {
    val prefs = FinanceAndroidContext.value.getSharedPreferences("numcrunch_secure", Context.MODE_PRIVATE)
    if (value == null) {
        prefs.edit().remove(cloudSessionKey).apply()
        return
    }
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.ENCRYPT_MODE, sessionKey())
    val packed = cipher.iv + cipher.doFinal(value.toByteArray(Charsets.UTF_8))
    prefs.edit().putString(cloudSessionKey, Base64.encodeToString(packed, Base64.NO_WRAP)).apply()
}

private fun sessionKey(): SecretKey {
    val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
    (keyStore.getKey(cloudKeyAlias, null) as? SecretKey)?.let { return it }
    val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
    generator.init(
        KeyGenParameterSpec.Builder(cloudKeyAlias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setRandomizedEncryptionRequired(true)
            .build()
    )
    return generator.generateKey()
}

actual fun generateSecurePinSalt(): String =
    ByteArray(16).also { SecureRandom().nextBytes(it) }.joinToString("") { "%02x".format(it) }

actual fun securePinHash(pin: String, salt: String): String {
    val bytes = salt.chunked(2).map { it.toInt(16).toByte() }.toByteArray()
    val spec = PBEKeySpec(pin.toCharArray(), bytes, 120_000, 256)
    return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
        .generateSecret(spec)
        .encoded
        .joinToString("") { "%02x".format(it) }
}
