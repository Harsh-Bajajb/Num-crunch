package com.numcrunch.tracker.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.numcrunch.tracker.model.FinanceCategory
import com.numcrunch.tracker.ui.components.Hairline
import com.numcrunch.tracker.ui.theme.Ui
import com.numcrunch.tracker.util.toArgbHex

@Composable
fun CategoriesScreen(
    categories: List<FinanceCategory>,
    onSave: (String?, String, String, String) -> Unit,
    onDelete: (String) -> Unit,
) {
    var type by remember { mutableStateOf("expense") }
    var name by remember { mutableStateOf("") }
    var editing by remember { mutableStateOf<FinanceCategory?>(null) }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp)) {
        Row(Modifier.fillMaxWidth().background(Ui.surface).padding(4.dp)) {
            listOf("expense", "income").forEach { value ->
                Box(
                    Modifier.weight(1f).background(if (type == value) Ui.charcoal else Ui.surface).clickable { type = value }.padding(12.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        "${value.uppercase()} CATEGORIES",
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = if (type == value) Ui.surface else Ui.secondary,
                    )
                }
            }
        }
        Spacer(Modifier.height(12.dp))
        Column(Modifier.fillMaxWidth().background(Ui.surface).padding(12.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                OutlinedTextField(
                    name,
                    { name = it },
                    modifier = Modifier.weight(1f),
                    placeholder = { Text("New category") },
                    singleLine = true,
                    shape = RoundedCornerShape(0.dp),
                )
                Box(
                    Modifier.padding(start = 8.dp).background(Ui.charcoal).clickable {
                        if (name.isNotBlank()) {
                            onSave(null, name, type, if (type == "income") "#156542" else "#564CE0")
                            name = ""
                        }
                    }.padding(12.dp)
                ) {
                    Text("ADD", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = Ui.surface)
                }
            }
        }
        Spacer(Modifier.height(10.dp))
        val filtered = categories.filter { it.type == type }
        Column(Modifier.fillMaxWidth().background(Ui.surface)) {
            filtered.forEachIndexed { index, cat ->
                Row(
                    Modifier.fillMaxWidth().clickable { editing = cat }.padding(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Box(Modifier.size(10.dp).background(cat.color))
                    Spacer(Modifier.size(10.dp))
                    Column(Modifier.weight(1f)) {
                        Text(cat.name, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = Ui.primary)
                        Text(if (cat.system) "SYSTEM DEFAULT" else "CUSTOM CATEGORY", fontSize = 9.sp, fontWeight = FontWeight.Bold, color = Ui.muted)
                    }
                    if (!cat.system) {
                        Text("DELETE", Modifier.clickable { onDelete(cat.id) }.padding(6.dp), fontSize = 9.sp, fontWeight = FontWeight.Bold, color = Ui.expense)
                    } else {
                        Text("EDIT", Modifier.clickable { editing = cat }.padding(6.dp), fontSize = 9.sp, fontWeight = FontWeight.Bold, color = Ui.accent)
                    }
                }
                if (index < filtered.lastIndex) Hairline(Ui.borderLight)
            }
        }
    }
    editing?.let { cat ->
        AlertDialog(
            onDismissRequest = { editing = null },
            title = { Text("Edit category") },
            text = { OutlinedTextField(cat.name, { editing = cat.copy(name = it) }, singleLine = true) },
            confirmButton = {
                TextButton(onClick = {
                    onSave(cat.id, cat.name, cat.type, cat.color.toArgbHex())
                    editing = null
                }) { Text("SAVE") }
            },
            dismissButton = { TextButton(onClick = { editing = null }) { Text("CANCEL") } },
        )
    }
}
