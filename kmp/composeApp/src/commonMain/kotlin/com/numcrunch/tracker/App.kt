package com.numcrunch.tracker

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.wrapContentWidth
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.getValue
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.material3.rememberDrawerState
import androidx.compose.material3.DrawerValue

private object Ui {
    val background = Color(0xFFF5F6F3)
    val surface = Color(0xFFFFFFFF)
    val surfaceSubtle = Color(0xFFECEEE9)
    val border = Color(0xFFE1E4DE)
    val borderLight = Color(0xFFEDF0EB)
    val primary = Color(0xFF131614)
    val secondary = Color(0xFF60655F)
    val muted = Color(0xFF939791)
    val accent = Color(0xFF564CE0)
    val income = Color(0xFF156542)
    val incomeBg = Color(0xFFDCF4E9)
    val incomeBorder = Color(0xFFB5E8D2)
    val expense = Color(0xFFB53333)
    val expenseBg = Color(0xFFFCEBEB)
    val transfer = Color(0xFF3E4957)
    val transferBg = Color(0xFFE9EEF4)
    val charcoal = Color(0xFF171918)
    val charcoalLight = Color(0xFF262927)
}

private data class FinanceAccount(val id: String, val name: String, val kind: String, val openingPaise: Long, val currentPaise: Long, val color: Color, val transactionCount: Int)
private data class FinanceTransaction(
    val id: String,
    val type: String,
    val title: String,
    val category: String,
    val categoryId: String?,
    val amountPaise: Long,
    val accountId: String,
    val date: String,
    val isIncome: Boolean,
    val account: String = "Everyday account",
)
private data class FinanceCategory(val id: String, val name: String, val type: String, val color: Color, val system: Boolean)
private enum class Screen(val title: String, val subtitle: String) {
    Dashboard("NUM CRUNCH", "PORTFOLIO & CASH FLOW"),
    Transactions("TRANSACTIONS", "ACTIVITY & LEDGER"),
    Accounts("ACCOUNTS", "PORTFOLIO & ASSETS"),
    Categories("CATEGORIES", "INCOME & SPENDING"),
    Reports("REPORTS", "CASH FLOW & INSIGHTS"),
    Backup("BACKUP & RESTORE", "DATA MANAGEMENT"),
    Settings("SETTINGS", "PIN & SECURITY"),
}

@Composable
fun App(smsParser: ((String, String) -> ParsedSmsTransaction?)? = null,smsCandidates:List<SmsCandidate> = emptyList(),smsScanMessage:String = "",onRequestSmsScan:()->Unit = {}) {
    val accounts = remember { mutableStateListOf<FinanceAccount>() }
    val transactions = remember { mutableStateListOf<FinanceTransaction>() }
    val categories = remember { mutableStateListOf<FinanceCategory>() }
    val daily = remember { mutableStateListOf<DailyRecord>() }
    val store = remember { FinanceStore(createFinanceDriver()) }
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
    var syncMessage by remember { mutableStateOf("") }
    var feedback by remember { mutableStateOf<String?>(null) }
    var pinLocked by remember { mutableStateOf(false) }
    var importedSmsIds by remember { mutableStateOf(emptySet<String>()) }
    var selectedSmsCandidate by remember { mutableStateOf<SmsCandidate?>(null) }
    val drawerState = rememberDrawerState(DrawerValue.Closed)
    val scope = rememberCoroutineScope()
    suspend fun refresh() {
        val a = store.accounts()
        val t = store.transactions()
        val c = store.categories()
        val d = store.daily()
        accounts.clear(); accounts.addAll(a.map { FinanceAccount(it.id,it.name,it.type,it.openingBalancePaise,it.currentBalancePaise,colorFromHex(it.color),it.transactionCount.toInt()) })
        categories.clear(); categories.addAll(c.map { FinanceCategory(it.id,it.name,it.type,colorFromHex(it.color),it.system) })
        transactions.clear(); transactions.addAll(t.map { FinanceTransaction(it.id,it.type,it.note ?: it.destinationName ?: it.categoryName ?: "Transaction",it.categoryName ?: "Uncategorized",it.categoryId,it.amountPaise,it.accountId,it.date,it.type == "income",it.accountName) })
        daily.clear(); daily.addAll(d)
    }
    suspend fun syncNow() {
        val session=cloudSession ?: return
        syncMessage="Syncing…"
        try { val result=CloudSync.syncNow(store,session);cloudSession=result.session;refresh();syncMessage="Synced · ${result.pending} pending · ${result.conflicts} conflicts" }
        catch(e:Exception) { val message=e.message ?: "Sync failed. Local data is safe.";syncMessage=message;if(message.contains("[401]")) { writeSecureCloudSession(null);cloudSession=null } }
    }
    LaunchedEffect(Unit) {
        runCatching { store.initialize(); refresh();importedSmsIds=store.importedSmsIds();cloudSession=CloudAuth.restore(store);pinLocked = store.setting("pin_hash") != null }.onFailure { feedback = it.message ?: "Could not open local data." }
        loading = false
        if(cloudSession!=null) scope.launch { syncNow() }
    }
    val balance = accounts.sumOf { it.currentPaise }
    val monthKey = todayDate().take(7)
    val monthTransactions = transactions.filter { it.date.startsWith(monthKey) }
    val monthIncome = monthTransactions.filter { it.type == "income" }.sumOf { it.amountPaise }
    val monthExpense = monthTransactions.filter { it.type == "expense" }.sumOf { it.amountPaise }
    val filtered = transactions.filter { tx ->
        (selectedType == "ALL" || (selectedType == "INCOME" && tx.type == "income") || (selectedType == "EXPENSE" && tx.type == "expense") || (selectedType == "TRANSFER" && tx.type == "transfer")) &&
            (query.isBlank() || tx.title.contains(query, true) || tx.category.contains(query, true) || tx.account.contains(query, true)) &&
            tx.date >= dateRange(selectedDate).first && tx.date <= dateRange(selectedDate).second
    }

    MaterialTheme(colorScheme = MaterialTheme.colorScheme.copy(
        primary = Ui.accent,
        onPrimary = Ui.surface,
        background = Ui.background,
        surface = Ui.surface,
        onSurface = Ui.primary,
        error = Ui.expense,
    )) {
        if(loading) {
            Box(Modifier.fillMaxSize().background(Ui.background),contentAlignment=Alignment.Center) { Text("NUM CRUNCH",fontSize=18.sp,fontWeight=FontWeight.ExtraBold,color=Ui.primary) }
        } else if(cloudSession==null) {
            CloudSignInScreen(onAuthenticate={register,name,email,password ->
                val session=if(register) CloudAuth.register(name,email,password,store) else CloudAuth.signIn(email,password,store)
                cloudSession=session
                runCatching { syncNow() }
                session
            })
        } else {
        ModalNavigationDrawer(
            drawerState = drawerState,
            drawerContent = {
                ModalDrawerSheet(
                    drawerContainerColor = Ui.background,
                    drawerShape = RoundedCornerShape(0.dp),
                ) {
                    NumCrunchDrawer(screen = screen, onSelect = { selected ->
                        screen = selected
                        scope.launch { drawerState.close() }
                    })
                }
            },
            scrimColor = Color(0x66000000),
        ) {
            Column(Modifier.fillMaxSize().background(Ui.background).statusBarsPadding().navigationBarsPadding()) {
                if (feedback != null) Text(feedback!!, Modifier.fillMaxWidth().background(Ui.expenseBg).padding(10.dp), fontSize = 12.sp, color = Ui.expense)
                if (pinLocked) PinUnlockScreen(store) { pinLocked=false }
                else if (showAdd) {
                    AddTransactionScreen(
                        smsParser = smsParser,
                        smsDraft = selectedSmsCandidate,
                        initialIncome = initialIncome,
                        initialTransaction = editTransaction,
                        accounts = accounts,
                        categories = categories,
                        onCreateCategory = { name,type -> store.saveCategory(null,name,type,if(type=="income") "#156542" else "#564CE0"); refresh(); if(cloudSession!=null) syncNow() },
                        onSaveTransaction = { type, accountId, toAccountId, categoryId, note, amount, date, purpose, people ->
                            store.saveTransaction(editTransaction?.id,type,amount,accountId,toAccountId,categoryId,date,note,purpose,people)
                            selectedSmsCandidate?.let { store.markSmsImported(it.id);importedSmsIds=importedSmsIds+it.id }
                            refresh();if(cloudSession!=null) syncNow()
                        },
                        onCancel = { showAdd = false;selectedSmsCandidate=null },
                        onSaved = { showAdd = false; editTransaction=null;selectedSmsCandidate=null },
                    )
                } else if (showAccountForm) {
                    AddAccountScreen(editAccount,onCancel={showAccountForm=false;editAccount=null},onSave={id,name,type,opening -> scope.launch { runCatching { store.saveAccount(id,name,type,opening,editAccount?.color?.toArgbHex() ?: "#564CE0"); refresh();syncNow(); showAccountForm=false;editAccount=null }.onFailure { feedback=it.message } }})
                } else {
                    TopHeader(
                        title = screen.title,
                        subtitle = screen.subtitle,
                        action = if (screen == Screen.Accounts) "+ ACCOUNT" else "RECORD",
                        onMenu = { scope.launch { drawerState.open() } },
                        onAction = {
                            if(screen==Screen.Accounts) { editAccount=null;showAccountForm=true } else { initialIncome = false; showAdd = true }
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
                            onReviewSms = { selectedSmsCandidate=it;showAdd=true },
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
                            onOpen = { tx -> editTransaction=tx; showAdd=true },
                            onDelete = { tx -> scope.launch { runCatching { store.deleteTransaction(tx.id); refresh();syncNow() }.onFailure { feedback=it.message } } },
                        )
                        Screen.Accounts -> AccountsScreen(accounts = accounts, balance = balance, onEdit={account -> editAccount=account;showAccountForm=true},onDelete={id -> scope.launch { runCatching { store.deleteAccount(id); refresh();syncNow() }.onFailure { feedback=it.message } }})
                        Screen.Categories -> CategoriesScreen(categories, onSave = { id,name,type,color -> scope.launch { runCatching { store.saveCategory(id,name,type,color); refresh();syncNow() }.onFailure { feedback=it.message } } }, onDelete = { id -> scope.launch { runCatching { store.deleteCategory(id); refresh();syncNow() }.onFailure { feedback=it.message } } })
                        Screen.Reports -> ReportsScreen(store,selectedDate,{ selectedDate=it })
                        Screen.Backup -> BackupScreen(onBackup={ scope.launch { runCatching { feedback=backupFinanceDatabase() }.onFailure { feedback=it.message } } })
                        Screen.Settings -> SettingsScreen(store,cloudSession!!,syncMessage,onSync={scope.launch { syncNow() }},onResolve={conflict,useCloud -> scope.launch { runCatching { store.resolveSyncConflict(conflict,useCloud);syncNow() }.onFailure { syncMessage=it.message ?: "Could not resolve conflict." } }},onSignOut={scope.launch { CloudAuth.signOut(cloudSession);cloudSession=null }},onLock={pinLocked=true})
                        else -> MigrationPlaceholder(screen)
                    }
                }
            }
        }
        }
    }
}

