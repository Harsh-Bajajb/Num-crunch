package com.numcrunch.tracker

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.Text
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.numcrunch.tracker.data.FinanceStore
import com.numcrunch.tracker.model.DailyRecord
import com.numcrunch.tracker.model.FinanceAccount
import com.numcrunch.tracker.model.FinanceCategory
import com.numcrunch.tracker.model.FinanceTransaction
import com.numcrunch.tracker.model.ParsedSmsTransaction
import com.numcrunch.tracker.model.SmsCandidate
import com.numcrunch.tracker.platform.backupFinanceDatabase
import com.numcrunch.tracker.platform.checkForAppUpdate
import com.numcrunch.tracker.platform.listFinanceBackups
import com.numcrunch.tracker.platform.platformBackHandler
import com.numcrunch.tracker.platform.restoreFinanceBackup
import com.numcrunch.tracker.platform.shareLocalFile
import com.numcrunch.tracker.platform.createFinanceDriver
import com.numcrunch.tracker.platform.writeSecureCloudSession
import com.numcrunch.tracker.platform.openExternalUrl
import com.numcrunch.tracker.sync.CloudAuth
import com.numcrunch.tracker.sync.CloudAuthResult
import com.numcrunch.tracker.sync.CloudSession
import com.numcrunch.tracker.sync.CloudSync
import com.numcrunch.tracker.ui.components.NumCrunchDrawer
import com.numcrunch.tracker.ui.components.Screen
import com.numcrunch.tracker.ui.components.TopHeader
import com.numcrunch.tracker.ui.screens.AccountsScreen
import com.numcrunch.tracker.ui.screens.AddAccountScreen
import com.numcrunch.tracker.ui.screens.AddTransactionScreen
import com.numcrunch.tracker.ui.screens.CategoriesScreen
import com.numcrunch.tracker.ui.screens.CloudSignInScreen
import com.numcrunch.tracker.ui.screens.DashboardScreen
import com.numcrunch.tracker.ui.screens.PinUnlockScreen
import com.numcrunch.tracker.ui.screens.ReportsScreen
import com.numcrunch.tracker.ui.screens.SettingsScreen
import com.numcrunch.tracker.ui.screens.TransactionsScreen
import com.numcrunch.tracker.ui.theme.Ui
import com.numcrunch.tracker.util.colorFromHex
import com.numcrunch.tracker.util.dateRange
import com.numcrunch.tracker.util.toArgbHex
import com.numcrunch.tracker.util.todayDate
import kotlinx.coroutines.launch

