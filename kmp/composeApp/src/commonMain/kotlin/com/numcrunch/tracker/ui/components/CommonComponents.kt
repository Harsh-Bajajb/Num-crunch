package com.numcrunch.tracker.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.layout.wrapContentWidth
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.numcrunch.tracker.model.FinanceTransaction
import com.numcrunch.tracker.ui.theme.Ui
import com.numcrunch.tracker.util.formatRupees

enum class Screen(val title: String, val subtitle: String) {
    Dashboard("NUM CRUNCH", "PORTFOLIO & CASH FLOW"),
    Transactions("TRANSACTIONS", "ACTIVITY & LEDGER"),
    Accounts("ACCOUNTS", "PORTFOLIO & ASSETS"),
    Categories("CATEGORIES", "INCOME & SPENDING"),
    Reports("REPORTS", "CASH FLOW & INSIGHTS"),
    Settings("SETTINGS", "PIN, BACKUP & CLOUD SYNC"),
}

@Composable
fun TopHeader(
    title: String,
    subtitle: String,
    action: String,
    onMenu: () -> Unit,
    onAction: () -> Unit,
) {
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
fun SquareButton(label: String, onClick: () -> Unit) {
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
fun Hairline(color: Color = Ui.border) {
    Box(Modifier.fillMaxWidth().height(1.dp).background(color))
}

@Composable
fun SectionHeader(title: String, action: String, onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().padding(top = 16.dp, bottom = 8.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(title, fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.1.sp, color = Ui.muted)
        Text(action, Modifier.clickable(onClick = onClick), fontSize = 11.sp, fontWeight = FontWeight.Bold, color = Ui.accent)
    }
}

@Composable
fun FilterChip(label: String, selected: Boolean, onClick: () -> Unit) {
    Box(
        Modifier.height(40.dp).background(if (selected) Ui.charcoal else Ui.surfaceSubtle).clickable(onClick = onClick).padding(horizontal = 12.dp),
        contentAlignment = Alignment.Center,
    ) {
        Surface(color = Color.Transparent, shape = RoundedCornerShape(0.dp), border = BorderStroke(1.dp, if (selected) Ui.charcoal else Ui.border)) {
            Box(Modifier.height(38.dp).padding(horizontal = 12.dp), contentAlignment = Alignment.Center) {
                Text(label, fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = .5.sp, color = if (selected) Ui.surface else Ui.secondary)
            }
        }
    }
}

@Composable
fun TransactionRow(
    tx: FinanceTransaction,
    onClick: () -> Unit = {},
    onDelete: (() -> Unit)? = null,
) {
    Row(
        Modifier.fillMaxWidth().background(Ui.surface).clickable(onClick = onClick).padding(horizontal = 16.dp, vertical = 13.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(38.dp).background(if (tx.isIncome) Ui.incomeBg else Ui.surfaceSubtle), contentAlignment = Alignment.Center) {
            Text(if (tx.isIncome) "↗" else "▦", fontSize = 18.sp, color = if (tx.isIncome) Ui.income else Ui.charcoal)
        }
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f).padding(end = 8.dp)) {
            Text(tx.title, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = Ui.primary, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Spacer(Modifier.height(3.dp))
            Text("${tx.category} · ${tx.account} · ${tx.date}", fontSize = 11.sp, color = Ui.muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        Text(
            (if (tx.isIncome) "+" else "−") + formatRupees(tx.amountPaise),
            fontSize = 14.sp,
            fontWeight = FontWeight.Bold,
            color = if (tx.isIncome) Ui.income else Ui.primary,
            maxLines = 1,
        )
        if (onDelete != null) {
            Text("×", Modifier.clickable(onClick = onDelete).padding(start = 8.dp), fontSize = 18.sp, color = Ui.expense)
        }
    }
}

@Composable
fun NumCrunchDrawer(
    screen: Screen,
    isCloudConnected: Boolean = false,
    onSelect: (Screen) -> Unit,
) {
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
                    Text(
                        item.drawerName(),
                        Modifier.weight(1f),
                        fontSize = 14.sp,
                        fontWeight = if (item == screen) FontWeight.Bold else FontWeight.SemiBold,
                        color = if (item == screen) Ui.primary else Ui.secondary,
                    )
                    if (item == screen) Box(Modifier.width(4.dp).height(16.dp).background(Ui.accent))
                }
            }
        }
        Column(Modifier.fillMaxWidth().background(Ui.surface).padding(16.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(6.dp).background(if (isCloudConnected) Ui.accent else Color(0xFF10B981)))
                Spacer(Modifier.width(6.dp))
                Text(
                    if (isCloudConnected) "LOCAL + CLOUD SYNC" else "OFFLINE · LOCAL DATA",
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = .6.sp,
                    color = if (isCloudConnected) Ui.accent else Ui.income,
                )
            }
            Text("Personal Finance Tracker V1", fontSize = 10.sp, color = Ui.muted)
        }
    }
}

