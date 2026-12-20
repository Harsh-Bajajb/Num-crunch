package com.numcrunch.tracker.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.numcrunch.tracker.model.FinanceAccount
import com.numcrunch.tracker.model.FinanceCategory
import com.numcrunch.tracker.model.FinanceTransaction
import com.numcrunch.tracker.model.ParsedSmsTransaction
import com.numcrunch.tracker.model.SmsCandidate
import com.numcrunch.tracker.ui.components.ChoiceList
import com.numcrunch.tracker.ui.components.FormAction
import com.numcrunch.tracker.ui.components.FormChoice
import com.numcrunch.tracker.ui.components.FormSection
import com.numcrunch.tracker.ui.components.Hairline
import com.numcrunch.tracker.ui.components.NumCrunchField
import com.numcrunch.tracker.ui.components.SegmentedSelection
import com.numcrunch.tracker.ui.components.SquareButton
import com.numcrunch.tracker.ui.theme.Ui
import com.numcrunch.tracker.util.formatRupees
import com.numcrunch.tracker.util.suggestedSmsAccount
import com.numcrunch.tracker.util.suggestedSmsCategory
import com.numcrunch.tracker.util.todayDate
import kotlinx.coroutines.launch

@Composable
fun AddTransactionScreen(
    smsParser: ((String, String) -> ParsedSmsTransaction?)?,
    smsDraft: SmsCandidate?,
    initialIncome: Boolean,
    initialTransaction: FinanceTransaction?,
    accounts: List<FinanceAccount>,
    categories: List<FinanceCategory>,
    onCreateCategory: suspend (String, String) -> Unit,
    onSaveTransaction: suspend (String, String, String?, String?, String, Long, String, String?, Int?) -> Unit,
    onCancel: () -> Unit,
    onSaved: () -> Unit,
) {
    var title by remember(initialTransaction?.id, smsDraft?.id) {
        mutableStateOf(initialTransaction?.note.orEmpty().ifBlank { if (initialTransaction == null) smsDraft?.merchant.orEmpty() else "" })
    }
    var categoryId by remember(initialTransaction?.id, smsDraft?.id) {
        mutableStateOf(initialTransaction?.categoryId ?: smsDraft?.let { suggestedSmsCategory(it, categories) })
    }
    var amount by remember(initialTransaction?.id, smsDraft?.id) {
        mutableStateOf(
            initialTransaction?.amountPaise?.let { "${it / 100}.${(it % 100).toString().padStart(2, '0')}" }
                ?: smsDraft?.amountPaise?.let { "${it / 100}.${(it % 100).toString().padStart(2, '0')}" }.orEmpty()
        )
    }
    var type by remember(initialTransaction?.id, smsDraft?.id) {
        mutableStateOf(
            initialTransaction?.type
                ?: smsDraft?.let { if (it.isIncome) "income" else "expense" }
                ?: if (initialIncome) "income" else "expense"
        )
    }
    var accountId by remember(initialTransaction?.id, smsDraft?.id) {
        mutableStateOf(
            initialTransaction?.accountId
                ?: smsDraft?.let { suggestedSmsAccount(it, accounts) }
                ?: accounts.firstOrNull()?.id.orEmpty()
        )
    }
    var toAccountId by remember(initialTransaction?.id) { mutableStateOf(initialTransaction?.toAccountId ?: accounts.firstOrNull { it.id != initialTransaction?.accountId }?.id) }
    var date by remember(initialTransaction?.id, smsDraft?.id) {
        mutableStateOf(initialTransaction?.date ?: smsDraft?.date ?: todayDate())
    }
    var smsComment by remember(smsDraft?.id) { mutableStateOf("") }
    var purpose by remember(initialTransaction?.id) { mutableStateOf(initialTransaction?.purpose ?: "myself") }
    var people by remember(initialTransaction?.id) { mutableStateOf(initialTransaction?.peopleCount?.toString() ?: "2") }
    var error by remember { mutableStateOf<String?>(null) }
    var showSmsImport by remember { mutableStateOf(false) }
    var showCategoryDialog by remember { mutableStateOf(false) }
    var customCategoryName by remember { mutableStateOf("") }
    var smsSender by remember { mutableStateOf("") }
    var smsBody by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    val selectedCategories = categories.filter { it.type == type }

    Column(Modifier.fillMaxSize().background(Ui.background)) {
        Row(
            Modifier.fillMaxWidth().height(60.dp).padding(horizontal = 16.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            SquareButton("×", onCancel)
            Text(
                if (initialTransaction == null) "RECORD TRANSACTION" else "EDIT TRANSACTION",
                fontSize = 14.sp,
                fontWeight = FontWeight.Bold,
                color = Ui.primary,
                maxLines = 1,
            )
            Box(
                Modifier.height(36.dp).background(Ui.charcoal).clickable {
                    val paise = amount.toDoubleOrNull()?.let { (it * 100).toLong() }
                    if (accountId.isBlank() || paise == null || paise <= 0) {
                        error = "Choose an account and enter a valid amount."
                    } else {
                        scope.launch {
                            try {
                                val note = if (smsDraft != null && smsComment.isNotBlank()) {
                                    "${title.trim()} · ${smsComment.trim()}"
                                } else {
                                    title.trim()
                                }
                                onSaveTransaction(type, accountId, toAccountId, categoryId, note, paise, date, purpose, people.toIntOrNull())
                                onSaved()
                            } catch (e: Exception) {
                                error = e.message ?: "Could not save transaction."
                            }
                        }
                    }
                }.padding(horizontal = 14.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text("SAVE", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = Ui.surface)
            }
        }
        Hairline()
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            if (error != null) Text(error!!, color = Ui.expense, fontSize = 12.sp)
            if (smsDraft != null) {
                Text("Review the detected details, choose another account or category if needed, and add a comment before saving.", fontSize = 12.sp, color = Ui.secondary)
            }
            TransactionTypeSelector(type) { type = it; categoryId = null }
            FormSection("AMOUNT (₹)") {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("₹", fontSize = 34.sp, fontWeight = FontWeight.Medium, color = Ui.primary)
                    Spacer(Modifier.width(8.dp))
                    BasicTextField(
                        value = amount,
                        onValueChange = { amount = it.filter { ch -> ch.isDigit() || ch == '.' }.take(12) },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        textStyle = TextStyle(fontSize = 34.sp, fontWeight = FontWeight.Medium, color = Ui.primary),
                        cursorBrush = SolidColor(Ui.accent),
                        decorationBox = { inner -> Box { if (amount.isEmpty()) Text("0.00", fontSize = 34.sp, color = Ui.muted); inner() } },
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
            }
            FormSection(if (type == "transfer") "FROM ACCOUNT" else "ACCOUNT") {
                AccountChipList(accounts, accountId) { accountId = it }
            }
            if (type == "transfer") {
                FormSection("TO ACCOUNT") {
                    ChoiceList(accounts.filter { it.id != accountId }.map { it.id to it.name }, toAccountId.orEmpty()) { toAccountId = it }
                }
            }
            if (type != "transfer") {
                FormSection("CATEGORY", headerAction = "+ Custom Category", onHeaderAction = { customCategoryName = ""; showCategoryDialog = true }) {
                    CategoryGrid(selectedCategories, categoryId) { categoryId = it }
                    Spacer(Modifier.height(8.dp))
                    Row { FormChoice("UNCATEGORIZED", categoryId.isNullOrBlank(), Ui.accent) { categoryId = null } }
                }
            }
            if (type == "expense") {
                FormSection("EXPENSE PURPOSE") {
                    SegmentedSelection(listOf("Myself" to "myself", "Others" to "others", "Shared" to "shared"), purpose) { purpose = it }
                    if (purpose == "shared") NumCrunchField(people, { people = it }, "Number of people", KeyboardType.Number)
                }
            }
            FormSection("DATE (YYYY-MM-DD)") {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.weight(1f)) { NumCrunchField(date, { date = it }, todayDate()) }
                    FormAction("TODAY", Modifier.width(76.dp)) { date = todayDate() }
                }
            }
            FormSection(if (smsDraft != null) "MERCHANT / DESCRIPTION" else "DESCRIPTION / NOTE") {
                NumCrunchField(title, { title = it }, if (smsDraft != null) "Detected merchant" else "e.g. Groceries, monthly salary")
            }
            if (smsDraft != null) {
                FormSection("COMMENT (OPTIONAL)") { NumCrunchField(smsComment, { smsComment = it }, "Add your comment") }
            }
            if (smsParser != null) {
                TextButton(onClick = { showSmsImport = !showSmsImport }) {
                    Text(if (showSmsImport) "Hide bank SMS import" else "Fill from bank SMS", color = Ui.accent)
                }
                if (showSmsImport) {
                    FormSection("BANK SMS SENDER") { NumCrunchField(smsSender, { smsSender = it }, "e.g. VM-HDFCBK") }
                    FormSection("PASTE TRANSACTION SMS") { NumCrunchField(smsBody, { smsBody = it }, "Paste bank transaction message", multiline = true) }
                    TextButton(onClick = {
                        smsSender = "HDFCBK"
                        smsBody = "Rs. 250.00 has been debited from your HDFC Bank account XX1234 at TEST STORE on 18-Jun-2025. Available balance: Rs. 5,000.00."
                    }) { Text("Load sample HDFC expense SMS", color = Ui.accent) }
                    FormAction("PARSE SMS AND REVIEW") {
                        val parsed = smsParser(smsSender, smsBody)
                        if (parsed == null) {
                            error = "Could not parse this message as an INR income or expense."
                        } else {
                            title = parsed.merchant.ifBlank { parsed.bankName }
                            type = if (parsed.isIncome) "income" else "expense"
                            categoryId = categories.firstOrNull {
                                it.type == type && (it.name.contains("Other", true) || it.name.contains("General", true))
                            }?.id
                            amount = "${parsed.amountPaise / 100}.${(parsed.amountPaise % 100).toString().padStart(2, '0')}"
                            error = null
                        }
                    }
                }
            }
            Spacer(Modifier.height(20.dp))
        }
        if (showCategoryDialog) {
            AlertDialog(
                onDismissRequest = { showCategoryDialog = false },
                title = { Text("Create category") },
                text = { OutlinedTextField(customCategoryName, { customCategoryName = it }, singleLine = true, placeholder = { Text("Category name") }) },
                confirmButton = {
                    TextButton(onClick = {
                        val name = customCategoryName.trim()
                        if (name.isNotEmpty()) {
                            scope.launch {
                                runCatching { onCreateCategory(name, type) }
                                    .onFailure { error = it.message ?: "Could not create category." }
                                showCategoryDialog = false
                            }
                        }
                    }) { Text("ADD") }
                },
                dismissButton = { TextButton(onClick = { showCategoryDialog = false }) { Text("CANCEL") } },
            )
        }
    }
}