@Composable
private fun TopHeader(title: String, subtitle: String, action: String, onMenu: () -> Unit, onAction: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().height(60.dp).background(Ui.background).padding(horizontal = 16.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Row(Modifier.weight(1f), verticalAlignment = Alignment.CenterVertically) {
            SquareButton("≡", onMenu)
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text(subtitle, fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.1.sp, color = Ui.muted, maxLines = 1)
                Text(title, fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Ui.primary, letterSpacing = (-0.3).sp, maxLines = 1)
            }
        }
        Box(
            Modifier.height(36.dp).background(Ui.charcoal).clickable(onClick = onAction).padding(horizontal = 12.dp),
            contentAlignment = Alignment.Center,
        ) {
            Text(action, color = Ui.surface, fontSize = 11.sp, fontWeight = FontWeight.Bold, letterSpacing = .5.sp)
        }
    }
    Hairline()
}

@Composable
private fun SquareButton(label: String, onClick: () -> Unit) {
    Box(
        Modifier.size(36.dp).background(Ui.surface).clickable(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Surface(color = Color.Transparent, border = BorderStroke(1.dp, Ui.border), shape = RoundedCornerShape(0.dp)) {
            Box(Modifier.size(34.dp), contentAlignment = Alignment.Center) {
                Text(label, color = Ui.primary, fontSize = 22.sp, fontWeight = FontWeight.Normal)
            }
        }
    }
}

@Composable
private fun Hairline(color: Color = Ui.border) {
    Box(Modifier.fillMaxWidth().height(1.dp).background(color))
}

@Composable
private fun DashboardScreen(
    balance: Long,
    accounts: List<FinanceAccount>,
    categories: List<FinanceCategory>,
    transactions: List<FinanceTransaction>,
    daily: List<DailyRecord>,
    smsEnabled: Boolean,
    smsCandidates: List<SmsCandidate>,
    smsScanMessage: String,
    onScanSms: () -> Unit,
    onReviewSms: (SmsCandidate) -> Unit,
    monthIncome: Long,
    monthExpense: Long,
    onTransfer: () -> Unit,
    onIncome: () -> Unit,
    onExpense: () -> Unit,
    onAccounts: () -> Unit,
    onTransactions: () -> Unit,
) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp)) {
        NetWorthCard(balance, accounts.size)
        Spacer(Modifier.height(12.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            QuickAction("⇄", "Transfer", Ui.charcoal, Ui.surface, onTransfer, Modifier.weight(1f))
            QuickAction("↓", "+ Income", Ui.incomeBg, Ui.income, onIncome, Modifier.weight(1f), Ui.incomeBorder)
            QuickAction("↑", "− Expense", Ui.surface, Ui.expense, onExpense, Modifier.weight(1f), Ui.border)
        }
        if (smsEnabled) {
            Spacer(Modifier.height(12.dp))
            SmsReviewStack(smsCandidates, accounts, categories, smsScanMessage, onScanSms, onReviewSms)
        }
        Spacer(Modifier.height(12.dp))
        SplitSummary(monthIncome, monthExpense)
        Spacer(Modifier.height(16.dp))
        CashFlowCard(monthExpense,daily)
        SectionHeader("ACCOUNTS (${accounts.size})", "Manage", onAccounts)
        AccountGrid(accounts)
        Spacer(Modifier.height(16.dp))
        SectionHeader("RECENT TRANSACTIONS", "View All", onTransactions)
        Column(Modifier.fillMaxWidth().background(Ui.surface)) {
            if (transactions.isEmpty()) {
                Column(Modifier.fillMaxWidth().padding(32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text("▤", fontSize = 28.sp, color = Ui.muted)
                    Spacer(Modifier.height(10.dp))
                    Text("No transactions recorded yet", fontSize = 13.sp, fontWeight = FontWeight.Bold, color = Ui.primary)
                    Spacer(Modifier.height(4.dp))
                    Text("Tap the + RECORD button above to log your first income or expense.", fontSize = 11.sp, color = Ui.muted)
                }
            } else transactions.take(5).forEachIndexed { index, tx ->
                TransactionRow(tx)
                if (index != transactions.take(5).lastIndex) Hairline(Ui.borderLight)
            }
        }
        Spacer(Modifier.height(24.dp))
    }
}

@Composable
private fun SmsReviewStack(
    candidates: List<SmsCandidate>,
    accounts: List<FinanceAccount>,
    categories: List<FinanceCategory>,
    status: String,
    onScan: () -> Unit,
    onReview: (SmsCandidate) -> Unit,
) {
    Column(Modifier.fillMaxWidth().background(Ui.surface).padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("BANK SMS REVIEW", fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.sp, color = Ui.muted)
                Text(if (candidates.isEmpty()) "No messages waiting" else "${candidates.size} ${if (candidates.size == 1) "message" else "messages"} to review", fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = Ui.primary)
            }
            Box(Modifier.background(Ui.charcoal).clickable(onClick = onScan).padding(horizontal = 12.dp, vertical = 10.dp)) {
                Text("↻  SCAN", fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = .5.sp, color = Ui.surface)
            }
        }

        val stack = candidates.take(3)
        val top = stack.firstOrNull()
        Box(Modifier.fillMaxWidth().height(128.dp)) {
            stack.indices.reversed().forEach { layer ->
                Box(
                    Modifier.fillMaxWidth().padding(horizontal = (layer * 10).dp).offset(y = (layer * 8).dp)
                        .height(108.dp).background(if (layer == 0) Ui.surfaceSubtle else Ui.borderLight),
                )
            }
            if (top != null) {
                val suggestedAccount = accounts.firstOrNull { accountMatchesSms(it, top) } ?: accounts.firstOrNull()
                val suggestedCategory = categories.firstOrNull { it.id == suggestedSmsCategory(top, categories) }
                Column(
                    Modifier.fillMaxWidth().height(108.dp).background(Ui.background).clickable { onReview(top) }.padding(13.dp),
                    verticalArrangement = Arrangement.SpaceBetween,
                ) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.Top) {
                        Column(Modifier.weight(1f).padding(end = 8.dp)) {
                            Text(top.bankName.uppercase(), fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = .8.sp, color = Ui.muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(top.merchant.ifBlank { top.bankName }, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = Ui.primary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                        Text("${if (top.isIncome) "+" else "−"}${formatRupees(top.amountPaise)}", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = if (top.isIncome) Ui.income else Ui.primary, maxLines = 1)
                    }
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.Bottom) {
                        Column(Modifier.weight(1f)) {
                            Text("${suggestedAccount?.name ?: top.bankName}  ·  ${suggestedCategory?.name ?: "Uncategorized"}", fontSize = 10.sp, color = Ui.secondary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text("${top.date}  ·  TAP TO REVIEW", fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = .4.sp, color = Ui.accent)
                        }
                        if (candidates.size > 1) Box(Modifier.background(Ui.accent).padding(horizontal = 8.dp, vertical = 5.dp)) {
                            Text("+${candidates.size - 1}", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = Ui.surface)
                        }
                    }
                }
            } else {
                Column(Modifier.fillMaxWidth().height(108.dp).background(Ui.background).padding(14.dp), verticalArrangement = Arrangement.Center) {
                    Text("Scan your inbox for bank transactions", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = Ui.primary)
                    Text("Detected messages stack here for review before saving.", fontSize = 10.sp, color = Ui.secondary)
                }
            }
        }
        if (status.isNotBlank()) Text(status, fontSize = 10.sp, color = Ui.muted, maxLines = 2, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
private fun NetWorthCard(balance: Long, accountCount: Int) {
    Column(Modifier.fillMaxWidth().background(Ui.charcoal).padding(20.dp)) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Text("NET WORTH", fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.2.sp, color = Color(0x99FFFFFF))
            Text("$accountCount ${if (accountCount == 1) "account" else "accounts"}", fontSize = 10.sp, fontWeight = FontWeight.SemiBold, color = Color(0x80FFFFFF))
        }
        Spacer(Modifier.height(8.dp))
        Text(formatRupees(balance), fontSize = 34.sp, fontWeight = FontWeight.Bold, letterSpacing = (-.8).sp, color = Ui.surface)
        Spacer(Modifier.height(8.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(6.dp).background(Color(0xFF34D399)))
            Spacer(Modifier.width(6.dp))
            Text("Combined offline balance", fontSize = 11.sp, color = Color(0xA6FFFFFF))
        }
    }
}

@Composable
private fun QuickAction(icon: String, label: String, bg: Color, fg: Color, onClick: () -> Unit, modifier: Modifier, borderColor: Color = bg) {
    Surface(
        modifier = modifier.height(46.dp).clickable(onClick = onClick),
        color = bg,
        border = BorderStroke(1.dp, borderColor),
        shape = RoundedCornerShape(0.dp),
    ) {
        Row(Modifier.fillMaxSize().padding(horizontal = 6.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.Center) {
            Text(icon, fontSize = 16.sp, color = fg, fontWeight = FontWeight.Bold)
            Spacer(Modifier.width(5.dp))
            Text(label, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = fg, letterSpacing = .2.sp, maxLines = 1, overflow = TextOverflow.Clip)
        }
    }
}

@Composable
private fun SplitSummary(income: Long, expense: Long) {
    val net = income - expense
    Row(Modifier.fillMaxWidth().background(Ui.surface)) {
        SummaryCell("INCOME", formatRupees(income), Ui.income, Modifier.weight(1f))
        SummaryCell("SPENT", formatRupees(expense), Ui.primary, Modifier.weight(1f), true)
        SummaryCell("NET", (if (net > 0) "+" else if (net < 0) "−" else "") + formatRupees(kotlin.math.abs(net)), if (net >= 0) Ui.income else Ui.expense, Modifier.weight(1f), true)
    }
    Box(Modifier.fillMaxWidth().height(1.dp).background(Ui.border))
}

@Composable
private fun SummaryCell(label: String, value: String, color: Color, modifier: Modifier, borderLeft: Boolean = false) {
    Row(modifier) {
        if (borderLeft) Box(Modifier.width(1.dp).height(62.dp).background(Ui.border))
        Column(Modifier.padding(horizontal = 12.dp, vertical = 14.dp)) {
            Text(label, fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = .9.sp, color = Ui.muted)
            Spacer(Modifier.height(4.dp))
            Text(value, fontSize = 15.sp, fontWeight = FontWeight.Bold, color = color, maxLines = 1)
        }
    }
}

@Composable
private fun CashFlowCard(totalExpense: Long,daily:List<DailyRecord>) {
    val maxExpense=daily.maxOfOrNull { it.expense }?.coerceAtLeast(1) ?: 1
    Column(Modifier.fillMaxWidth().background(Ui.surface).padding(16.dp)) {
        Text("CASH FLOW", fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.1.sp, color = Ui.muted)
        Spacer(Modifier.height(4.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(formatRupees(totalExpense), fontSize = 14.sp, fontWeight = FontWeight.Bold, color = Ui.primary)
            Text(" spent this month", fontSize = 14.sp, color = Ui.secondary)
        }
        if(totalExpense<=0L) {
            Spacer(Modifier.height(12.dp))
            Text("No expense activity recorded this month",fontSize=11.sp,color=Ui.muted)
        } else {
            Spacer(Modifier.height(12.dp))
            Row(Modifier.fillMaxWidth().height(110.dp), horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.Bottom) {
                daily.forEachIndexed { index, day ->
                    Column(Modifier.weight(1f).fillMaxSize(), verticalArrangement = Arrangement.Bottom) {
                        Box(Modifier.fillMaxWidth().weight(1f).background(Ui.surfaceSubtle), contentAlignment = Alignment.BottomCenter) {
                            if(day.expense>0L) {
                                val ratio=(day.expense.toFloat()/maxExpense).coerceIn(.06f,1f)
                                Box(Modifier.fillMaxWidth().fillMaxSize(ratio).background(if (index == daily.lastIndex) Ui.accent else if (day.expense==maxExpense) Ui.charcoal else Color(0xFFD2D6CF)))
                            }
                        }
                    }
                }
            }
            Spacer(Modifier.height(8.dp))
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(daily.firstOrNull()?.date?.substring(5) ?: "", fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = .6.sp, color = Ui.muted)
                Text(daily.getOrNull(daily.size/2)?.date?.substring(5) ?: "", fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = .6.sp, color = Ui.muted)
                Text(daily.lastOrNull()?.date?.substring(5) ?: "", fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = .6.sp, color = Ui.muted)
            }
        }
    }
    Box(Modifier.fillMaxWidth().height(1.dp).background(Ui.border))
}

@Composable
private fun SectionHeader(title: String, action: String, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().padding(top = 16.dp, bottom = 8.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
        Text(title, fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.1.sp, color = Ui.muted)
        Text(action, Modifier.clickable(onClick = onClick), fontSize = 11.sp, fontWeight = FontWeight.Bold, color = Ui.accent)
    }
}

@Composable
private fun AccountGrid(accounts: List<FinanceAccount>) {
    Column(Modifier.fillMaxWidth().background(Ui.surface)) {
        accounts.chunked(2).forEachIndexed { rowIndex, pair ->
            Row(Modifier.fillMaxWidth()) {
                pair.forEachIndexed { index, account ->
                    Column(Modifier.weight(1f).padding(12.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(Modifier.size(8.dp).background(account.color))
                            Spacer(Modifier.width(6.dp))
                            Text(account.name, fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = Ui.secondary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                        Spacer(Modifier.height(4.dp))
                        Text(formatRupees(account.currentPaise), fontSize = 16.sp, fontWeight = FontWeight.Bold, letterSpacing = (-.3).sp, color = Ui.primary)
                        Spacer(Modifier.height(2.dp))
                        Text(account.kind.uppercase(), fontSize = 8.sp, fontWeight = FontWeight.Bold, letterSpacing = .6.sp, color = Ui.muted)
                    }
                    if (index == 0 && pair.size > 1) Box(Modifier.width(1.dp).height(74.dp).background(Ui.borderLight))
                }
                if (pair.size == 1) Spacer(Modifier.weight(1f))
            }
            if (rowIndex < accounts.chunked(2).lastIndex) Hairline(Ui.borderLight)
        }
    }
    Hairline(Ui.border)
}

@Composable
private fun TransactionRow(tx: FinanceTransaction, onClick: () -> Unit = {}, onDelete: (() -> Unit)? = null) {
    Row(Modifier.fillMaxWidth().background(Ui.surface).clickable(onClick=onClick).padding(horizontal = 16.dp, vertical = 13.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(38.dp).background(if (tx.isIncome) Ui.incomeBg else Ui.surfaceSubtle), contentAlignment = Alignment.Center) {
            Text(if (tx.isIncome) "↗" else "▦", fontSize = 18.sp, color = if (tx.isIncome) Ui.income else Ui.charcoal)
        }
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f).padding(end = 8.dp)) {
            Text(tx.title, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = Ui.primary, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Spacer(Modifier.height(3.dp))
            Text("${tx.category} · ${tx.account} · ${tx.date}", fontSize = 11.sp, color = Ui.muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        Text((if (tx.isIncome) "+" else "−") + formatRupees(tx.amountPaise), fontSize = 14.sp, fontWeight = FontWeight.Bold, color = if (tx.isIncome) Ui.income else Ui.primary, maxLines = 1)
        if(onDelete != null) Text("×",Modifier.clickable(onClick=onDelete).padding(start=8.dp),fontSize=18.sp,color=Ui.expense)
    }
}

@Composable
private fun TransactionsScreen(
    transactions: List<FinanceTransaction>,
    query: String,
    onQuery: (String) -> Unit,
    selectedType: String,
    onType: (String) -> Unit,
    selectedDate: String,
    onDate: (String) -> Unit,
    income: Long,
    expense: Long,
    onOpen: (FinanceTransaction) -> Unit,
    onDelete: (FinanceTransaction) -> Unit,
) {
    Column(Modifier.fillMaxSize()) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp).height(44.dp).background(Ui.surface), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(44.dp), contentAlignment = Alignment.Center) { Text("⌕", fontSize = 24.sp, color = Ui.muted) }
            BasicTextField(query, onQuery, Modifier.weight(1f), singleLine = true, textStyle = TextStyle(fontSize = 13.sp, color = Ui.primary), decorationBox = { inner ->
                if (query.isEmpty()) Text("Search note, category, or account...", fontSize = 13.sp, color = Ui.muted)
                inner()
            })
        }
        Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(start = 16.dp, top = 10.dp, bottom = 4.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            listOf("This Month", "Last Month", "Last 3M", "This Year", "All Time").forEach { date ->
                FilterChip(date, selectedDate == date) { onDate(date) }
            }
        }
        Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp).background(Ui.surface)) {
            listOf("ALL", "INCOME", "EXPENSE", "TRANSFER").forEach { type ->
                Column(
                    Modifier.weight(1f)
                        .height(48.dp)
                        .background(if (type == selectedType) Ui.surfaceSubtle else Ui.surface)
                        .clickable { onType(type) },
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Box(Modifier.weight(1f).fillMaxWidth(), contentAlignment = Alignment.Center) {
                        Text(type, fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = .4.sp, color = if (type == selectedType) Ui.primary else Ui.muted, maxLines = 1, softWrap = false)
                    }
                    if (type == selectedType) Box(Modifier.fillMaxWidth().height(2.dp).background(Ui.accent))
                }
            }
        }
        Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            Text("${transactions.size} ${if (transactions.size == 1) "TRANSACTION" else "TRANSACTIONS"}", fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = .8.sp, color = Ui.muted)
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                if (income > 0) Text("+${formatRupees(income)}", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = Ui.income)
                if (expense > 0) Text("−${formatRupees(expense)}", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = Ui.expense)
            }
        }
        Hairline(Ui.borderLight)
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp)) {
            Column(Modifier.fillMaxWidth().background(Ui.surface)) {
                if (transactions.isEmpty()) {
                    Column(Modifier.fillMaxWidth().padding(40.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                        Text("▤", fontSize = 32.sp, color = Ui.muted)
                        Spacer(Modifier.height(10.dp))
                        Text("No matching transactions", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = Ui.primary)
                        Text("Try adjusting your search query, type filters, or date range.", fontSize = 11.sp, color = Ui.muted)
                    }
                } else transactions.forEachIndexed { i, tx ->
                    TransactionRow(tx,onClick={onOpen(tx)},onDelete={onDelete(tx)})
                    if (i != transactions.lastIndex) Hairline(Ui.borderLight)
                }
            }
            Spacer(Modifier.height(32.dp))
        }
    }
}

