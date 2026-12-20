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
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.numcrunch.tracker.model.DailyRecord
import com.numcrunch.tracker.model.FinanceAccount
import com.numcrunch.tracker.model.FinanceCategory
import com.numcrunch.tracker.model.FinanceTransaction
import com.numcrunch.tracker.model.SmsCandidate
import com.numcrunch.tracker.ui.components.Hairline
import com.numcrunch.tracker.ui.components.SectionHeader
import com.numcrunch.tracker.ui.components.TransactionRow
import com.numcrunch.tracker.ui.theme.Ui
import com.numcrunch.tracker.util.accountMatchesSms
import com.numcrunch.tracker.util.formatRupees
import com.numcrunch.tracker.util.suggestedSmsCategory
import kotlin.math.abs

@Composable
fun DashboardScreen(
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
        CashFlowCard(monthExpense, daily)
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
            } else {
                transactions.take(5).forEachIndexed { index, tx ->
                    TransactionRow(tx)
                    if (index != transactions.take(5).lastIndex) Hairline(Ui.borderLight)
                }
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
                Text(
                    if (candidates.isEmpty()) "No messages waiting"
                    else "${candidates.size} ${if (candidates.size == 1) "message" else "messages"} to review",
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = Ui.primary,
                )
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
                        if (candidates.size > 1) {
                            Box(Modifier.background(Ui.accent).padding(horizontal = 8.dp, vertical = 5.dp)) {
                                Text("+${candidates.size - 1}", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = Ui.surface)
                            }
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
private fun QuickAction(
    icon: String,
    label: String,
    bg: Color,
    fg: Color,
    onClick: () -> Unit,
    modifier: Modifier,
    borderColor: Color = bg,
) {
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
        SummaryCell(
            "NET",
            (if (net > 0) "+" else if (net < 0) "−" else "") + formatRupees(abs(net)),
            if (net >= 0) Ui.income else Ui.expense,
            Modifier.weight(1f),
            true,
        )
    }
    Hairline()
}

@Composable
private fun SummaryCell(label: String, value: String, color: Color, modifier: Modifier, borderLeft: Boolean = false) {
    Row(modifier) {
        if (borderLeft) Box(Modifier.width(1.dp).height(62.dp).background(Ui.border))
        Column(Modifier.weight(1f).padding(horizontal = 8.dp, vertical = 14.dp)) {
            Text(label, fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = .9.sp, color = Ui.muted, maxLines = 1)
            Spacer(Modifier.height(4.dp))
            Text(
                value,
                fontSize = when {
                    value.length <= 8 -> 15.sp
                    value.length <= 10 -> 13.sp
                    value.length <= 12 -> 11.sp
                    else -> 10.sp
                },
                fontWeight = FontWeight.Bold,
                color = color,
                maxLines = 1,
                softWrap = false,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Composable
private fun CashFlowCard(totalExpense: Long, daily: List<DailyRecord>) {
    val maxExpense = daily.maxOfOrNull { it.expense }?.coerceAtLeast(1) ?: 1
    Column(Modifier.fillMaxWidth().background(Ui.surface).padding(16.dp)) {
        Text("CASH FLOW", fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.1.sp, color = Ui.muted)
        Spacer(Modifier.height(4.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(formatRupees(totalExpense), fontSize = 14.sp, fontWeight = FontWeight.Bold, color = Ui.primary)
            Text(" spent this month", fontSize = 14.sp, color = Ui.secondary)
        }
        if (totalExpense <= 0L) {
            Spacer(Modifier.height(12.dp))
            Text("No expense activity recorded this month", fontSize = 11.sp, color = Ui.muted)
        } else {
            Spacer(Modifier.height(12.dp))
            Row(Modifier.fillMaxWidth().height(110.dp), horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.Bottom) {
                daily.forEachIndexed { index, day ->
                    Column(Modifier.weight(1f).fillMaxSize(), verticalArrangement = Arrangement.Bottom) {
                        Box(Modifier.fillMaxWidth().weight(1f).background(Ui.surfaceSubtle), contentAlignment = Alignment.BottomCenter) {
                            if (day.expense > 0L) {
                                val ratio = (day.expense.toFloat() / maxExpense).coerceIn(.06f, 1f)
                                Box(
                                    Modifier.fillMaxWidth().fillMaxSize(ratio).background(
                                        when {
                                            index == daily.lastIndex -> Ui.accent
                                            day.expense == maxExpense -> Ui.charcoal
                                            else -> Color(0xFFD2D6CF)
                                        }
                                    )
                                )
                            }
                        }
                    }
                }
            }
            Spacer(Modifier.height(8.dp))
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(daily.firstOrNull()?.date?.substring(5) ?: "", fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = .6.sp, color = Ui.muted)
                Text(daily.getOrNull(daily.size / 2)?.date?.substring(5) ?: "", fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = .6.sp, color = Ui.muted)
                Text(daily.lastOrNull()?.date?.substring(5) ?: "", fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = .6.sp, color = Ui.muted)
            }
        }
    }
    Hairline()
}

@Composable
private fun AccountGrid(accounts: List<FinanceAccount>) {
    val rows = accounts.chunked(2)
    Column(Modifier.fillMaxWidth().background(Ui.surface)) {
        rows.forEachIndexed { rowIndex, pair ->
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
            if (rowIndex < rows.lastIndex) Hairline(Ui.borderLight)
        }
    }
    Hairline()
}