private fun Screen.drawerName(): String = when (this) {
    Screen.Reports -> "Reports & PDF"
    Screen.Settings -> "Settings"
    else -> title.lowercase().replaceFirstChar { it.uppercase() }
}

@Composable
fun FormSection(
    label: String,
    headerAction: String? = null,
    onHeaderAction: (() -> Unit)? = null,
    content: @Composable () -> Unit,
) {
    Column(Modifier.fillMaxWidth().background(Ui.surface).padding(16.dp)) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Text(label, fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = .9.sp, color = Ui.muted)
            if (headerAction != null) {
                Text(headerAction, Modifier.clickable { onHeaderAction?.invoke() }, fontSize = 11.sp, fontWeight = FontWeight.Medium, color = Ui.accent)
            }
        }
        Spacer(Modifier.height(8.dp))
        content()
    }
}

@Composable
fun NumCrunchField(
    value: String,
    onValue: (String) -> Unit,
    placeholder: String,
    keyboard: KeyboardType = KeyboardType.Text,
    multiline: Boolean = false,
) {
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
fun FormChoice(label: String, selected: Boolean, color: Color, onClick: () -> Unit) {
    Surface(
        modifier = Modifier.wrapContentWidth().clickable(onClick = onClick),
        color = if (selected) color.copy(alpha = .1f) else Ui.surface,
        shape = RoundedCornerShape(0.dp),
        border = BorderStroke(1.dp, if (selected) color else Ui.border),
    ) {
        Box(Modifier.padding(horizontal = 14.dp, vertical = 10.dp), contentAlignment = Alignment.Center) {
            Text(label, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = if (selected) color else Ui.secondary)
        }
    }
}

@Composable
fun FormAction(label: String, modifier: Modifier = Modifier.fillMaxWidth(), onClick: () -> Unit) {
    Box(modifier.height(44.dp).background(Ui.charcoal).clickable(onClick = onClick), contentAlignment = Alignment.Center) {
        Text(label, fontSize = 11.sp, fontWeight = FontWeight.Bold, letterSpacing = .6.sp, color = Ui.surface)
    }
}

@Composable
fun ChoiceList(
    options: List<Pair<String, String>>,
    selected: String,
    allowEmpty: Boolean = false,
    onSelect: (String) -> Unit,
) {
    Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        if (allowEmpty) FormChoice("UNCATEGORIZED", selected.isBlank(), Ui.accent) { onSelect("") }
        options.forEach { (id, label) -> FormChoice(label, selected == id, Ui.accent) { onSelect(id) } }
    }
}

@Composable
fun SegmentedSelection(
    options: List<Pair<String, String>>,
    selected: String,
    onSelect: (String) -> Unit,
) {
    Row(Modifier.fillMaxWidth().background(Ui.surfaceSubtle).padding(2.dp)) {
        options.forEach { (label, value) ->
            val active = selected == value
            Box(
                Modifier.weight(1f).height(44.dp).background(if (active) Ui.charcoal else Color.Transparent).clickable { onSelect(value) },
                contentAlignment = Alignment.Center,
            ) {
                Text(label, fontSize = 12.sp, fontWeight = if (active) FontWeight.SemiBold else FontWeight.Normal, color = if (active) Ui.surface else Ui.primary)
            }
        }
    }
}