@Composable
private fun FilterChip(label: String, selected: Boolean, onClick: () -> Unit) {
    Box(Modifier.height(40.dp).background(if (selected) Ui.charcoal else Ui.surfaceSubtle).clickable(onClick = onClick).padding(horizontal = 12.dp), contentAlignment = Alignment.Center) {
        Surface(color = Color.Transparent, shape = RoundedCornerShape(0.dp), border = BorderStroke(1.dp, if (selected) Ui.charcoal else Ui.border)) {
            Box(Modifier.height(38.dp).padding(horizontal = 12.dp), contentAlignment = Alignment.Center) {
                Text(label, fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = .5.sp, color = if (selected) Ui.surface else Ui.secondary)
            }
        }
    }
}

@Composable
private fun AccountsScreen(accounts: List<FinanceAccount>, balance: Long, onEdit:(FinanceAccount)->Unit, onDelete: (String) -> Unit) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp)) {
        Column(Modifier.fillMaxWidth().background(Ui.surface).padding(20.dp)) {
            Text("COMBINED PORTFOLIO", fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.1.sp, color = Ui.muted)
            Spacer(Modifier.height(6.dp))
            Text(formatRupees(balance), fontSize = 30.sp, fontWeight = FontWeight.Bold, letterSpacing = (-.6).sp, color = Ui.primary)
            Text("Across ${accounts.size} active ${if (accounts.size == 1) "account" else "accounts"}", fontSize = 11.sp, color = Ui.secondary)
        }
        Row(Modifier.fillMaxWidth().padding(top = 16.dp, bottom = 10.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            Text("ALL ACCOUNTS", fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.1.sp, color = Ui.muted)
            Text("+ Add New", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = Ui.accent)
        }
        accounts.forEach { account ->
            Box(Modifier.clickable { onEdit(account) }) { AccountCard(account) }
            if (account.transactionCount == 0 && accounts.size > 1) Text("REMOVE ACCOUNT", Modifier.align(Alignment.End).clickable { onDelete(account.id) }.padding(bottom=8.dp), fontSize=9.sp, fontWeight=FontWeight.Bold, color=Ui.expense)
        }
        Spacer(Modifier.height(24.dp))
    }
}

