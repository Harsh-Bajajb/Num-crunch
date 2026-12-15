package com.numcrunch.tracker

import android.content.Context
import android.util.Base64
import android.graphics.Paint
import android.graphics.pdf.PdfDocument
import app.cash.sqldelight.driver.android.AndroidSqliteDriver
import app.cash.sqldelight.db.QueryResult
import app.cash.sqldelight.db.SqlDriver
import app.cash.sqldelight.db.AfterVersion
import app.cash.sqldelight.db.SqlSchema
import java.io.File
import java.io.FileOutputStream
import java.security.SecureRandom
import java.net.HttpURLConnection
import java.net.URL
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.PBEKeySpec
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

internal object FinanceAndroidContext { lateinit var value: Context }

actual fun createFinanceDriver(): SqlDriver = AndroidSqliteDriver(EmptyFinanceSchema, FinanceAndroidContext.value, "finance_tracker.db")

private const val cloudSessionKey="numcrunch.auth.session.v1"
private const val cloudKeyAlias="numcrunch.session.aes.v1"

actual suspend fun cloudRequest(path:String,method:String,body:String?,accessToken:String?):String = withContext(Dispatchers.IO) {
    val base=BuildConfig.API_BASE_URL.trimEnd('/')
    require(base.isNotBlank()) { "Cloud sign-in is not configured. Set NUMCRUNCH_DEBUG_API_BASE_URL in the root .env or provide a release API URL at build time." }
    val connection=(URL("$base/api/v1$path").openConnection() as HttpURLConnection).apply { requestMethod=method; connectTimeout=10_000; readTimeout=15_000; setRequestProperty("Accept","application/json"); if(body!=null) { doOutput=true;setRequestProperty("Content-Type","application/json") }; if(accessToken!=null) setRequestProperty("Authorization","Bearer $accessToken") }
    try {
        if(body!=null) connection.outputStream.bufferedWriter(Charsets.UTF_8).use { it.write(body) }
        val code=connection.responseCode
        if(code==204) return@withContext "{}"
        val text=(if(code in 200..299) connection.inputStream else connection.errorStream)?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }.orEmpty()
        if(code !in 200..299) { val message=runCatching { JSONObject(text).optString("message") }.getOrNull().orEmpty(); error(message.ifBlank { "Cloud request failed ($code)." }+" [$code]") }
        text
    } finally { connection.disconnect() }
}

actual fun readSecureCloudSession():String? = runCatching {
    val packed=FinanceAndroidContext.value.getSharedPreferences("numcrunch_secure",Context.MODE_PRIVATE).getString(cloudSessionKey,null) ?: return null
    val bytes=Base64.decode(packed,Base64.NO_WRAP); val iv=bytes.copyOfRange(0,12); val encrypted=bytes.copyOfRange(12,bytes.size)
    val cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.DECRYPT_MODE,sessionKey(),GCMParameterSpec(128,iv));String(cipher.doFinal(encrypted),Charsets.UTF_8)
}.getOrNull()

actual fun writeSecureCloudSession(value:String?) {
    val prefs=FinanceAndroidContext.value.getSharedPreferences("numcrunch_secure",Context.MODE_PRIVATE)
    if(value==null) { prefs.edit().remove(cloudSessionKey).apply(); return }
    val cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.ENCRYPT_MODE,sessionKey());val packed=cipher.iv+cipher.doFinal(value.toByteArray(Charsets.UTF_8))
    prefs.edit().putString(cloudSessionKey,Base64.encodeToString(packed,Base64.NO_WRAP)).apply()
}

private fun sessionKey():javax.crypto.SecretKey {
    val keyStore=java.security.KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
    (keyStore.getKey(cloudKeyAlias,null) as? javax.crypto.SecretKey)?.let { return it }
    val generator=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore")
    generator.init(KeyGenParameterSpec.Builder(cloudKeyAlias,KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setRandomizedEncryptionRequired(true).build())
    return generator.generateKey()
}

actual fun generateSecurePinSalt(): String = ByteArray(16).also { SecureRandom().nextBytes(it) }.joinToString("") { "%02x".format(it) }

actual fun securePinHash(pin: String, salt: String): String {
    val bytes=salt.chunked(2).map { it.toInt(16).toByte() }.toByteArray()
    val spec=PBEKeySpec(pin.toCharArray(),bytes,120_000,256)
    return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded.joinToString("") { "%02x".format(it) }
}

actual suspend fun backupFinanceDatabase(): String {
    val context=FinanceAndroidContext.value
    val source=context.getDatabasePath("finance_tracker.db")
    require(source.exists()) { "The local database is not available yet." }
    val directory=File(context.filesDir,"Backups").apply { mkdirs() }
    val target=File(directory,"NumCrunch_${System.currentTimeMillis()}.db")
    source.copyTo(target,overwrite=true)
    return target.absolutePath
}

actual suspend fun listFinanceBackups(): List<String> = File(FinanceAndroidContext.value.filesDir,"Backups").listFiles()
    ?.filter { it.extension.equals("db",true) || it.extension.equals("sqlite",true) }
    ?.sortedByDescending { it.lastModified() }?.map { it.absolutePath } ?: emptyList()

actual suspend fun restoreFinanceBackup(path: String) {
    val context=FinanceAndroidContext.value
    val source=File(path)
    require(source.exists() && source.length()>100) { "Backup file is missing or invalid." }
    val header=ByteArray(16); source.inputStream().use { require(it.read(header)==16 && String(header).startsWith("SQLite format 3")) { "Selected file is not a SQLite database." } }
    val target=context.getDatabasePath("finance_tracker.db")
    target.parentFile?.mkdirs(); File(target.path+"-wal").delete(); File(target.path+"-shm").delete()
    source.copyTo(target,overwrite=true)
}

actual suspend fun createFinancialPdf(title: String, lines: List<String>): String {
    val directory=File(FinanceAndroidContext.value.filesDir,"Reports").apply { mkdirs() }
    val file=File(directory,"NumCrunch_Report_${System.currentTimeMillis()}.pdf")
    val document=PdfDocument(); val paint=Paint(Paint.ANTI_ALIAS_FLAG).apply { textSize=12f; color=android.graphics.Color.DKGRAY }
    val titlePaint=Paint(Paint.ANTI_ALIAS_FLAG).apply { textSize=18f; color=android.graphics.Color.BLACK; typeface=android.graphics.Typeface.DEFAULT_BOLD }
    var pageNumber=1; var page=document.startPage(PdfDocument.PageInfo.Builder(595,842,pageNumber).create()); var y=56f
    page.canvas.drawText(title,40f,y,titlePaint); y+=32f
    lines.forEach { line ->
        if(y>800f) { document.finishPage(page); pageNumber++; page=document.startPage(PdfDocument.PageInfo.Builder(595,842,pageNumber).create()); y=48f }
        page.canvas.drawText(line.take(90),40f,y,paint); y+=20f
    }
    document.finishPage(page)
    FileOutputStream(file).use { document.writeTo(it) }; document.close()
    return file.absolutePath
}

private object EmptyFinanceSchema : SqlSchema<QueryResult.Value<Unit>> {
    override val version: Long = 8
    override fun create(driver: SqlDriver) = QueryResult.Unit
    override fun migrate(driver: SqlDriver, oldVersion: Long, newVersion: Long, vararg callbacks: AfterVersion) = QueryResult.Unit
}
