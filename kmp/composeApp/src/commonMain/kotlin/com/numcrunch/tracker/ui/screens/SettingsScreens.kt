package com.numcrunch.tracker.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.numcrunch.tracker.data.FinanceStore
import com.numcrunch.tracker.model.SyncConflictRecord
import com.numcrunch.tracker.platform.generateSecurePinSalt
import com.numcrunch.tracker.platform.securePinHash
import com.numcrunch.tracker.sync.CloudSession
import com.numcrunch.tracker.sync.CloudAuthResult
import com.numcrunch.tracker.platform.AppUpdate
import com.numcrunch.tracker.ui.components.FormAction
import com.numcrunch.tracker.ui.theme.Ui
import kotlinx.coroutines.launch

@Composable
fun SettingsScreen(
    store: FinanceStore,
    session: CloudSession?,
    syncMessage: String,
    accountCount: Int,
    categoryCount: Int,
    transactionCount: Int,
    onOpenCloudSignIn: () -> Unit,
    onBackup: suspend () -> String,
    onListBackups: suspend () -> List<String>,
    onRestoreBackup: suspend (String) -> Unit,
    onShareBackup: suspend (String) -> Unit,
    onSync: () -> Unit,
    onResolve: (SyncConflictRecord, Boolean) -> Unit,
    onSignOut: () -> Unit,
    onLock: () -> Unit,
    onCheckForUpdates: suspend () -> AppUpdate?,
    onOpenUpdate: (String) -> Unit,
) {
    var pin by remember { mutableStateOf("") }
    var confirm by remember { mutableStateOf("") }
    var current by remember { mutableStateOf("") }
    var hasPin by remember { mutableStateOf(false) }
    var status by remember { mutableStateOf("") }
    var pending by remember { mutableStateOf(0L) }
    var conflicts by remember { mutableStateOf(emptyList<SyncConflictRecord>()) }
    var backupStatus by remember { mutableStateOf("") }
    var backups by remember { mutableStateOf(emptyList<String>()) }
    var restoreCandidate by remember { mutableStateOf<String?>(null) }
    var updateStatus by remember { mutableStateOf("") }
    var availableUpdate by remember { mutableStateOf<AppUpdate?>(null) }
    val scope = rememberCoroutineScope()

    LaunchedEffect(Unit) {
        hasPin = store.setting("pin_hash") != null
        backups = runCatching { onListBackups() }.getOrDefault(emptyList())
    }
    LaunchedEffect(syncMessage) {
        pending = store.pendingCount()
        conflicts = store.syncConflicts()
    }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Column(Modifier.fillMaxWidth().background(Ui.surface).padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("LOCAL STORAGE", fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.sp, color = Ui.muted)
            Text("Your finance data is stored on this device.", fontSize = 12.sp, color = Ui.secondary)
            Text("$accountCount accounts · $categoryCount categories · $transactionCount transactions", fontSize = 11.sp, color = Ui.muted)
            if (backupStatus.isNotBlank()) {
                Text(backupStatus, fontSize = 11.sp, color = if (backupStatus.startsWith("Backup failed")) Ui.expense else Ui.income)
            }
            FormAction("CREATE LOCAL BACKUP") {
                scope.launch {
                    backupStatus = "Creating backup…"
                    backupStatus = runCatching {
                        val path = onBackup()
                        backups = onListBackups()
                        onShareBackup(path)
                        "Local backup saved in app storage."
                    }.getOrElse { "Backup failed: ${it.message ?: "unknown error"}" }
                }
            }
            if (backups.isNotEmpty()) {
                Text("AVAILABLE BACKUPS", fontSize = 9.sp, fontWeight = FontWeight.Bold, color = Ui.muted)
                backups.forEach { path ->
                    Row(Modifier.fillMaxWidth().background(Ui.background).padding(horizontal = 10.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text(path.substringAfterLast('/').substringAfterLast('\\'), Modifier.weight(1f), fontSize = 11.sp, color = Ui.primary, maxLines = 1)
                        TextButton(onClick = { scope.launch { runCatching { onShareBackup(path) }.onFailure { backupStatus = "Share failed: ${it.message}" } } }) { Text("SHARE", color = Ui.accent) }
                        TextButton(onClick = { restoreCandidate = path }) { Text("RESTORE", color = Ui.expense) }
                    }
                }
            } else {
                Text("No local backups found yet.", fontSize = 11.sp, color = Ui.muted)
            }
        }
        Column(Modifier.fillMaxWidth().background(Ui.surface).padding(16.dp)) {
            Text("PIN LOCK", fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.sp, color = Ui.muted)
            Spacer(Modifier.height(6.dp))
            Text(
                if (hasPin) "A security PIN protects the app when it opens." else "Set a 4-digit PIN to protect the app on this device.",
                fontSize = 12.sp,
                color = Ui.secondary,
            )
            if (hasPin) {
                Text("CURRENT PIN", fontSize = 9.sp, fontWeight = FontWeight.Bold, color = Ui.muted)
                PinCodeInput(current) { current = it }
            }
            Text(if (hasPin) "NEW PIN" else "4-DIGIT PIN", fontSize = 9.sp, fontWeight = FontWeight.Bold, color = Ui.muted)
            PinCodeInput(pin) { pin = it }
            Text("CONFIRM PIN", fontSize = 9.sp, fontWeight = FontWeight.Bold, color = Ui.muted)
            PinCodeInput(confirm) { confirm = it }
            if (status.isNotBlank()) Text(status, fontSize = 11.sp, color = Ui.income)
            FormAction(if (hasPin) "UPDATE PIN" else "SET PIN") {
                scope.launch {
                    try {
                        if (hasPin && !checkStoredPin(store, current)) error("Current PIN is incorrect.")
                        if (pin.length != 4 || pin != confirm) error("Enter matching 4-digit PINs.")
                        val salt = generateSecurePinSalt()
                        store.setSetting("pin_salt", salt)
                        store.setSetting("pin_hash", securePinHash(pin, salt))
                        hasPin = true
                        pin = ""
                        confirm = ""
                        current = ""
                        status = "PIN saved on this device."
                    } catch (e: Exception) {
                        status = e.message ?: "Could not save PIN."
                    }
                }
            }
        }
        if (hasPin) {
            FormAction("LOCK NOW") { onLock() }
            TextButton(onClick = {
                scope.launch {
                    try {
                        if (checkStoredPin(store, current)) {
                            store.setSetting("pin_hash", null)
                            store.setSetting("pin_salt", null)
                            hasPin = false
                            status = "PIN removed."
                        } else {
                            status = "Current PIN is incorrect."
                        }
                    } catch (e: Exception) {
                        status = e.message ?: "Could not remove PIN."
                    }
                }
            }) { Text("Remove PIN", color = Ui.expense) }
        }
        Column(Modifier.fillMaxWidth().background(Ui.surface).padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("CLOUD SYNC", fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.sp, color = Ui.muted)
            if (session == null) {
                Text("Offline local-only mode", fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = Ui.primary)
                Text(
                    "Your accounts and transactions are saved on this device. Sign in or create an account anytime to back up and sync across devices.",
                    fontSize = 12.sp,
                    color = Ui.secondary,
                )
                if (pending > 0) {
                    Text("$pending local changes ready to sync once connected.", fontSize = 11.sp, color = Ui.muted)
                }
                FormAction("SIGN IN OR CREATE ACCOUNT") { onOpenCloudSignIn() }
            } else {
                Text(session.user.displayName ?: session.user.email, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = Ui.primary)
                if (session.user.displayName != null) Text(session.user.email, fontSize = 12.sp, color = Ui.secondary)
                Text(
                    syncMessage.ifBlank { "Data is saved on this device until sync runs." },
                    fontSize = 12.sp,
                    color = if (syncMessage.contains("fail", true)) Ui.expense else Ui.secondary,
                )
                Text("$pending changes waiting · ${conflicts.size} conflicts", fontSize = 11.sp, color = Ui.muted)
                FormAction("SYNC NOW") { onSync() }
                conflicts.forEach { conflict ->
                    Column(Modifier.fillMaxWidth().background(Ui.background).padding(10.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text("${conflict.entity.uppercase()} conflict", fontWeight = FontWeight.Bold, fontSize = 12.sp, color = Ui.primary)
                        Text("This record changed on another device. Choose which version to keep.", fontSize = 11.sp, color = Ui.secondary)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Box(Modifier.weight(1f).background(Ui.surface).clickable { onResolve(conflict, false) }.padding(10.dp), contentAlignment = Alignment.Center) {
                                Text("KEEP THIS DEVICE", fontSize = 9.sp, fontWeight = FontWeight.Bold, color = Ui.primary)
                            }
                            Box(Modifier.weight(1f).background(Ui.charcoal).clickable { onResolve(conflict, true) }.padding(10.dp), contentAlignment = Alignment.Center) {
                                Text("USE CLOUD", fontSize = 9.sp, fontWeight = FontWeight.Bold, color = Ui.surface)
                            }
                        }
                    }
                }
                TextButton(onClick = onSignOut) { Text("SIGN OUT", color = Ui.expense) }
            }
        }
        Column(Modifier.fillMaxWidth().background(Ui.surface).padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("APP UPDATES", fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.sp, color = Ui.muted)
            Text("Check GitHub Releases for a newer NumCrunch version.", fontSize = 12.sp, color = Ui.secondary)
            if (updateStatus.isNotBlank()) Text(updateStatus, fontSize = 11.sp, color = Ui.secondary)
            FormAction("CHECK FOR UPDATES") {
                scope.launch {
                    updateStatus = "Checking GitHub Releases…"
                    availableUpdate = null
                    try {
                        availableUpdate = onCheckForUpdates()
                        updateStatus = if (availableUpdate != null) "Version ${availableUpdate!!.versionName} is available."
                        else "You’re using the latest version."
                    } catch (e: Exception) {
                        updateStatus = e.message ?: "Could not check for updates. Try again later."
                    }
                }
            }
            availableUpdate?.let { update ->
                FormAction("DOWNLOAD VERSION ${update.versionName}") { onOpenUpdate(update.apkUrl) }
                Text("Android will ask you to confirm the APK installation.", fontSize = 11.sp, color = Ui.muted)
            }
        }
    }
    restoreCandidate?.let { path ->
        AlertDialog(
            onDismissRequest = { restoreCandidate = null },
            title = { Text("Restore this backup?") },
            text = { Text("This replaces the finance data currently on this device. A safety backup will be created first.") },
            confirmButton = {
                TextButton(onClick = {
                    restoreCandidate = null
                    scope.launch {
                        backupStatus = "Restoring backup…"
                        backupStatus = runCatching {
                            onRestoreBackup(path)
                            backups = onListBackups()
                            "Backup restored. Current device data was replaced."
                        }.getOrElse { "Restore failed: ${it.message ?: "unknown error"}" }
                    }
                }) { Text("RESTORE", color = Ui.expense) }
            },
            dismissButton = { TextButton(onClick = { restoreCandidate = null }) { Text("CANCEL") } },
        )
    }
}