@Composable
private fun TransactionTypeSelector(selected: String, onSelect: (String) -> Unit) {
    Surface(Modifier.fillMaxWidth(), color = Ui.surfaceSubtle, shape = RoundedCornerShape(0.dp), border = BorderStroke(1.dp, Ui.border)) {
        Row(Modifier.padding(4.dp)) {
            listOf("expense" to Ui.expense, "income" to Ui.income, "transfer" to Ui.transfer).forEach { (type, color) ->
                val active = selected == type
                Box(
                    Modifier.weight(1f).height(48.dp)
                        .then(if (active) Modifier.background(Ui.surface).clickable { onSelect(type) } else Modifier.clickable { onSelect(type) }),
                    contentAlignment = Alignment.Center,
                ) {
                    if (active) Surface(Modifier.fillMaxSize(), color = Ui.surface, shape = RoundedCornerShape(0.dp), border = BorderStroke(1.dp, Ui.border)) {}
                    Text(type.uppercase(), fontSize = 11.sp, fontWeight = if (active) FontWeight.SemiBold else FontWeight.Normal, color = if (active) color else Ui.secondary)
                }
            }
        }
    }
}

@Composable
private fun AccountChipList(accounts: List<FinanceAccount>, selected: String, onSelect: (String) -> Unit) {
    Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        accounts.forEach { account ->
            val active = account.id == selected
            Row(
                Modifier.height(42.dp).background(if (active) Ui.charcoal else Ui.surface).clickable { onSelect(account.id) }.padding(horizontal = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Surface(color = account.color, shape = RoundedCornerShape(0.dp), modifier = Modifier.size(8.dp)) {}
                Spacer(Modifier.width(6.dp))
                Text("${account.name} (${formatRupees(account.currentPaise)})", fontSize = 12.sp, color = if (active) Ui.surface else Ui.primary, maxLines = 1)
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun CategoryGrid(categories: List<FinanceCategory>, selected: String?, onSelect: (String) -> Unit) {
    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
        categories.forEach { category ->
            val active = category.id == selected
            Row(
                Modifier.background(if (active) category.color.copy(alpha = .13f) else Ui.surfaceSubtle).clickable { onSelect(category.id) }.padding(horizontal = 10.dp, vertical = 9.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(categoryGlyph(category.name), fontSize = 12.sp, fontWeight = FontWeight.Bold, color = category.color)
                Spacer(Modifier.width(5.dp))
                Text(category.name, fontSize = 11.sp, color = Ui.primary, maxLines = 1)
            }
        }
    }
}

private fun categoryGlyph(name: String): String = when {
    name.contains("bill", true) || name.contains("utilit", true) -> "ϟ"
    name.contains("food", true) || name.contains("dining", true) -> "⌁"
    name.contains("entertain", true) -> "▤"
    name.contains("grocer", true) -> "▦"
    name.contains("health", true) -> "+"
    name.contains("hous", true) || name.contains("rent", true) -> "⌂"
    name.contains("shop", true) -> "▱"
    name.contains("transport", true) || name.contains("fuel", true) -> "▣"
    name.contains("invest", true) -> "▧"
    else -> "•••"
}