@Composable
private fun AccountCard(account: FinanceAccount) {
    Column(Modifier.fillMaxWidth().background(Ui.surface).padding(16.dp)) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(12.dp).background(account.color))
                Spacer(Modifier.width(10.dp))
                Column {
                    Text(account.name, fontSize = 16.sp, fontWeight = FontWeight.Bold, color = Ui.primary)
                    Text("${account.kind.uppercase()} · ${account.transactionCount} TXS", fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = .8.sp, color = Ui.muted)
                }
            }
            Text("›", fontSize = 18.sp, color = Ui.muted)
        }
        Spacer(Modifier.height(14.dp))
        Hairline(Ui.borderLight)
        Row(Modifier.fillMaxWidth().padding(top = 12.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.Bottom) {
            Column {
                Text("CURRENT BALANCE", fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = .9.sp, color = Ui.muted)
                Text(formatRupees(account.currentPaise), fontSize = 20.sp, fontWeight = FontWeight.Bold, letterSpacing = (-.4).sp, color = Ui.primary)
            }
            Column(horizontalAlignment = Alignment.End) {
                Text("OPENING", fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = .8.sp, color = Ui.muted)
                Text(formatRupees(account.openingPaise), fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = Ui.secondary)
            }
        }
    }
    Spacer(Modifier.height(12.dp))
}

@Composable
private fun NumCrunchDrawer(screen: Screen, onSelect: (Screen) -> Unit) {
    Column(Modifier.fillMaxSize().background(Ui.background)) {
        Column(Modifier.fillMaxWidth().background(Ui.surface).padding(start = 20.dp, top = 32.dp, end = 20.dp, bottom = 20.dp)) {
            Box(Modifier.size(44.dp).background(Ui.accent), contentAlignment = Alignment.Center) {
                Text("N", fontSize = 22.sp, fontWeight = FontWeight.ExtraBold, color = Ui.surface)
            }
            Spacer(Modifier.height(10.dp))
            Text("NUM CRUNCH", fontSize = 16.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = (-.4).sp, color = Ui.primary)
            Text("OFFLINE PERSONAL TRACKER", fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.1.sp, color = Ui.muted)
        }
        Hairline()
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 12.dp, vertical = 16.dp)) {
            Text("NAVIGATION", Modifier.padding(start = 8.dp, bottom = 8.dp), fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.2.sp, color = Ui.muted)
            Screen.entries.forEach { item ->
                Row(
                    Modifier.fillMaxWidth().padding(bottom = 3.dp).background(if (item == screen) Ui.surface else Ui.background).clickable { onSelect(item) }.padding(10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Box(Modifier.size(28.dp).background(if (item == screen) Ui.charcoal else Ui.background), contentAlignment = Alignment.Center) {
                        Text(item.title.take(1), fontSize = 14.sp, fontWeight = FontWeight.Bold, color = if (item == screen) Ui.surface else Ui.secondary)
                    }
                    Spacer(Modifier.width(10.dp))
                    Text(item.drawerName(), Modifier.weight(1f), fontSize = 14.sp, fontWeight = if (item == screen) FontWeight.Bold else FontWeight.SemiBold, color = if (item == screen) Ui.primary else Ui.secondary)
                    if (item == screen) Box(Modifier.width(4.dp).height(16.dp).background(Ui.accent))
                }
            }
        }
        Column(Modifier.fillMaxWidth().background(Ui.surface).padding(16.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(6.dp).background(Color(0xFF10B981)))
                Spacer(Modifier.width(6.dp))
                Text("OFFLINE · LOCAL DATA", fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = .6.sp, color = Ui.income)
            }
            Text("Personal Finance Tracker V1", fontSize = 10.sp, color = Ui.muted)
        }
    }
}

private fun Screen.drawerName(): String = when (this) {
    Screen.Reports -> "Reports & PDF"
    Screen.Backup -> "Backup & Restore"
    Screen.Settings -> "PIN & Security"
    else -> title.lowercase().replaceFirstChar { it.uppercase() }
}

@Composable
private fun MigrationPlaceholder(screen: Screen) {
    Column(Modifier.fillMaxSize().padding(16.dp)) {
        Text(screen.subtitle, fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.1.sp, color = Ui.muted)
        Spacer(Modifier.height(8.dp))
        Text(screen.title, fontSize = 20.sp, fontWeight = FontWeight.Bold, color = Ui.primary)
        Spacer(Modifier.height(20.dp))
        Text("This section is being ported to the KMP app.", fontSize = 13.sp, color = Ui.secondary)
    }
}

@Composable
private fun BackupScreen(onBackup:()->Unit) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),verticalArrangement=Arrangement.spacedBy(12.dp)) {
        Column(Modifier.fillMaxWidth().background(Ui.surface).padding(18.dp)) { Text("LOCAL DATABASE BACKUP",fontSize=10.sp,fontWeight=FontWeight.Bold,letterSpacing=1.sp,color=Ui.muted); Spacer(Modifier.height(8.dp)); Text("Create a copy of your NumCrunch data stored on this device.",fontSize=13.sp,color=Ui.secondary) }
        FormAction("CREATE BACKUP") { onBackup() }
        Text("Backups are saved in the app’s private storage. Copy the file to a safe location before uninstalling the app.",fontSize=11.sp,color=Ui.muted)
    }
}