@Composable
fun CloudSignInScreen(
    localTransactionCount: Int = 0,
    onCancel: (() -> Unit)? = null,
    onAuthenticate: suspend (Boolean, String, String, String) -> CloudAuthResult,
    onRequestPasswordReset: suspend (String) -> String,
    onResendEmailVerification: suspend (String) -> String,
) {
    var register by remember { mutableStateOf(false) }
    var name by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    var forgotPassword by remember { mutableStateOf(false) }
    var confirmationEmail by remember { mutableStateOf<String?>(null) }
    var actionMessage by remember { mutableStateOf("") }
    var actionBusy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    confirmationEmail?.let { pendingEmail ->
        Column(
            Modifier.fillMaxSize().background(Ui.background).statusBarsPadding().navigationBarsPadding().imePadding().verticalScroll(rememberScrollState()).padding(22.dp),
            verticalArrangement = Arrangement.Center,
        ) {
            Text("NUM CRUNCH", fontSize = 12.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.6.sp, color = Ui.muted)
            Spacer(Modifier.height(12.dp))
            Text("Confirm your email", fontSize = 24.sp, fontWeight = FontWeight.Bold, color = Ui.primary)
            Spacer(Modifier.height(8.dp))
            Text("We sent a confirmation link to $pendingEmail. Open it, confirm your address, then return here and sign in. Your finance records remain on this device until then.", fontSize = 13.sp, color = Ui.secondary)
            if (actionMessage.isNotBlank()) Text(actionMessage, fontSize = 12.sp, color = Ui.income)
            Spacer(Modifier.height(12.dp))
            FormAction(if (actionBusy) "SENDING…" else "RESEND CONFIRMATION EMAIL") {
                if (!actionBusy) scope.launch {
                    actionBusy = true
                    actionMessage = runCatching { onResendEmailVerification(pendingEmail) }
                        .getOrElse { it.message ?: "Could not send confirmation email." }
                    actionBusy = false
                }
            }
            TextButton(onClick = { confirmationEmail = null; register = false; error = ""; actionMessage = "" }) {
                Text("Back to sign in", color = Ui.accent)
            }
            if (onCancel != null) TextButton(onClick = onCancel) { Text("Continue offline", color = Ui.secondary) }
        }
        return
    }

    if (forgotPassword) {
        Column(
            Modifier.fillMaxSize().background(Ui.background).statusBarsPadding().navigationBarsPadding().imePadding().verticalScroll(rememberScrollState()).padding(22.dp),
            verticalArrangement = Arrangement.Center,
        ) {
            Text("NUM CRUNCH", fontSize = 12.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.6.sp, color = Ui.muted)
            Spacer(Modifier.height(12.dp))
            Text("Reset your password", fontSize = 24.sp, fontWeight = FontWeight.Bold, color = Ui.primary)
            Spacer(Modifier.height(8.dp))
            Text("Enter your account email. If it is registered, we’ll send a reset link.", fontSize = 13.sp, color = Ui.secondary)
            Spacer(Modifier.height(16.dp))
            Column(Modifier.fillMaxWidth().background(Ui.surface).padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(email, { email = it; actionMessage = "" }, Modifier.fillMaxWidth(), label = { Text("Email") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email))
                if (actionMessage.isNotBlank()) Text(actionMessage, fontSize = 12.sp, color = if (actionMessage.contains("could not", true)) Ui.expense else Ui.income)
                FormAction(if (actionBusy) "PLEASE WAIT…" else "SEND RESET LINK") {
                    if (!actionBusy) scope.launch {
                        actionBusy = true
                        actionMessage = runCatching { onRequestPasswordReset(email) }
                            .getOrElse { it.message ?: "Could not request a password reset." }
                        actionBusy = false
                    }
                }
                TextButton(onClick = { forgotPassword = false; actionMessage = "" }) { Text("Back to sign in", color = Ui.accent) }
            }
        }
        return
    }

    Column(
        Modifier.fillMaxSize().background(Ui.background).statusBarsPadding().navigationBarsPadding().imePadding().verticalScroll(rememberScrollState()).padding(22.dp),
        verticalArrangement = Arrangement.Center,
    ) {
        Text("NUM CRUNCH", fontSize = 12.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.6.sp, color = Ui.muted)
        Spacer(Modifier.height(12.dp))
        Text(if (register) "Create your account" else "Sign in to sync", fontSize = 24.sp, fontWeight = FontWeight.Bold, color = Ui.primary)
        Spacer(Modifier.height(6.dp))
        Text(
            if (localTransactionCount > 0) {
                "Your $localTransactionCount local ${if (localTransactionCount == 1) "transaction" else "transactions"} will be preserved and synced safely once connected."
            } else {
                "Your finance data stays on this device and syncs securely across your devices."
            },
            fontSize = 13.sp,
            color = Ui.secondary,
        )
        Spacer(Modifier.height(20.dp))
        Column(Modifier.fillMaxWidth().background(Ui.surface).padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            if (register) OutlinedTextField(name, { name = it }, Modifier.fillMaxWidth(), label = { Text("Name") }, singleLine = true)
            OutlinedTextField(email, { email = it }, Modifier.fillMaxWidth(), label = { Text("Email") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email))
            OutlinedTextField(
                password,
                { password = it },
                Modifier.fillMaxWidth(),
                label = { Text("Password") },
                singleLine = true,
                visualTransformation = PasswordVisualTransformation(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
            )
            if (error.isNotBlank()) Text(error, fontSize = 12.sp, color = Ui.expense)
            FormAction(if (busy) "PLEASE WAIT…" else if (register) "CREATE ACCOUNT" else "SIGN IN") {
                if (!busy) {
                    scope.launch {
                        busy = true
                        error = ""
                        try {
                            when (val result = onAuthenticate(register, name, email, password)) {
                                is CloudAuthResult.EmailConfirmationRequired -> {
                                    confirmationEmail = result.email
                                    actionMessage = ""
                                }
                                is CloudAuthResult.SignedIn -> Unit
                            }
                        } catch (e: Exception) {
                            val message = e.message ?: "Could not sign in. Check your connection and try again."
                            if (!register && message.contains("Confirm your email", true)) {
                                confirmationEmail = email.trim()
                            } else if (register && message.contains("Email could not be sent", true)) {
                                confirmationEmail = email.trim()
                                actionMessage = "Account created, but the email could not be sent. Try resending shortly."
                            } else {
                                error = message
                            }
                        } finally {
                            busy = false
                        }
                    }
                }
            }
            TextButton(onClick = { register = !register; error = "" }) {
                Text(if (register) "I already have an account" else "Create an account", color = Ui.accent)
            }
            if (!register) {
                TextButton(onClick = { forgotPassword = true; actionMessage = "" }) {
                    Text("Forgot password?", color = Ui.accent)
                }
            }
            if (onCancel != null) {
                TextButton(onClick = onCancel) {
                    Text("Continue offline without cloud", color = Ui.secondary)
                }
            }
        }
    }
}

@Composable
fun PinUnlockScreen(store: FinanceStore, onUnlocked: () -> Unit) {
    var pin by remember { mutableStateOf("") }
    var error by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()

    Column(
        Modifier.fillMaxSize().background(Ui.background).padding(24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text("NUM CRUNCH", fontSize = 20.sp, fontWeight = FontWeight.ExtraBold, color = Ui.primary)
        Spacer(Modifier.height(18.dp))
        Text("Enter your security PIN", fontSize = 14.sp, color = Ui.secondary)
        Spacer(Modifier.height(12.dp))
        PinCodeInput(pin) { pin = it }
        if (error.isNotBlank()) Text(error, color = Ui.expense, fontSize = 12.sp)
        Spacer(Modifier.height(12.dp))
        FormAction("UNLOCK") {
            scope.launch {
                if (checkStoredPin(store, pin)) onUnlocked() else error = "Incorrect PIN."
            }
        }
    }
}

private suspend fun checkStoredPin(store: FinanceStore, pin: String): Boolean {
    val salt = store.setting("pin_salt") ?: return false
    val hash = store.setting("pin_hash") ?: return false
    return securePinHash(pin, salt) == hash
}

@Composable
private fun PinCodeInput(value: String, onValueChange: (String) -> Unit) {
    val requesters = remember { List(4) { FocusRequester() } }
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
        repeat(4) { index ->
            val digit = value.getOrNull(index)?.toString().orEmpty()
            val active = index == value.length && value.length < 4
            BasicTextField(
                value = digit,
                onValueChange = { input ->
                    val digits = input.filter(Char::isDigit)
                    if (digits.length > 1) {
                        val next = (value.take(index) + digits).take(4)
                        onValueChange(next)
                        requesters[(index + digits.length).coerceAtMost(3)].requestFocus()
                    } else if (digits.isNotEmpty()) {
                        val next = value.take(index) + digits + value.drop(index + 1)
                        onValueChange(next.take(4))
                        if (index < 3) requesters[index + 1].requestFocus()
                    } else if (digit.isNotEmpty()) {
                        onValueChange(value.take(index) + value.drop(index + 1))
                    }
                },
                modifier = Modifier.weight(1f).height(56.dp).focusRequester(requesters[index]).onPreviewKeyEvent { event ->
                    if (event.type == KeyEventType.KeyDown && event.key == Key.Backspace && digit.isEmpty() && index > 0) {
                        onValueChange(value.take(index - 1))
                        requesters[index - 1].requestFocus()
                        true
                    } else {
                        false
                    }
                },
                singleLine = true,
                textStyle = TextStyle(color = Ui.primary, fontSize = 20.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number, imeAction = if (index == 3) ImeAction.Done else ImeAction.Next),
                keyboardActions = KeyboardActions(onNext = { if (index < 3) requesters[index + 1].requestFocus() }),
                visualTransformation = PasswordVisualTransformation(),
                decorationBox = { inner ->
                    Surface(
                        Modifier.fillMaxSize(),
                        color = Ui.surface,
                        shape = RoundedCornerShape(0.dp),
                        border = BorderStroke(if (active) 2.dp else 1.dp, if (active) Ui.accent else Ui.border),
                    ) {
                        Box(contentAlignment = Alignment.Center) { inner() }
                    }
                },
            )
        }
    }
}
