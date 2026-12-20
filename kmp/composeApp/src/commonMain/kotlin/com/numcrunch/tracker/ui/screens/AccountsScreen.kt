package com.numcrunch.tracker.ui.screens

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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.numcrunch.tracker.model.FinanceAccount
import com.numcrunch.tracker.ui.components.FormChoice
import com.numcrunch.tracker.ui.components.FormSection
import com.numcrunch.tracker.ui.components.Hairline
import com.numcrunch.tracker.ui.components.NumCrunchField
import com.numcrunch.tracker.ui.components.SquareButton
import com.numcrunch.tracker.ui.theme.Ui
import com.numcrunch.tracker.util.formatRupees

@Composable
fun AccountsScreen(
    accounts: List<FinanceAccount>,
    balance: Long,
    onEdit: (FinanceAccount) -> Unit,
    onDelete: (String) -> Unit,
) {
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
            if (account.transactionCount == 0 && accounts.size > 1) {
                Text(
                    "REMOVE ACCOUNT",
                    Modifier.align(Alignment.End).clickable { onDelete(account.id) }.padding(bottom = 8.dp),
                    fontSize = 9.sp,
                    fontWeight = FontWeight.Bold,
                    color = Ui.expense,
                )
            }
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
fun AddAccountScreen(
    account: FinanceAccount?,
    onCancel: () -> Unit,
    onSave: (String?, String, String, Long) -> Unit,
) {
    var name by remember(account?.id) { mutableStateOf(account?.name ?: "") }
    var type by remember(account?.id) { mutableStateOf(account?.kind ?: "cash") }
    var opening by remember(account?.id) {
        mutableStateOf(account?.openingPaise?.let { "${it / 100}.${(it % 100).toString().padStart(2, '0')}" } ?: "0")
    }
    var error by remember { mutableStateOf<String?>(null) }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            SquareButton("×", onCancel)
            Text(if (account == null) "NEW ACCOUNT" else "EDIT ACCOUNT", fontSize = 14.sp, fontWeight = FontWeight.Bold)
            Box(
                Modifier.background(Ui.charcoal).clickable {
                    val paise = opening.toDoubleOrNull()?.let { (it * 100).toLong() }
                    if (name.isBlank() || paise == null) {
                        error = "Enter an account name and a valid opening balance."
                    } else {
                        onSave(account?.id, name, type, paise)
                    }
                }.padding(12.dp)
            ) {
                Text("SAVE", color = Ui.surface, fontSize = 11.sp, fontWeight = FontWeight.Bold)
            }
        }
        error?.let { Text(it, color = Ui.expense, fontSize = 12.sp) }
        FormSection("ACCOUNT NAME") { NumCrunchField(name, { name = it }, "e.g. Main bank account") }
        FormSection("ACCOUNT TYPE") {
            Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                listOf("cash", "bank", "savings", "credit", "investment").forEach {
                    FormChoice(it.uppercase(), type == it, Ui.accent) { type = it }
                }
            }
        }
        FormSection("OPENING BALANCE (₹)") { NumCrunchField(opening, { opening = it }, "0.00", KeyboardType.Decimal) }
    }
}