@Composable
private fun SettingsScreen(store:FinanceStore,session:CloudSession,syncMessage:String,onSync:()->Unit,onResolve:(SyncConflictRecord,Boolean)->Unit,onSignOut:()->Unit,onLock:()->Unit) {
    var pin by remember { mutableStateOf("") }; var confirm by remember { mutableStateOf("") }; var current by remember { mutableStateOf("") }; var hasPin by remember { mutableStateOf(false) }; var status by remember { mutableStateOf("") }; var pending by remember { mutableStateOf(0L) }; var conflicts by remember { mutableStateOf(emptyList<SyncConflictRecord>()) }; val scope=rememberCoroutineScope()
    LaunchedEffect(Unit) { hasPin=store.setting("pin_hash")!=null }
    LaunchedEffect(syncMessage) { pending=store.pendingCount();conflicts=store.syncConflicts() }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),verticalArrangement=Arrangement.spacedBy(12.dp)) {
        Column(Modifier.fillMaxWidth().background(Ui.surface).padding(16.dp)) {
            Text("PIN LOCK",fontSize=10.sp,fontWeight=FontWeight.Bold,letterSpacing=1.sp,color=Ui.muted); Spacer(Modifier.height(6.dp)); Text(if(hasPin) "A security PIN protects the app when it opens." else "Set a 4-digit PIN to protect the app on this device.",fontSize=12.sp,color=Ui.secondary)
            if(hasPin) { Text("CURRENT PIN",fontSize=9.sp,fontWeight=FontWeight.Bold,color=Ui.muted); PinCodeInput(current,{current=it}) }
            Text(if(hasPin) "NEW PIN" else "4-DIGIT PIN",fontSize=9.sp,fontWeight=FontWeight.Bold,color=Ui.muted); PinCodeInput(pin,{pin=it})
            Text("CONFIRM PIN",fontSize=9.sp,fontWeight=FontWeight.Bold,color=Ui.muted); PinCodeInput(confirm,{confirm=it})
            if(status.isNotBlank()) Text(status,fontSize=11.sp,color=Ui.income)
            FormAction(if(hasPin) "UPDATE PIN" else "SET PIN") { scope.launch { try { if(hasPin && !checkStoredPin(store,current)) error("Current PIN is incorrect."); if(pin.length!=4 || pin!=confirm) error("Enter matching 4-digit PINs."); val salt=generateSecurePinSalt(); store.setSetting("pin_salt",salt); store.setSetting("pin_hash",securePinHash(pin,salt)); hasPin=true; pin="";confirm="";current="";status="PIN saved on this device." } catch(e:Exception) { status=e.message ?: "Could not save PIN." } } }
        }
        if(hasPin) { FormAction("LOCK NOW") { onLock() }; TextButton(onClick={scope.launch { try { if(checkStoredPin(store,current)) { store.setSetting("pin_hash",null);store.setSetting("pin_salt",null);hasPin=false;status="PIN removed." } else status="Current PIN is incorrect." } catch(e:Exception) { status=e.message ?: "Could not remove PIN." } } }) { Text("Remove PIN",color=Ui.expense) } }
        Column(Modifier.fillMaxWidth().background(Ui.surface).padding(16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)) {
            Text("CLOUD ACCOUNT",fontSize=10.sp,fontWeight=FontWeight.Bold,letterSpacing=1.sp,color=Ui.muted)
            Text(session.user.displayName ?: session.user.email,fontSize=15.sp,fontWeight=FontWeight.SemiBold,color=Ui.primary)
            if(session.user.displayName!=null) Text(session.user.email,fontSize=12.sp,color=Ui.secondary)
            Text(syncMessage.ifBlank { "Data is saved on this device until sync runs." },fontSize=12.sp,color=if(syncMessage.contains("fail",true)) Ui.expense else Ui.secondary)
            Text("$pending changes waiting · ${conflicts.size} conflicts",fontSize=11.sp,color=Ui.muted)
            FormAction("SYNC NOW") { onSync() }
            conflicts.forEach { conflict ->
                Column(Modifier.fillMaxWidth().background(Ui.background).padding(10.dp),verticalArrangement=Arrangement.spacedBy(6.dp)) {
                    Text("${conflict.entity.uppercase()} conflict",fontWeight=FontWeight.Bold,fontSize=12.sp,color=Ui.primary)
                    Text("This record changed on another device. Choose which version to keep.",fontSize=11.sp,color=Ui.secondary)
                    Row(horizontalArrangement=Arrangement.spacedBy(8.dp)) {
                        Box(Modifier.weight(1f).background(Ui.surface).clickable { onResolve(conflict,false) }.padding(10.dp),contentAlignment=Alignment.Center) { Text("KEEP THIS DEVICE",fontSize=9.sp,fontWeight=FontWeight.Bold,color=Ui.primary) }
                        Box(Modifier.weight(1f).background(Ui.charcoal).clickable { onResolve(conflict,true) }.padding(10.dp),contentAlignment=Alignment.Center) { Text("USE CLOUD",fontSize=9.sp,fontWeight=FontWeight.Bold,color=Ui.surface) }
                    }
                }
            }
            TextButton(onClick=onSignOut) { Text("SIGN OUT",color=Ui.expense) }
        }
    }
}

@Composable
private fun CloudSignInScreen(onAuthenticate:suspend (Boolean,String,String,String)->CloudSession) {
    var register by remember { mutableStateOf(false) }; var name by remember { mutableStateOf("") }; var email by remember { mutableStateOf("") }; var password by remember { mutableStateOf("") }; var busy by remember { mutableStateOf(false) }; var error by remember { mutableStateOf("") }; val scope=rememberCoroutineScope()
    Column(Modifier.fillMaxSize().background(Ui.background).statusBarsPadding().navigationBarsPadding().verticalScroll(rememberScrollState()).padding(22.dp),verticalArrangement=Arrangement.Center) {
        Text("NUM CRUNCH",fontSize=12.sp,fontWeight=FontWeight.Bold,letterSpacing=1.6.sp,color=Ui.muted)
        Spacer(Modifier.height(12.dp));Text(if(register) "Create your account" else "Sign in to sync",fontSize=24.sp,fontWeight=FontWeight.Bold,color=Ui.primary)
        Spacer(Modifier.height(6.dp));Text("Your finance data stays on this device and syncs securely across your devices.",fontSize=13.sp,color=Ui.secondary)
        Spacer(Modifier.height(20.dp))
        Column(Modifier.fillMaxWidth().background(Ui.surface).padding(16.dp),verticalArrangement=Arrangement.spacedBy(10.dp)) {
            if(register) OutlinedTextField(name,{name=it},Modifier.fillMaxWidth(),label={Text("Name")},singleLine=true)
            OutlinedTextField(email,{email=it},Modifier.fillMaxWidth(),label={Text("Email")},singleLine=true,keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Email))
            OutlinedTextField(password,{password=it},Modifier.fillMaxWidth(),label={Text("Password")},singleLine=true,visualTransformation=androidx.compose.ui.text.input.PasswordVisualTransformation(),keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Password))
            if(error.isNotBlank()) Text(error,fontSize=12.sp,color=Ui.expense)
            FormAction(if(busy) "PLEASE WAIT…" else if(register) "CREATE ACCOUNT" else "SIGN IN") {
                if(!busy) scope.launch { busy=true;error="";try { onAuthenticate(register,name,email,password) } catch(e:Exception) { error=e.message ?: "Could not sign in. Check your connection and try again." } finally { busy=false } }
            }
            TextButton(onClick={register=!register;error=""}) { Text(if(register) "I already have an account" else "Create an account",color=Ui.accent) }
        }
    }
}

@Composable
private fun PinUnlockScreen(store:FinanceStore,onUnlocked:()->Unit) {
    var pin by remember { mutableStateOf("") }; var error by remember { mutableStateOf("") }; val scope=rememberCoroutineScope()
    Column(Modifier.fillMaxSize().background(Ui.background).padding(24.dp),verticalArrangement=Arrangement.Center,horizontalAlignment=Alignment.CenterHorizontally) {
        Text("NUM CRUNCH",fontSize=20.sp,fontWeight=FontWeight.ExtraBold,color=Ui.primary); Spacer(Modifier.height(18.dp)); Text("Enter your security PIN",fontSize=14.sp,color=Ui.secondary); Spacer(Modifier.height(12.dp)); PinCodeInput(pin,{pin=it}); if(error.isNotBlank()) Text(error,color=Ui.expense,fontSize=12.sp); Spacer(Modifier.height(12.dp)); FormAction("UNLOCK") { scope.launch { if(checkStoredPin(store,pin)) onUnlocked() else error="Incorrect PIN." } }
    }
}

private suspend fun checkStoredPin(store:FinanceStore,pin:String):Boolean { val salt=store.setting("pin_salt") ?: return false; val hash=store.setting("pin_hash") ?: return false; return securePinHash(pin,salt)==hash }

@Composable
private fun PinCodeInput(value:String,onValueChange:(String)->Unit) {
    val requesters=remember { List(4) { FocusRequester() } }
    Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(10.dp),verticalAlignment=Alignment.CenterVertically) {
        repeat(4) { index ->
            val digit=value.getOrNull(index)?.toString().orEmpty()
            val active=index==value.length && value.length<4
            BasicTextField(
                value=digit,
                onValueChange={ input ->
                    val digits=input.filter(Char::isDigit)
                    if(digits.length>1) { val next=(value.take(index)+digits).take(4);onValueChange(next);requesters[(index+digits.length).coerceAtMost(3)].requestFocus() }
                    else if(digits.isNotEmpty()) { val next=value.take(index)+digits+value.drop(index+1);onValueChange(next.take(4));if(index<3) requesters[index+1].requestFocus() }
                    else if(digit.isNotEmpty()) onValueChange(value.take(index)+value.drop(index+1))
                },
                modifier=Modifier.weight(1f).height(56.dp).focusRequester(requesters[index]).onPreviewKeyEvent { event ->
                    if(event.type==KeyEventType.KeyDown && event.key==Key.Backspace && digit.isEmpty() && index>0) { onValueChange(value.take(index-1));requesters[index-1].requestFocus();true } else false
                },
                singleLine=true,
                textStyle=TextStyle(color=Ui.primary,fontSize=20.sp,fontWeight=FontWeight.Bold,textAlign=androidx.compose.ui.text.style.TextAlign.Center),
                keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Number,imeAction=if(index==3) ImeAction.Done else ImeAction.Next),
                keyboardActions=KeyboardActions(onNext={if(index<3) requesters[index+1].requestFocus()}),
                visualTransformation=androidx.compose.ui.text.input.PasswordVisualTransformation(),
                decorationBox={ inner ->
                    Surface(Modifier.fillMaxSize(),color=Ui.surface,shape=RoundedCornerShape(0.dp),border=BorderStroke(if(active) 2.dp else 1.dp,if(active) Ui.accent else Ui.border)) {
                        Box(contentAlignment=Alignment.Center) { inner() }
                    }
                },
            )
        }
    }
}