@Composable
fun App(
    smsParser: ((String, String) -> ParsedSmsTransaction?)? = null,
    smsCandidates: List<SmsCandidate> = emptyList(),
    smsScanMessage: String = "",
    onRequestSmsScan: () -> Unit = {},
) {
    val accounts = remember { mutableStateListOf<FinanceAccount>() }
    val transactions = remember { mutableStateListOf<FinanceTransaction>() }
    val categories = remember { mutableStateListOf<FinanceCategory>() }
    val daily = remember { mutableStateListOf<DailyRecord>() }
    var store by remember { mutableStateOf(FinanceStore(createFinanceDriver())) }
    var screen by remember { mutableStateOf(Screen.Dashboard) }
    var showAdd by remember { mutableStateOf(false) }
    var showAccountForm by remember { mutableStateOf(false) }
    var editAccount by remember { mutableStateOf<FinanceAccount?>(null) }
    var editTransaction by remember { mutableStateOf<FinanceTransaction?>(null) }
    var initialIncome by remember { mutableStateOf(false) }
    var selectedType by remember { mutableStateOf("ALL") }
    var selectedDate by remember { mutableStateOf("This Month") }
    var query by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(true) }
    var cloudSession by remember { mutableStateOf<CloudSession?>(null) }
    var showCloudAuth by remember { mutableStateOf(false) }
    var syncMessage by remember { mutableStateOf("") }
    var feedback by remember { mutableStateOf<String?>(null) }
    var pinLocked by remember { mutableStateOf(false) }
    var importedSmsIds by remember { mutableStateOf(emptySet<String>()) }
    var selectedSmsCandidate by remember { mutableStateOf<SmsCandidate?>(null) }
    val drawerState = rememberDrawerState(DrawerValue.Closed)
    val scope = rememberCoroutineScope()

    platformBackHandler(enabled = showCloudAuth || showAdd || showAccountForm) {
        when {
            showCloudAuth -> showCloudAuth = false
            showAdd -> {
                showAdd = false
                editTransaction = null
                selectedSmsCandidate = null
            }
            showAccountForm -> {
                showAccountForm = false
                editAccount = null
            }
        }
    }

    suspend fun refresh() {
        val a = store.accounts()
        val t = store.transactions()
        val c = store.categories()
        val d = store.daily()
        accounts.clear()
        accounts.addAll(
            a.map {
                FinanceAccount(it.id, it.name, it.type, it.openingBalancePaise, it.currentBalancePaise, colorFromHex(it.color), it.transactionCount.toInt())
            }
        )
        categories.clear()
        categories.addAll(c.map { FinanceCategory(it.id, it.name, it.type, colorFromHex(it.color), it.system) })
        transactions.clear()
        transactions.addAll(
            t.map {
                FinanceTransaction(
                    it.id,
                    it.type,
                    it.note ?: it.destinationName ?: it.categoryName ?: "Transaction",
                    it.categoryName ?: "Uncategorized",
                    it.categoryId,
                    it.amountPaise,
                    it.accountId,
                    it.date,
                    it.type == "income",
                    it.accountName,
                    it.note,
                    it.toAccountId,
                    it.purpose,
                    it.peopleCount?.toInt(),
                )
            }
        )
        daily.clear()
        daily.addAll(d)
    }

    suspend fun syncNow() {
        val session = cloudSession ?: return
        syncMessage = "Syncing…"
        try {
            val result = CloudSync.syncNow(store, session)
            cloudSession = result.session
            refresh()
            syncMessage = "Synced · ${result.pending} pending · ${result.conflicts} conflicts"
        } catch (e: Exception) {
            val message = e.message ?: "Sync failed. Local data is safe."
            syncMessage = message
            if (message.contains("[401]")) {
                writeSecureCloudSession(null)
                cloudSession = null
            }
        }
    }

    LaunchedEffect(Unit) {
        runCatching {
            store.initialize()
            refresh()
            importedSmsIds = store.importedSmsIds()
            cloudSession = CloudAuth.restore(store)
            pinLocked = store.setting("pin_hash") != null
        }.onFailure { feedback = it.message ?: "Could not open local data." }
        loading = false
        if (cloudSession != null) scope.launch { syncNow() }
    }

    val balance = accounts.sumOf { it.currentPaise }
    val monthKey = todayDate().take(7)
    val monthTransactions = transactions.filter { it.date.startsWith(monthKey) }
    val monthIncome = monthTransactions.filter { it.type == "income" }.sumOf { it.amountPaise }
    val monthExpense = monthTransactions.filter { it.type == "expense" }.sumOf { it.amountPaise }
    val filtered = transactions.filter { tx ->
        (selectedType == "ALL" ||
            (selectedType == "INCOME" && tx.type == "income") ||
            (selectedType == "EXPENSE" && tx.type == "expense") ||
            (selectedType == "TRANSFER" && tx.type == "transfer")) &&
            (query.isBlank() || tx.title.contains(query, true) || tx.category.contains(query, true) || tx.account.contains(query, true)) &&
            tx.date >= dateRange(selectedDate).first && tx.date <= dateRange(selectedDate).second
    }

    MaterialTheme(
        colorScheme = MaterialTheme.colorScheme.copy(
            primary = Ui.accent,
            onPrimary = Ui.surface,
            background = Ui.background,
            surface = Ui.surface,
            onSurface = Ui.primary,
            error = Ui.expense,
        )
    ) {
        if (loading) {
            Box(Modifier.fillMaxSize().background(Ui.background), contentAlignment = Alignment.Center) {
                Text("NUM CRUNCH", fontSize = 18.sp, fontWeight = FontWeight.ExtraBold, color = Ui.primary)
            }
        } else if (showCloudAuth && cloudSession == null) {
            CloudSignInScreen(
                localTransactionCount = transactions.size,
                onCancel = { showCloudAuth = false },
                onAuthenticate = { register, name, email, password ->
                    val result = if (register) {
                        CloudAuth.register(name, email, password, store)
                    } else {
                        CloudAuthResult.SignedIn(CloudAuth.signIn(email, password, store))
                    }
                      when (result) {
                          is CloudAuthResult.SignedIn -> {
                              cloudSession = result.session
                              showCloudAuth = false
                              runCatching { syncNow() }
                          }
                          is CloudAuthResult.EmailConfirmationRequired -> Unit
                      }
                    result
                },
                onRequestPasswordReset = { email -> CloudAuth.requestPasswordReset(email) },
                onResendEmailVerification = { email -> CloudAuth.resendEmailVerification(email) },
            )
        } else {
            ModalNavigationDrawer(
                drawerState = drawerState,
                drawerContent = {
                    ModalDrawerSheet(
                        drawerContainerColor = Ui.background,
                        drawerShape = RoundedCornerShape(0.dp),
                    ) {
                        NumCrunchDrawer(
                            screen = screen,
                            isCloudConnected = cloudSession != null,
                            onSelect = { selected ->
                                screen = selected
                                scope.launch { drawerState.close() }
                            },
                        )
                    }
                },
                scrimColor = Color(0x66000000),
            ) {
                Column(Modifier.fillMaxSize().background(Ui.background).statusBarsPadding().navigationBarsPadding().imePadding()) {
                    if (feedback != null) {
                        Text(feedback!!, Modifier.fillMaxWidth().background(Ui.expenseBg).padding(10.dp), fontSize = 12.sp, color = Ui.expense)
                    }
                    if (pinLocked) {
                        PinUnlockScreen(store) { pinLocked = false }
                    } else if (showAdd) {
                        AddTransactionScreen(
                            smsParser = smsParser,
                            smsDraft = selectedSmsCandidate,
                            initialIncome = initialIncome,
                            initialTransaction = editTransaction,
                            accounts = accounts,
                            categories = categories,
                            onCreateCategory = { name, type ->
                                store.saveCategory(null, name, type, if (type == "income") "#156542" else "#564CE0")
                                refresh()
                                if (cloudSession != null) syncNow()
                            },
                            onSaveTransaction = { type, accountId, toAccountId, categoryId, note, amount, date, purpose, people ->
                                store.saveTransaction(editTransaction?.id, type, amount, accountId, toAccountId, categoryId, date, note, purpose, people)
                                selectedSmsCandidate?.let {
                                    store.markSmsImported(it.id)
                                    importedSmsIds = importedSmsIds + it.id
                                }
                                refresh()
                                if (cloudSession != null) syncNow()
                            },
                            onCancel = { showAdd = false; editTransaction = null; selectedSmsCandidate = null },
                            onSaved = { showAdd = false; editTransaction = null; selectedSmsCandidate = null },
                        )
                    } else if (showAccountForm) {
                        AddAccountScreen(
                            editAccount,
                            onCancel = { showAccountForm = false; editAccount = null },
                            onSave = { id, name, type, opening ->
                                scope.launch {
                                    runCatching {
                                        store.saveAccount(id, name, type, opening, editAccount?.color?.toArgbHex() ?: "#564CE0")
                                        refresh()
                                        syncNow()
                                        showAccountForm = false
                                        editAccount = null
                                    }.onFailure { feedback = it.message }
                                }
                            },
                        )
                    } else {
                        TopHeader(
                            title = screen.title,
                            subtitle = screen.subtitle,
                            action = if (screen == Screen.Accounts) "+ ACCOUNT" else "RECORD",
                            onMenu = { scope.launch { drawerState.open() } },
                            onAction = {
                                if (screen == Screen.Accounts) {
                                    editAccount = null
                                    showAccountForm = true
                                } else {
                                    editTransaction = null
                                    selectedSmsCandidate = null
                                    initialIncome = false
                                    showAdd = true
                                }
                            },
                        )
                        when (screen) {
                            Screen.Dashboard -> DashboardScreen(
                                balance = balance,
                                accounts = accounts,
                                categories = categories,
                                transactions = transactions,
                                daily = daily,
                                smsEnabled = smsParser != null,
                                smsCandidates = smsCandidates.filterNot { it.id in importedSmsIds },
                                smsScanMessage = smsScanMessage,
                                onScanSms = onRequestSmsScan,
                                onReviewSms = { selectedSmsCandidate = it; showAdd = true },
                                monthIncome = monthIncome,
                                monthExpense = monthExpense,
                                onTransfer = { initialIncome = false; showAdd = true },
                                onIncome = { initialIncome = true; showAdd = true },
                                onExpense = { initialIncome = false; showAdd = true },
                                onAccounts = { screen = Screen.Accounts },
                                onTransactions = { screen = Screen.Transactions },
                            )
                            Screen.Transactions -> TransactionsScreen(
                                transactions = filtered,
                                query = query,
                                onQuery = { query = it },
                                selectedType = selectedType,
                                onType = { selectedType = it },
                                selectedDate = selectedDate,
                                onDate = { selectedDate = it },
                                income = filtered.filter { it.type == "income" }.sumOf { it.amountPaise },
                                expense = filtered.filter { it.type == "expense" }.sumOf { it.amountPaise },
                                onOpen = { tx -> editTransaction = tx; showAdd = true },
                                onDelete = { tx ->
                                    scope.launch {
                                        runCatching { store.deleteTransaction(tx.id); refresh(); syncNow() }
                                            .onFailure { feedback = it.message }
                                    }
                                },
                            )
                            Screen.Accounts -> AccountsScreen(
                                accounts = accounts,
                                balance = balance,
                                onEdit = { account -> editAccount = account; showAccountForm = true },
                                onDelete = { id ->
                                    scope.launch {
                                        runCatching { store.deleteAccount(id); refresh(); syncNow() }
                                            .onFailure { feedback = it.message }
                                    }
                                },
                            )
                            Screen.Categories -> CategoriesScreen(
                                categories = categories,
                                onSave = { id, name, type, color ->
                                    scope.launch {
                                        runCatching { store.saveCategory(id, name, type, color); refresh(); syncNow() }
                                            .onFailure { feedback = it.message }
                                    }
                                },
                                onDelete = { id ->
                                    scope.launch {
                                        runCatching { store.deleteCategory(id); refresh(); syncNow() }
                                            .onFailure { feedback = it.message }
                                    }
                                },
                            )
                            Screen.Reports -> ReportsScreen(store, selectedDate) { selectedDate = it }
                            Screen.Settings -> SettingsScreen(
                                store = store,
                                session = cloudSession,
                                syncMessage = syncMessage,
                                accountCount = accounts.size,
                                categoryCount = categories.size,
                                transactionCount = transactions.size,
                                onOpenCloudSignIn = { showCloudAuth = true },
                                onBackup = { backupFinanceDatabase() },
                                onListBackups = { listFinanceBackups() },
                                onRestoreBackup = { path ->
                                    backupFinanceDatabase()
                                    store.close()
                                    try {
                                        restoreFinanceBackup(path)
                                    } finally {
                                        store = FinanceStore(createFinanceDriver())
                                        store.initialize()
                                    }
                                    refresh()
                                    importedSmsIds = store.importedSmsIds()
                                    cloudSession = null
                                    writeSecureCloudSession(null)
                                    syncMessage = ""
                                    pinLocked = store.setting("pin_hash") != null
                                },
                                onShareBackup = { path -> shareLocalFile(path, "application/octet-stream", "Share NumCrunch backup") },
                                onSync = { scope.launch { syncNow() } },
                                onCheckForUpdates = { checkForAppUpdate() },
                                onOpenUpdate = { openExternalUrl(it) },
                                onResolve = { conflict, useCloud ->
                                    scope.launch {
                                        runCatching { store.resolveSyncConflict(conflict, useCloud); syncNow() }
                                            .onFailure { syncMessage = it.message ?: "Could not resolve conflict." }
                                    }
                                },
                                onSignOut = { scope.launch { CloudAuth.signOut(cloudSession); cloudSession = null; syncMessage = "" } },
                                onLock = { pinLocked = true },
                            )
                        }
                    }
                }
            }
        }
    }
}
