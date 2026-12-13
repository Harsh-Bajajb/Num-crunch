package com.numcrunch.tracker

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp

private data class FinanceAccount(val name: String, val kind: String, val openingPaise: Long)
private data class FinanceTransaction(
    val title: String,
    val category: String,
    val amountPaise: Long,
    val isIncome: Boolean,
    val date: String,
)
private enum class Tab(val label: String) { Overview("Home"), Transactions("Activity"), Accounts("Accounts") }

@Composable
fun App() {
    val accounts = remember {
        mutableStateListOf(
            FinanceAccount("Everyday account", "Bank", 7_500_000),
            FinanceAccount("Cash wallet", "Cash", 250_000),
        )
    }
    val transactions = remember {
        mutableStateListOf(
            FinanceTransaction("Monthly salary", "Income", 8_500_000, true, "Today"),
            FinanceTransaction("Groceries", "Food & dining", 245_000, false, "Today"),
            FinanceTransaction("Electricity bill", "Utilities", 168_500, false, "Yesterday"),
        )
    }
    var tab by remember { mutableStateOf(Tab.Overview) }
    var showAdd by remember { mutableStateOf(false) }
    val balance = accounts.sumOf { it.openingPaise } + transactions.sumOf { if (it.isIncome) it.amountPaise else -it.amountPaise }

    MaterialTheme {
        Scaffold(
            bottomBar = {
                Row(Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surface), horizontalArrangement = Arrangement.SpaceEvenly) {
                    Tab.entries.forEach { item ->
                        TextButton(onClick = { tab = item }) {
                            Text(item.label, fontWeight = if (tab == item) FontWeight.Bold else FontWeight.Normal)
                        }
                    }
                }
            },
            floatingActionButton = {
                Button(onClick = { showAdd = true }) { Text("+ Add transaction") }
            },
        ) { padding ->
            if (showAdd) {
                AddTransactionScreen(
                    modifier = Modifier.padding(padding),
                    onCancel = { showAdd = false },
                    onSave = { title, category, amount, isIncome ->
                        transactions.add(0, FinanceTransaction(title, category, amount, isIncome, "Today"))
                        showAdd = false
                    },
                )
            } else {
                when (tab) {
                    Tab.Overview -> OverviewScreen(Modifier.padding(padding), balance, accounts.size, transactions) { tab = Tab.Transactions }
                    Tab.Transactions -> TransactionsScreen(Modifier.padding(padding), transactions)
                    Tab.Accounts -> AccountsScreen(Modifier.padding(padding), accounts)
                }
            }
        }
    }
}

@Composable
private fun OverviewScreen(modifier: Modifier, balance: Long, accountCount: Int, transactions: List<FinanceTransaction>, onSeeAll: () -> Unit) {
    LazyColumn(modifier.fillMaxSize().padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        item {
            Spacer(Modifier.height(16.dp))
            Text("NumCrunch", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
            Text("Your finances, at a glance", style = MaterialTheme.typography.bodyMedium)
            Spacer(Modifier.height(8.dp))
            BalanceCard(balance, accountCount)
        }
        item {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text("Recent activity", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.SemiBold)
                TextButton(onClick = onSeeAll) { Text("See all") }
            }
        }
        items(transactions.take(5)) { TransactionCard(it) }
        item { Spacer(Modifier.height(80.dp)) }
    }
}

@Composable
private fun BalanceCard(balance: Long, accountCount: Int) {
    Card(
        Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(24.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer),
    ) {
        Column(Modifier.padding(22.dp)) {
            Text("TOTAL BALANCE", style = MaterialTheme.typography.labelMedium)
            Spacer(Modifier.height(8.dp))
            Text(formatRupees(balance), style = MaterialTheme.typography.headlineLarge, fontWeight = FontWeight.Bold)
            Text("Across $accountCount accounts", style = MaterialTheme.typography.bodyMedium)
        }
    }
}

@Composable
private fun TransactionsScreen(modifier: Modifier, transactions: List<FinanceTransaction>) {
    LazyColumn(modifier.fillMaxSize().padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Spacer(Modifier.height(16.dp))
            Text("Transactions", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
            Text("Income and spending", style = MaterialTheme.typography.bodyMedium)
            Spacer(Modifier.height(8.dp))
        }
        items(transactions) { TransactionCard(it) }
        item { Spacer(Modifier.height(80.dp)) }
    }
}

@Composable
private fun AccountsScreen(modifier: Modifier, accounts: List<FinanceAccount>) {
    LazyColumn(modifier.fillMaxSize().padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Spacer(Modifier.height(16.dp))
            Text("Accounts", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
            Text("Your money across accounts", style = MaterialTheme.typography.bodyMedium)
            Spacer(Modifier.height(8.dp))
        }
        items(accounts) { account ->
            Card(Modifier.fillMaxWidth(), shape = RoundedCornerShape(18.dp)) {
                Row(Modifier.fillMaxWidth().padding(18.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                    Column {
                        Text(account.name, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                        Text(account.kind, style = MaterialTheme.typography.bodyMedium)
                    }
                    Text(formatRupees(account.openingPaise), style = MaterialTheme.typography.titleMedium)
                }
            }
        }
        item { Spacer(Modifier.height(80.dp)) }
    }
}

@Composable
private fun TransactionCard(transaction: FinanceTransaction) {
    Card(Modifier.fillMaxWidth(), shape = RoundedCornerShape(18.dp)) {
        Row(Modifier.fillMaxWidth().padding(16.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            Column(Modifier.weight(1f)) {
                Text(transaction.title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Medium)
                Text("${transaction.category} · ${transaction.date}", style = MaterialTheme.typography.bodySmall)
            }
            Text(
                text = (if (transaction.isIncome) "+ " else "− ") + formatRupees(transaction.amountPaise),
                style = MaterialTheme.typography.titleMedium,
                color = if (transaction.isIncome) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface,
            )
        }
    }
}

@Composable
private fun AddTransactionScreen(
    modifier: Modifier,
    onCancel: () -> Unit,
    onSave: (String, String, Long, Boolean) -> Unit,
) {
    var title by remember { mutableStateOf("") }
    var category by remember { mutableStateOf("") }
    var amount by remember { mutableStateOf("") }
    var income by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    Column(modifier.fillMaxSize().padding(20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        TextButton(onClick = onCancel) { Text("Cancel") }
        Text("Add transaction", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            TextButton(onClick = { income = false }) { Text(if (!income) "• Expense" else "Expense") }
            TextButton(onClick = { income = true }) { Text(if (income) "• Income" else "Income") }
        }
        OutlinedTextField(title, { title = it }, label = { Text("Description") }, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(category, { category = it }, label = { Text("Category") }, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(amount, { amount = it }, label = { Text("Amount (₹)") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal), modifier = Modifier.fillMaxWidth())
        error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
        Button(onClick = {
            val paise = amount.toDoubleOrNull()?.let { (it * 100).toLong() }
            if (title.isBlank() || category.isBlank() || paise == null || paise <= 0) {
                error = "Enter a description, category, and valid amount."
            } else {
                onSave(title.trim(), category.trim(), paise, income)
            }
        }, modifier = Modifier.fillMaxWidth()) { Text("Save transaction") }
    }
}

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