@Composable
private fun AddAccountScreen(account:FinanceAccount?,onCancel:()->Unit,onSave:(String?,String,String,Long)->Unit) {
    var name by remember(account?.id) { mutableStateOf(account?.name ?: "") }; var type by remember(account?.id) { mutableStateOf(account?.kind ?: "cash") }; var opening by remember(account?.id) { mutableStateOf(account?.openingPaise?.let { "${it/100}.${(it%100).toString().padStart(2,'0')}" } ?: "0") }; var error by remember { mutableStateOf<String?>(null) }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),verticalArrangement=Arrangement.spacedBy(12.dp)) {
        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween,verticalAlignment=Alignment.CenterVertically) { SquareButton("×",onCancel); Text(if(account==null) "NEW ACCOUNT" else "EDIT ACCOUNT",fontSize=14.sp,fontWeight=FontWeight.Bold); Box(Modifier.background(Ui.charcoal).clickable { val paise=opening.toDoubleOrNull()?.let { (it*100).toLong() }; if(name.isBlank()||paise==null) error="Enter an account name and a valid opening balance." else onSave(account?.id,name,type,paise) }.padding(12.dp)) { Text("SAVE",color=Ui.surface,fontSize=11.sp,fontWeight=FontWeight.Bold) } }
        error?.let { Text(it,color=Ui.expense,fontSize=12.sp) }
        FormSection("ACCOUNT NAME") { NumCrunchField(name,{name=it},"e.g. Main bank account") }
        FormSection("ACCOUNT TYPE") { Row(horizontalArrangement=Arrangement.spacedBy(4.dp)) { listOf("cash","bank","savings","credit","investment").forEach { FormChoice(it.uppercase(),type==it,Ui.accent) { type=it } } } }
        FormSection("OPENING BALANCE (₹)") { NumCrunchField(opening,{opening=it},"0.00",KeyboardType.Decimal) }
    }
}

@Composable
private fun CategoriesScreen(categories:List<FinanceCategory>,onSave:(String?,String,String,String)->Unit,onDelete:(String)->Unit) {
    var type by remember { mutableStateOf("expense") }; var name by remember { mutableStateOf("") }; var editing by remember { mutableStateOf<FinanceCategory?>(null) }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp)) {
        Row(Modifier.fillMaxWidth().background(Ui.surface).padding(4.dp)) { listOf("expense","income").forEach { value -> Box(Modifier.weight(1f).background(if(type==value) Ui.charcoal else Ui.surface).clickable { type=value }.padding(12.dp),contentAlignment=Alignment.Center) { Text("${value.uppercase()} CATEGORIES",fontSize=10.sp,fontWeight=FontWeight.Bold,color=if(type==value) Ui.surface else Ui.secondary) } } }
        Spacer(Modifier.height(12.dp))
        Column(Modifier.fillMaxWidth().background(Ui.surface).padding(12.dp)) {
            Row(verticalAlignment=Alignment.CenterVertically) { OutlinedTextField(name,{name=it},modifier=Modifier.weight(1f),placeholder={Text("New category")},singleLine=true,shape=RoundedCornerShape(0.dp)); Box(Modifier.padding(start=8.dp).background(Ui.charcoal).clickable { if(name.isNotBlank()) { onSave(null,name,type,if(type=="income") "#156542" else "#564CE0"); name="" } }.padding(12.dp)) { Text("ADD",fontSize=10.sp,fontWeight=FontWeight.Bold,color=Ui.surface) } }
        }
        Spacer(Modifier.height(10.dp))
        Column(Modifier.fillMaxWidth().background(Ui.surface)) {
            categories.filter { it.type==type }.forEachIndexed { index,cat ->
                Row(Modifier.fillMaxWidth().clickable { editing=cat }.padding(12.dp),verticalAlignment=Alignment.CenterVertically) {
                    Box(Modifier.size(10.dp).background(cat.color)); Spacer(Modifier.width(10.dp)); Column(Modifier.weight(1f)) { Text(cat.name,fontSize=14.sp,fontWeight=FontWeight.SemiBold,color=Ui.primary); Text(if(cat.system) "SYSTEM DEFAULT" else "CUSTOM CATEGORY",fontSize=9.sp,fontWeight=FontWeight.Bold,color=Ui.muted) }
                    if(!cat.system) Text("DELETE",Modifier.clickable { onDelete(cat.id) }.padding(6.dp),fontSize=9.sp,fontWeight=FontWeight.Bold,color=Ui.expense) else Text("EDIT",Modifier.clickable { editing=cat }.padding(6.dp),fontSize=9.sp,fontWeight=FontWeight.Bold,color=Ui.accent)
                }
                if(index<categories.filter { it.type==type }.lastIndex) Hairline(Ui.borderLight)
            }
        }
    }
    editing?.let { cat ->
        androidx.compose.material3.AlertDialog(onDismissRequest={editing=null},title={Text("Edit category")},text={OutlinedTextField(cat.name,{editing=cat.copy(name=it)},singleLine=true)},confirmButton={TextButton(onClick={onSave(cat.id,cat.name,cat.type,cat.color.toArgbHex());editing=null}) { Text("SAVE") }},dismissButton={TextButton(onClick={editing=null}) { Text("CANCEL") }})
    }
}

@Composable
private fun ReportsScreen(store:FinanceStore,preset:String,onPreset:(String)->Unit) {
    var summary by remember { mutableStateOf(SummaryRecord(0,0,0,0)) }; var expenses by remember { mutableStateOf(emptyList<BreakdownRecord>()) }; var incomes by remember { mutableStateOf(emptyList<BreakdownRecord>()) }
    val range=dateRange(preset)
    LaunchedEffect(preset) { summary=store.summary(range.first,range.second); expenses=store.breakdown(range.first,range.second,"expense"); incomes=store.breakdown(range.first,range.second,"income") }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp)) {
        Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(6.dp)) { listOf("This Month","Last Month","Last 3M","This Year","All Time").forEach { label -> FilterChip(label,preset==label) { onPreset(label) } } }
        Spacer(Modifier.height(12.dp))
        Column(Modifier.fillMaxWidth().background(Ui.charcoal).padding(18.dp)) { Text("FINANCIAL STATEMENT",fontSize=10.sp,fontWeight=FontWeight.Bold,letterSpacing=1.sp,color=Color.LightGray); Spacer(Modifier.height(6.dp)); Text("${range.first} — ${range.second}",fontSize=14.sp,color=Ui.surface) }
        Row(Modifier.fillMaxWidth().padding(vertical=10.dp).background(Ui.surface)) { ReportMetric("TOTAL INCOME",formatRupees(summary.income),Ui.income,Modifier.weight(1f)); ReportMetric("TOTAL EXPENSES",formatRupees(summary.expense),Ui.expense,Modifier.weight(1f)); }
        Row(Modifier.fillMaxWidth().background(Ui.surface)) { ReportMetric("NET SAVINGS",formatRupees(summary.income-summary.expense),if(summary.income>=summary.expense) Ui.income else Ui.expense,Modifier.weight(1f)); ReportMetric("TRANSFERS",formatRupees(summary.transfers),Ui.transfer,Modifier.weight(1f)); }
        Spacer(Modifier.height(14.dp)); BreakdownSection("SPENDING BY CATEGORY",expenses)
        Spacer(Modifier.height(14.dp)); BreakdownSection("INCOME BY CATEGORY",incomes)
        Spacer(Modifier.height(12.dp)); Text("${summary.count} transactions in this period",fontSize=11.sp,color=Ui.muted)
    }
}

@Composable private fun ReportMetric(label:String,value:String,color:Color,modifier:Modifier) { Column(modifier.padding(14.dp)) { Text(label,fontSize=9.sp,fontWeight=FontWeight.Bold,color=Ui.muted); Spacer(Modifier.height(4.dp)); Text(value,fontSize=14.sp,fontWeight=FontWeight.Bold,color=color,maxLines=1) } }
@Composable private fun BreakdownSection(title:String,items:List<BreakdownRecord>) { Column(Modifier.fillMaxWidth().background(Ui.surface).padding(14.dp)) { Text(title,fontSize=10.sp,fontWeight=FontWeight.Bold,letterSpacing=.8.sp,color=Ui.muted); Spacer(Modifier.height(8.dp)); if(items.isEmpty()) Text("No data in this period",fontSize=12.sp,color=Ui.secondary) else items.forEach { item -> Row(Modifier.fillMaxWidth().padding(vertical=6.dp),horizontalArrangement=Arrangement.SpaceBetween) { Text(item.name,fontSize=12.sp,color=Ui.primary); Text(formatRupees(item.total),fontSize=12.sp,fontWeight=FontWeight.Bold,color=Ui.primary) } } } }

