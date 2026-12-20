package com.numcrunch.tracker.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.numcrunch.tracker.data.FinanceStore
import com.numcrunch.tracker.model.BreakdownRecord
import com.numcrunch.tracker.model.SummaryRecord
import com.numcrunch.tracker.platform.createFinancialPdf
import com.numcrunch.tracker.platform.shareLocalFile
import com.numcrunch.tracker.ui.components.FormAction
import com.numcrunch.tracker.ui.components.FilterChip
import com.numcrunch.tracker.ui.theme.Ui
import com.numcrunch.tracker.util.dateRange
import com.numcrunch.tracker.util.formatRupees
import kotlinx.coroutines.launch

@Composable
fun ReportsScreen(store: FinanceStore, preset: String, onPreset: (String) -> Unit) {
    var summary by remember { mutableStateOf(SummaryRecord(0, 0, 0, 0)) }
    var expenses by remember { mutableStateOf(emptyList<BreakdownRecord>()) }
    var incomes by remember { mutableStateOf(emptyList<BreakdownRecord>()) }
    var exportStatus by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    val range = dateRange(preset)

    LaunchedEffect(preset) {
        summary = store.summary(range.first, range.second)
        expenses = store.breakdown(range.first, range.second, "expense")
        incomes = store.breakdown(range.first, range.second, "income")
    }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp)) {
        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            listOf("This Month", "Last Month", "Last 3M", "This Year", "All Time").forEach { label ->
                FilterChip(label, preset == label) { onPreset(label) }
            }
        }
        Spacer(Modifier.height(12.dp))
        Column(Modifier.fillMaxWidth().background(Ui.charcoal).padding(18.dp)) {
            Text("FINANCIAL STATEMENT", fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.sp, color = Color.LightGray)
            Spacer(Modifier.height(6.dp))
            Text("${range.first} — ${range.second}", fontSize = 14.sp, color = Ui.surface)
        }
        Row(Modifier.fillMaxWidth().padding(vertical = 10.dp).background(Ui.surface)) {
            ReportMetric("TOTAL INCOME", formatRupees(summary.income), Ui.income, Modifier.weight(1f))
            ReportMetric("TOTAL EXPENSES", formatRupees(summary.expense), Ui.expense, Modifier.weight(1f))
        }
        Row(Modifier.fillMaxWidth().background(Ui.surface)) {
            ReportMetric("NET SAVINGS", formatRupees(summary.income - summary.expense), if (summary.income >= summary.expense) Ui.income else Ui.expense, Modifier.weight(1f))
            ReportMetric("TRANSFERS", formatRupees(summary.transfers), Ui.transfer, Modifier.weight(1f))
        }
        Spacer(Modifier.height(14.dp))
        BreakdownSection("SPENDING BY CATEGORY", expenses)
        Spacer(Modifier.height(14.dp))
        BreakdownSection("INCOME BY CATEGORY", incomes)
        Spacer(Modifier.height(12.dp))
        Text("${summary.count} transactions in this period", fontSize = 11.sp, color = Ui.muted)
        Spacer(Modifier.height(10.dp))
        FormAction("EXPORT REPORT AS PDF") {
            scope.launch {
                exportStatus = "Preparing report…"
                exportStatus = runCatching {
                    val lines = buildList {
                        add("Period: ${range.first} to ${range.second}")
                        add("Transactions: ${summary.count}")
                        add("Total income: ${formatRupees(summary.income)}")
                        add("Total expenses: ${formatRupees(summary.expense)}")
                        add("Net savings: ${formatRupees(summary.income - summary.expense)}")
                        add("Transfers: ${formatRupees(summary.transfers)}")
                        add("")
                        add("Spending by category")
                        expenses.forEach { add("${it.name}: ${formatRupees(it.total)} (${it.count} transactions)") }
                        add("")
                        add("Income by category")
                        incomes.forEach { add("${it.name}: ${formatRupees(it.total)} (${it.count} transactions)") }
                    }
                    val path = createFinancialPdf("NumCrunch Financial Report", lines)
                    shareLocalFile(path, "application/pdf", "Share financial report")
                    "PDF report ready to share."
                }.getOrElse { "PDF export failed: ${it.message ?: "unknown error"}" }
            }
        }
        if (exportStatus.isNotBlank()) Text(exportStatus, fontSize = 11.sp, color = if (exportStatus.contains("failed", true)) Ui.expense else Ui.muted)
    }
}

@Composable
private fun ReportMetric(label: String, value: String, color: Color, modifier: Modifier) {
    Column(modifier.padding(14.dp)) {
        Text(label, fontSize = 9.sp, fontWeight = FontWeight.Bold, color = Ui.muted)
        Spacer(Modifier.height(4.dp))
        Text(value, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = color, maxLines = 1)
    }
}

@Composable
private fun BreakdownSection(title: String, items: List<BreakdownRecord>) {
    Column(Modifier.fillMaxWidth().background(Ui.surface).padding(14.dp)) {
        Text(title, fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = .8.sp, color = Ui.muted)
        Spacer(Modifier.height(8.dp))
        if (items.isEmpty()) {
            Text("No data in this period", fontSize = 12.sp, color = Ui.secondary)
        } else {
            items.forEach { item ->
                Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(item.name, fontSize = 12.sp, color = Ui.primary)
                    Text(formatRupees(item.total), fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Ui.primary)
                }
            }
        }
    }
}
