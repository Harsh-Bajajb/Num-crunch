package com.numcrunch.tracker.platform

import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.content.ClipData
import android.content.Intent
import androidx.activity.compose.BackHandler
import androidx.core.content.FileProvider
import androidx.compose.runtime.Composable
import java.io.File
import java.io.FileOutputStream

@Composable
actual fun platformBackHandler(enabled: Boolean, onBack: () -> Unit) = BackHandler(enabled, onBack)

actual suspend fun backupFinanceDatabase(): String {
    val context = FinanceAndroidContext.value
    val source = context.getDatabasePath("finance_tracker.db")
    require(source.exists()) { "The local database is not available yet." }
    val directory = File(context.filesDir, "Backups").apply { mkdirs() }
    val target = File(directory, "NumCrunch_${System.currentTimeMillis()}.db")
    context.openOrCreateDatabase("finance_tracker.db", 0, null).use { db ->
        db.rawQuery("PRAGMA wal_checkpoint(FULL)", null).use { it.moveToFirst() }
    }
    source.copyTo(target, overwrite = true)
    return target.absolutePath
}

actual suspend fun listFinanceBackups(): List<String> =
    File(FinanceAndroidContext.value.filesDir, "Backups").listFiles()
        ?.filter { it.extension.equals("db", true) || it.extension.equals("sqlite", true) }
        ?.sortedByDescending { it.lastModified() }
        ?.map { it.absolutePath } ?: emptyList()

actual suspend fun restoreFinanceBackup(path: String) {
    val context = FinanceAndroidContext.value
    val source = File(path)
    require(source.exists() && source.length() > 100) { "Backup file is missing or invalid." }
    val header = ByteArray(16)
    source.inputStream().use {
        require(it.read(header) == 16 && String(header).startsWith("SQLite format 3")) {
            "Selected file is not a SQLite database."
        }
    }
    val target = context.getDatabasePath("finance_tracker.db")
    target.parentFile?.mkdirs()
    File(target.path + "-wal").delete()
    File(target.path + "-shm").delete()
    source.copyTo(target, overwrite = true)
}

actual suspend fun createFinancialPdf(title: String, lines: List<String>): String {
    val directory = File(FinanceAndroidContext.value.filesDir, "Reports").apply { mkdirs() }
    val file = File(directory, "NumCrunch_Report_${System.currentTimeMillis()}.pdf")
    val document = PdfDocument()
    val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textSize = 12f
        color = Color.DKGRAY
    }
    val titlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textSize = 18f
        color = Color.BLACK
        typeface = Typeface.DEFAULT_BOLD
    }
    var pageNumber = 1
    var page = document.startPage(PdfDocument.PageInfo.Builder(595, 842, pageNumber).create())
    var y = 56f
    page.canvas.drawText(title, 40f, y, titlePaint)
    y += 32f
    lines.forEach { line ->
        if (y > 800f) {
            document.finishPage(page)
            pageNumber++
            page = document.startPage(PdfDocument.PageInfo.Builder(595, 842, pageNumber).create())
            y = 48f
        }
        page.canvas.drawText(line.take(90), 40f, y, paint)
        y += 20f
    }
    document.finishPage(page)
    FileOutputStream(file).use { document.writeTo(it) }
    document.close()
    return file.absolutePath
}

actual suspend fun shareLocalFile(path: String, mimeType: String, title: String) {
    val context = FinanceAndroidContext.value
    val file = File(path)
    require(file.isFile) { "The file is no longer available." }
    val uri = FileProvider.getUriForFile(context, "${context.packageName}.files", file)
    val intent = Intent(Intent.ACTION_SEND).apply {
        type = mimeType
        putExtra(Intent.EXTRA_STREAM, uri)
        clipData = ClipData.newUri(context.contentResolver, file.name, uri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
    }
    context.startActivity(Intent.createChooser(intent, title).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
}