@Composable
private fun AddTransactionScreen(
    smsParser: ((String, String) -> ParsedSmsTransaction?)?,
    smsDraft:SmsCandidate?,
    initialIncome: Boolean,
    initialTransaction: FinanceTransaction?,
    accounts: List<FinanceAccount>,
    categories: List<FinanceCategory>,
    onCreateCategory: suspend (String,String)->Unit,
    onSaveTransaction: suspend (String, String, String?, String?, String, Long, String, String?, Int?) -> Unit,
    onCancel: () -> Unit,
    onSaved: () -> Unit,
) {
    var title by remember(initialTransaction?.id,smsDraft?.id) { mutableStateOf(initialTransaction?.title ?: smsDraft?.merchant.orEmpty()) }
    var categoryId by remember(initialTransaction?.id,smsDraft?.id) { mutableStateOf(initialTransaction?.categoryId ?: smsDraft?.let { suggestedSmsCategory(it,categories) }) }
    var amount by remember(initialTransaction?.id,smsDraft?.id) { mutableStateOf(initialTransaction?.amountPaise?.let { "${it/100}.${(it%100).toString().padStart(2,'0')}" } ?: smsDraft?.amountPaise?.let { "${it/100}.${(it%100).toString().padStart(2,'0')}" }.orEmpty()) }
    var type by remember(initialTransaction?.id,smsDraft?.id) { mutableStateOf(initialTransaction?.type ?: smsDraft?.let { if(it.isIncome) "income" else "expense" } ?: if (initialIncome) "income" else "expense") }
    var accountId by remember(initialTransaction?.id,smsDraft?.id) { mutableStateOf(initialTransaction?.accountId ?: smsDraft?.let { suggestedSmsAccount(it,accounts) } ?: accounts.firstOrNull()?.id.orEmpty()) }
    var toAccountId by remember(initialTransaction?.id) { mutableStateOf(accounts.getOrNull(1)?.id) }
    var date by remember(initialTransaction?.id,smsDraft?.id) { mutableStateOf(initialTransaction?.date ?: smsDraft?.date ?: todayDate()) }
    var smsComment by remember(smsDraft?.id) { mutableStateOf("") }
    var purpose by remember { mutableStateOf("myself") }
    var people by remember { mutableStateOf("2") }
    var error by remember { mutableStateOf<String?>(null) }
    var showSmsImport by remember { mutableStateOf(false) }
    var showCategoryDialog by remember { mutableStateOf(false) }
    var customCategoryName by remember { mutableStateOf("") }
    var smsSender by remember { mutableStateOf("") }
    var smsBody by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    val selectedCategories = categories.filter { it.type == type }
    Column(Modifier.fillMaxSize().background(Ui.background)) {
        Row(Modifier.fillMaxWidth().height(60.dp).padding(horizontal = 16.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            SquareButton("×", onCancel)
            Text(if(initialTransaction==null) "RECORD TRANSACTION" else "EDIT TRANSACTION", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = Ui.primary, maxLines = 1)
            Box(Modifier.height(36.dp).background(Ui.charcoal).clickable {
                val paise = amount.toDoubleOrNull()?.let { (it * 100).toLong() }
                if (accountId.isBlank() || paise == null || paise <= 0) error = "Choose an account and enter a valid amount."
                else scope.launch {
                    try { val note=if(smsDraft!=null && smsComment.isNotBlank()) "${title.trim()} · ${smsComment.trim()}" else title.trim();onSaveTransaction(type,accountId,toAccountId,categoryId,note,paise,date,purpose,people.toIntOrNull()); onSaved() }
                    catch (e: Exception) { error = e.message ?: "Could not save transaction." }
                }
            }.padding(horizontal = 14.dp), contentAlignment = Alignment.Center) {
                Text("SAVE", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = Ui.surface)
            }
        }
        Hairline()
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            if (error != null) Text(error!!, color = Ui.expense, fontSize = 12.sp)
            if(smsDraft!=null) Text("Review the detected details, choose another account or category if needed, and add a comment before saving.",fontSize=12.sp,color=Ui.secondary)
            TransactionTypeSelector(type) { type=it; categoryId=null }
            FormSection("AMOUNT (₹)") {
                Row(verticalAlignment=Alignment.CenterVertically) {
                    Text("₹",fontSize=34.sp,fontWeight=FontWeight.Medium,color=Ui.primary)
                    Spacer(Modifier.width(8.dp))
                    BasicTextField(
                        value=amount,
                        onValueChange={amount=it.filter { ch -> ch.isDigit() || ch=='.' }.take(12)},
                        singleLine=true,
                        keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Decimal),
                        textStyle=TextStyle(fontSize=34.sp,fontWeight=FontWeight.Medium,color=Ui.primary),
                        cursorBrush=SolidColor(Ui.accent),
                        decorationBox={ inner -> Box { if(amount.isEmpty()) Text("0.00",fontSize=34.sp,color=Ui.muted); inner() } },
                        modifier=Modifier.fillMaxWidth(),
                    )
                }
            }
            FormSection(if(type=="transfer") "FROM ACCOUNT" else "ACCOUNT") {
                AccountChipList(accounts,accountId) { accountId=it }
            }
            if(type=="transfer") FormSection("TO ACCOUNT") { ChoiceList(accounts.filter { it.id!=accountId }.map { it.id to it.name },toAccountId.orEmpty()) { toAccountId=it } }
            if(type!="transfer") FormSection("CATEGORY", headerAction="+ Custom Category", onHeaderAction={ customCategoryName="";showCategoryDialog=true }) {
                CategoryGrid(selectedCategories,categoryId) { categoryId=it }
                Spacer(Modifier.height(8.dp))
                Row { FormChoice("UNCATEGORIZED",categoryId.isNullOrBlank(),Ui.accent) { categoryId=null } }
            }
            if(type=="expense") FormSection("EXPENSE PURPOSE") {
                SegmentedSelection(listOf("Myself" to "myself","Others" to "others","Shared" to "shared"),purpose) { purpose=it }
                if(purpose=="shared") NumCrunchField(people,{people=it},"Number of people",KeyboardType.Number)
            }
            FormSection("DATE (YYYY-MM-DD)") {
                Row(horizontalArrangement=Arrangement.spacedBy(8.dp),verticalAlignment=Alignment.CenterVertically) {
                    Box(Modifier.weight(1f)) { NumCrunchField(date,{date=it},todayDate()) }
                    FormAction("TODAY",Modifier.width(76.dp)) { date=todayDate() }
                }
            }
            FormSection(if(smsDraft!=null) "MERCHANT / DESCRIPTION" else "DESCRIPTION / NOTE") { NumCrunchField(title, { title = it }, if(smsDraft!=null) "Detected merchant" else "e.g. Groceries, monthly salary") }
            if(smsDraft!=null) FormSection("COMMENT (OPTIONAL)") { NumCrunchField(smsComment,{smsComment=it},"Add your comment") }
            if (smsParser != null) {
                TextButton(onClick = { showSmsImport = !showSmsImport }) { Text(if (showSmsImport) "Hide bank SMS import" else "Fill from bank SMS", color = Ui.accent) }
                if (showSmsImport) {
                    FormSection("BANK SMS SENDER") { NumCrunchField(smsSender, { smsSender = it }, "e.g. VM-HDFCBK") }
                    FormSection("PASTE TRANSACTION SMS") { NumCrunchField(smsBody, { smsBody = it }, "Paste bank transaction message", multiline = true) }
                    TextButton(onClick={smsSender="HDFCBK";smsBody="Rs. 250.00 has been debited from your HDFC Bank account XX1234 at TEST STORE on 18-Jun-2025. Available balance: Rs. 5,000.00."}) { Text("Load sample HDFC expense SMS",color=Ui.accent) }
                    FormAction("PARSE SMS AND REVIEW") {
                        val parsed = smsParser(smsSender, smsBody)
                        if (parsed == null) error = "Could not parse this message as an INR income or expense."
                        else {
                            title = parsed.merchant.ifBlank { parsed.bankName }
                            type = if (parsed.isIncome) "income" else "expense"
                            categoryId = categories.firstOrNull { it.type == type && (it.name.contains("Other",true) || it.name.contains("General",true)) }?.id
                            amount = "${parsed.amountPaise / 100}.${(parsed.amountPaise % 100).toString().padStart(2, '0')}"
                            error = null
                        }
                    }
                }
            }
            Spacer(Modifier.height(20.dp))
        }
        if(showCategoryDialog) androidx.compose.material3.AlertDialog(
            onDismissRequest={showCategoryDialog=false},
            title={Text("Create category")},
            text={OutlinedTextField(customCategoryName,{customCategoryName=it},singleLine=true,placeholder={Text("Category name")})},
            confirmButton={TextButton(onClick={
                val name=customCategoryName.trim()
                if(name.isNotEmpty()) scope.launch { runCatching { onCreateCategory(name,type) }.onFailure { error=it.message ?: "Could not create category." };showCategoryDialog=false }
            }) { Text("ADD") }},
            dismissButton={TextButton(onClick={showCategoryDialog=false}) { Text("CANCEL") }},
        )
    }
}

@Composable
private fun ChoiceList(options: List<Pair<String,String>>,selected: String,allowEmpty: Boolean=false,onSelect: (String)->Unit) {
    Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(6.dp)) {
        if(allowEmpty) FormChoice("UNCATEGORIZED",selected.isBlank(),Ui.accent) { onSelect("") }
        options.forEach { (id,label) -> FormChoice(label,selected==id,Ui.accent) { onSelect(id) } }
    }
}

@Composable
private fun TransactionTypeSelector(selected:String,onSelect:(String)->Unit) {
    Surface(Modifier.fillMaxWidth(),color=Ui.surfaceSubtle,shape=RoundedCornerShape(0.dp),border=BorderStroke(1.dp,Ui.border)) {
        Row(Modifier.padding(4.dp)) {
            listOf("expense" to Ui.expense,"income" to Ui.income,"transfer" to Ui.transfer).forEach { (type,color) ->
                val active=selected==type
                Box(Modifier.weight(1f).height(48.dp).then(if(active) Modifier.background(Ui.surface).clickable { onSelect(type) } else Modifier.clickable { onSelect(type) }),contentAlignment=Alignment.Center) {
                    if(active) Surface(Modifier.fillMaxSize(),color=Ui.surface,shape=RoundedCornerShape(0.dp),border=BorderStroke(1.dp,Ui.border)) {}
                    Text(type.uppercase(),fontSize=11.sp,fontWeight=if(active) FontWeight.SemiBold else FontWeight.Normal,color=if(active) color else Ui.secondary)
                }
            }
        }
    }
}

@Composable
private fun AccountChipList(accounts:List<FinanceAccount>,selected:String,onSelect:(String)->Unit) {
    Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(8.dp)) {
        accounts.forEach { account ->
            val active=account.id==selected
            Row(Modifier.height(42.dp).background(if(active) Ui.charcoal else Ui.surface).clickable { onSelect(account.id) }.padding(horizontal=12.dp),verticalAlignment=Alignment.CenterVertically) {
                Surface(color=account.color,shape=RoundedCornerShape(0.dp),modifier=Modifier.size(8.dp)) {}
                Spacer(Modifier.width(6.dp))
                Text("${account.name} (${formatRupees(account.currentPaise)})",fontSize=12.sp,color=if(active) Ui.surface else Ui.primary,maxLines=1)
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun CategoryGrid(categories:List<FinanceCategory>,selected:String?,onSelect:(String)->Unit) {
    FlowRow(horizontalArrangement=Arrangement.spacedBy(6.dp),verticalArrangement=Arrangement.spacedBy(6.dp)) {
        categories.forEach { category ->
            val active=category.id==selected
            Row(Modifier.background(if(active) category.color.copy(alpha=.13f) else Ui.surfaceSubtle).clickable { onSelect(category.id) }.padding(horizontal=10.dp,vertical=9.dp),verticalAlignment=Alignment.CenterVertically) {
                Text(categoryGlyph(category.name),fontSize=12.sp,fontWeight=FontWeight.Bold,color=category.color)
                Spacer(Modifier.width(5.dp))
                Text(category.name,fontSize=11.sp,color=Ui.primary,maxLines=1)
            }
        }
    }
}

private fun categoryGlyph(name:String):String = when {
    name.contains("bill",true)||name.contains("utilit",true) -> "ϟ"
    name.contains("food",true)||name.contains("dining",true) -> "⌁"
    name.contains("entertain",true) -> "▤"
    name.contains("grocer",true) -> "▦"
    name.contains("health",true) -> "+"
    name.contains("hous",true)||name.contains("rent",true) -> "⌂"
    name.contains("shop",true) -> "▱"
    name.contains("transport",true)||name.contains("fuel",true) -> "▣"
    name.contains("invest",true) -> "▧"
    else -> "•••"
}

@Composable
private fun SegmentedSelection(options:List<Pair<String,String>>,selected:String,onSelect:(String)->Unit) {
    Row(Modifier.fillMaxWidth().background(Ui.surfaceSubtle).padding(2.dp)) {
        options.forEach { (label,value) ->
            val active=selected==value
            Box(Modifier.weight(1f).height(44.dp).background(if(active) Ui.charcoal else Color.Transparent).clickable { onSelect(value) },contentAlignment=Alignment.Center) {
                Text(label,fontSize=12.sp,fontWeight=if(active) FontWeight.SemiBold else FontWeight.Normal,color=if(active) Ui.surface else Ui.primary)
            }
        }
    }
}

private fun accountMatchesSms(account:FinanceAccount,candidate:SmsCandidate):Boolean =
    account.name.contains(candidate.bankName,true) || candidate.accountLastFour?.let { account.name.contains(it) }==true

private fun suggestedSmsAccount(candidate:SmsCandidate,accounts:List<FinanceAccount>):String =
    accounts.firstOrNull { accountMatchesSms(it,candidate) }?.id ?: accounts.firstOrNull()?.id.orEmpty()

private fun suggestedSmsCategory(candidate:SmsCandidate,categories:List<FinanceCategory>):String? {
    val type=if(candidate.isIncome) "income" else "expense"
    val merchant=candidate.merchant.lowercase()
    val keywords=when {
        candidate.isIncome -> listOf("salary","wage") to listOf("salary","wage")
        listOf("grocery","supermarket","mart","market","vegetable").any { it in merchant } -> listOf("grocer","market") to listOf("food & dining","dining","food")
        listOf("restaurant","cafe","coffee","food","swiggy","zomato").any { it in merchant } -> listOf("dining","food") to listOf("dining","food")
        listOf("electric","water","gas","internet","mobile","utility","bill").any { it in merchant } -> listOf("utilit","bill") to listOf("utilit","bill")
        listOf("fuel","petrol","diesel","uber","ola","metro","transit").any { it in merchant } -> listOf("transport","fuel") to listOf("transport","fuel")
        else -> emptyList<String>() to emptyList()
    }
    val group=categories.filter { it.type==type }
    val terms=if(keywords.first.isNotEmpty()) keywords.first else keywords.second
    return group.firstOrNull { category -> terms.any { term -> category.name.contains(term,true) } }?.id
        ?: group.firstOrNull { it.name.contains("other",true) || it.name.contains("general",true) }?.id
        ?: group.firstOrNull()?.id
}

@Composable
private fun FormSection(label: String, headerAction:String?=null, onHeaderAction:(()->Unit)?=null, content: @Composable () -> Unit) {
    Column(Modifier.fillMaxWidth().background(Ui.surface).padding(16.dp)) {
        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween,verticalAlignment=Alignment.CenterVertically) {
            Text(label, fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = .9.sp, color = Ui.muted)
            if(headerAction!=null) Text(headerAction,Modifier.clickable { onHeaderAction?.invoke() },fontSize=11.sp,fontWeight=FontWeight.Medium,color=Ui.accent)
        }
        Spacer(Modifier.height(8.dp))
        content()
    }
}

@Composable
private fun NumCrunchField(value: String, onValue: (String) -> Unit, placeholder: String, keyboard: KeyboardType = KeyboardType.Text, multiline: Boolean = false) {
    OutlinedTextField(
        value = value,
        onValueChange = onValue,
        placeholder = { Text(placeholder, fontSize = 13.sp, color = Ui.muted) },
        keyboardOptions = KeyboardOptions(keyboardType = keyboard),
        minLines = if (multiline) 3 else 1,
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(0.dp),
    )
}

@Composable
private fun FormChoice(label: String, selected: Boolean, color: Color, onClick: () -> Unit) {
    Surface(modifier=Modifier.wrapContentWidth().clickable(onClick=onClick),color=if(selected) color.copy(alpha=.1f) else Ui.surface,shape=RoundedCornerShape(0.dp),border=BorderStroke(1.dp,if(selected) color else Ui.border)) {
        Box(Modifier.padding(horizontal = 14.dp, vertical = 10.dp), contentAlignment = Alignment.Center) {
            Text(label, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = if (selected) color else Ui.secondary)
        }
    }
}

@Composable
private fun FormAction(label: String, modifier:Modifier=Modifier.fillMaxWidth(), onClick: () -> Unit) {
    Box(modifier.height(44.dp).background(Ui.charcoal).clickable(onClick = onClick), contentAlignment = Alignment.Center) {
        Text(label, fontSize = 11.sp, fontWeight = FontWeight.Bold, letterSpacing = .6.sp, color = Ui.surface)
    }
}

@Composable
private fun formatRupees(paise: Long): String {
    val rupees = paise / 100
    val cents = (paise % 100).toString().padStart(2, '0')
    val digits = rupees.toString()
    val grouped = buildString {
        digits.forEachIndexed { index, char ->
            if (index > 0 && (digits.length - index) % 3 == 0) append(',')
            append(char)
        }
    }
    return "₹$grouped.$cents"
}

@OptIn(kotlin.time.ExperimentalTime::class)
private fun todayDate(): String = dateFromEpochDay(kotlin.time.Clock.System.now().toEpochMilliseconds()/86_400_000L)

private fun dateRange(preset:String):Pair<String,String> {
    val today=todayDate(); val year=today.substring(0,4).toInt(); val month=today.substring(5,7).toInt()
    fun lastDay(y:Int,m:Int):Int = when(m) { 2 -> if(y%4==0&&(y%100!=0||y%400==0)) 29 else 28; 4,6,9,11 -> 30; else -> 31 }
    return when(preset) {
        "Last Month" -> { val m=if(month==1) 12 else month-1; val y=if(month==1) year-1 else year; val mm=m.toString().padStart(2,'0'); "${y}-${mm}-01" to "${y}-${mm}-${lastDay(y,m).toString().padStart(2,'0')}" }
        "Last 3M" -> { val total=year*12+month-1-2; val y=total/12; val m=total%12+1; val mm=m.toString().padStart(2,'0'); "${y}-${mm}-01" to today.substring(0,7)+"-${lastDay(year,month).toString().padStart(2,'0')}" }
        "This Year" -> "${year}-01-01" to "${year}-12-31"
        "All Time" -> "2000-01-01" to today
        else -> today.substring(0,7)+"-01" to today.substring(0,7)+"-${lastDay(year,month).toString().padStart(2,'0')}"
    }
}

private fun dateFromEpochDay(epochDays:Long):String {
    val z=epochDays+719468; val era=if(z>=0) z/146097 else (z-146096)/146097; val doe=z-era*146097; val yoe=(doe-doe/1460+doe/36524-doe/146096)/365; var year=yoe+era*400
    val doy=doe-(365*yoe+yoe/4-yoe/100); val mp=(5*doy+2)/153; val day=doy-(153*mp+2)/5+1; val month=mp+if(mp<10) 3 else -9; if(month<=2) year++
    return "${year}-${month.toString().padStart(2,'0')}-${day.toString().padStart(2,'0')}"
}

private fun colorFromHex(value:String):Color = runCatching { Color(value.removePrefix("#").toLong(16) or 0xFF000000) }.getOrDefault(Ui.accent)
private fun Color.toArgbHex():String {
    fun component(v:Float)= (v*255).toInt().coerceIn(0,255).toString(16).padStart(2,'0')
    return "#${component(red)}${component(green)}${component(blue)}".uppercase()
}
