package com.numcrunch.tracker.data

import app.cash.sqldelight.db.QueryResult
import app.cash.sqldelight.db.SqlCursor
import app.cash.sqldelight.db.SqlDriver
import com.numcrunch.tracker.model.AccountRecord
import com.numcrunch.tracker.model.BreakdownRecord
import com.numcrunch.tracker.model.CategoryRecord
import com.numcrunch.tracker.model.DailyRecord
import com.numcrunch.tracker.model.QueuedSyncChange
import com.numcrunch.tracker.model.SummaryRecord
import com.numcrunch.tracker.model.SyncConflictRecord
import com.numcrunch.tracker.model.TransactionRecord
import com.numcrunch.tracker.sync.CloudUser
import com.numcrunch.tracker.util.epochDayOffset
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonObjectBuilder
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.longOrNull
import kotlinx.serialization.json.put
import kotlin.random.Random

/** Local-first SQLite repository and sync outbox for NumCrunch. */
class FinanceStore(private val driver: SqlDriver) {
    fun close() = driver.close()

    suspend fun initialize() = withContext(Dispatchers.Default) {
        driver.execute(null, "PRAGMA foreign_keys = ON", 0)
        execScript(
            """
                CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY NOT NULL,name TEXT NOT NULL,type TEXT NOT NULL,opening_balance_paise INTEGER NOT NULL DEFAULT 0,color TEXT NOT NULL DEFAULT '#564CE0',icon TEXT NOT NULL DEFAULT 'wallet-outline',created_at TEXT NOT NULL,updated_at TEXT NOT NULL,revision INTEGER NOT NULL DEFAULT 0,deleted_at TEXT);
                CREATE TABLE IF NOT EXISTS categories (id TEXT PRIMARY KEY NOT NULL,name TEXT NOT NULL,type TEXT NOT NULL,icon TEXT NOT NULL DEFAULT 'folder-outline',color TEXT NOT NULL DEFAULT '#64748B',is_system INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL,updated_at TEXT,revision INTEGER NOT NULL DEFAULT 0,deleted_at TEXT);
                CREATE TABLE IF NOT EXISTS transactions (id TEXT PRIMARY KEY NOT NULL,type TEXT NOT NULL,amount_paise INTEGER NOT NULL,account_id TEXT NOT NULL,to_account_id TEXT,category_id TEXT,date TEXT NOT NULL,note TEXT,created_at TEXT NOT NULL,updated_at TEXT NOT NULL,expense_purpose TEXT,people_count INTEGER,revision INTEGER NOT NULL DEFAULT 0,deleted_at TEXT,FOREIGN KEY(account_id) REFERENCES accounts(id) ON DELETE CASCADE,FOREIGN KEY(to_account_id) REFERENCES accounts(id) ON DELETE CASCADE,FOREIGN KEY(category_id) REFERENCES categories(id) ON DELETE SET NULL);
                CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY NOT NULL,value TEXT NOT NULL);
                CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY NOT NULL,email TEXT NOT NULL UNIQUE,display_name TEXT,created_at TEXT NOT NULL,updated_at TEXT NOT NULL,last_login_at TEXT NOT NULL);
                CREATE TABLE IF NOT EXISTS sync_outbox (change_id INTEGER PRIMARY KEY AUTOINCREMENT,entity TEXT NOT NULL,record_id TEXT NOT NULL,operation TEXT NOT NULL,base_revision INTEGER NOT NULL DEFAULT 0,payload TEXT NOT NULL,queued_at TEXT NOT NULL,UNIQUE(entity,record_id));
                CREATE TABLE IF NOT EXISTS sync_meta (key TEXT PRIMARY KEY NOT NULL,value TEXT NOT NULL);
                CREATE TABLE IF NOT EXISTS sync_conflicts (entity TEXT NOT NULL,record_id TEXT NOT NULL,server_revision INTEGER NOT NULL,local_payload TEXT NOT NULL,server_payload TEXT NOT NULL,created_at TEXT NOT NULL,PRIMARY KEY(entity,record_id));
                CREATE TABLE IF NOT EXISTS sync_tombstones (entity TEXT NOT NULL,record_id TEXT NOT NULL,revision INTEGER NOT NULL,deleted_at TEXT NOT NULL,PRIMARY KEY(entity,record_id));
                CREATE TABLE IF NOT EXISTS imported_sms (message_id TEXT PRIMARY KEY NOT NULL,imported_at TEXT NOT NULL);
                CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date);
                CREATE INDEX IF NOT EXISTS idx_transactions_account ON transactions(account_id);
            """.trimIndent()
        )
        ensureColumn("accounts", "revision", "INTEGER NOT NULL DEFAULT 0")
        ensureColumn("accounts", "deleted_at", "TEXT")
        ensureColumn("categories", "revision", "INTEGER NOT NULL DEFAULT 0")
        ensureColumn("categories", "deleted_at", "TEXT")
        ensureColumn("categories", "updated_at", "TEXT")
        ensureColumn("transactions", "revision", "INTEGER NOT NULL DEFAULT 0")
        ensureColumn("transactions", "deleted_at", "TEXT")
        ensureColumn("transactions", "expense_purpose", "TEXT")
        ensureColumn("transactions", "people_count", "INTEGER")
        ensureColumn("sync_conflicts", "local_operation", "TEXT NOT NULL DEFAULT 'upsert'")
        seedDefaults()
        driver.execute(null, "PRAGMA user_version = 8", 0)
    }

    private fun seedDefaults() {
        val now = nowIso()
        val cats = listOf(
            Triple("cat_exp_groceries", "Groceries", "expense") to "#3B82F6",
            Triple("cat_exp_housing", "Housing & Rent", "expense") to "#8B5CF6",
            Triple("cat_exp_utilities", "Bills & Utilities", "expense") to "#D97706",
            Triple("cat_exp_transport", "Transport & Fuel", "expense") to "#0284C7",
            Triple("cat_exp_dining", "Dining & Food", "expense") to "#EA580C",
            Triple("cat_exp_shopping", "Shopping", "expense") to "#EC4899",
            Triple("cat_exp_health", "Health & Medical", "expense") to "#E11D48",
            Triple("cat_exp_software", "Software & Cloud", "expense") to "#475569",
            Triple("cat_exp_entertainment", "Entertainment", "expense") to "#7C3AED",
            Triple("cat_exp_other", "General & Other", "expense") to "#64748B",
            Triple("cat_inc_salary", "Salary & Wages", "income") to "#16A34A",
            Triple("cat_inc_freelance", "Freelance & Projects", "income") to "#0D9488",
            Triple("cat_inc_investment", "Investments & Returns", "income") to "#059669",
            Triple("cat_inc_business", "Business Income", "income") to "#2563EB",
            Triple("cat_inc_other", "Other Income", "income") to "#15803D",
        )
        cats.forEach { (cat, color) ->
            driver.execute(
                null,
                "INSERT OR IGNORE INTO categories(id,name,type,color,is_system,created_at,updated_at) VALUES(?,?,?,?,1,?,?)",
                6
            ) {
                bindString(0, cat.first)
                bindString(1, cat.second)
                bindString(2, cat.third)
                bindString(3, color)
                bindString(4, now)
                bindString(5, now)
            }
        }
        driver.execute(
            null,
            "INSERT OR IGNORE INTO accounts(id,name,type,opening_balance_paise,color,icon,created_at,updated_at) VALUES('acc_default_cash','Primary Cash','cash',0,'#564CE0','cash-outline','$now','$now')",
            0
        )
    }

    suspend fun accounts(): List<AccountRecord> = query(
        """
        SELECT a.id,a.name,a.type,a.opening_balance_paise,a.color,
        a.opening_balance_paise+COALESCE((SELECT SUM(amount_paise) FROM transactions WHERE account_id=a.id AND deleted_at IS NULL AND type='income'),0)-COALESCE((SELECT SUM(amount_paise) FROM transactions WHERE account_id=a.id AND deleted_at IS NULL AND type='expense'),0)-COALESCE((SELECT SUM(amount_paise) FROM transactions WHERE account_id=a.id AND deleted_at IS NULL AND type='transfer'),0)+COALESCE((SELECT SUM(amount_paise) FROM transactions WHERE to_account_id=a.id AND deleted_at IS NULL AND type='transfer'),0),
        (SELECT COUNT(*) FROM transactions WHERE deleted_at IS NULL AND (account_id=a.id OR to_account_id=a.id)) FROM accounts a WHERE a.deleted_at IS NULL ORDER BY a.name
        """.trimIndent()
    ) { c -> AccountRecord(c.text(0), c.text(1), c.text(2), c.long(3), c.text(4), c.long(5), c.long(6)) }

    suspend fun categories(type: String? = null): List<CategoryRecord> = query(
        "SELECT id,name,type,color,is_system FROM categories WHERE deleted_at IS NULL ${if (type == null) "" else "AND type=?"} ORDER BY is_system DESC,name",
        if (type == null) emptyList() else listOf(type)
    ) { c -> CategoryRecord(c.text(0), c.text(1), c.text(2), c.text(3), c.long(4) != 0L) }

    suspend fun transactions(type: String = "all", start: String? = null, end: String? = null, search: String = ""): List<TransactionRecord> {
        val where = mutableListOf("1=1")
        val args = mutableListOf<Any?>()
        if (type != "all") { where += "t.type=?"; args += type }
        if (start != null) { where += "t.date>=?"; args += start }
        if (end != null) { where += "t.date<=?"; args += end }
        if (search.isNotBlank()) {
            where += "(t.note LIKE ? OR c.name LIKE ? OR a.name LIKE ?)"
            repeat(3) { args += "%$search%" }
        }
        return query(
            """
            SELECT t.id,t.type,t.amount_paise,t.account_id,t.to_account_id,t.category_id,t.date,t.note,t.expense_purpose,t.people_count,a.name,a.color,d.name,c.name,c.color
            FROM transactions t JOIN accounts a ON a.id=t.account_id LEFT JOIN accounts d ON d.id=t.to_account_id LEFT JOIN categories c ON c.id=t.category_id
            WHERE t.deleted_at IS NULL AND a.deleted_at IS NULL AND ${where.joinToString(" AND ")} ORDER BY t.date DESC,t.created_at DESC
            """.trimIndent(),
            args
        ) { c ->
            TransactionRecord(
                c.text(0), c.text(1), c.long(2), c.text(3), c.nullText(4), c.nullText(5),
                c.text(6), c.nullText(7), c.nullText(8), c.nullLong(9),
                c.text(10), c.text(11), c.nullText(12), c.nullText(13), c.nullText(14)
            )
        }
    }

    suspend fun summary(start: String, end: String): SummaryRecord =
        queryOne(
            "SELECT COALESCE(SUM(CASE WHEN type='income' THEN amount_paise ELSE 0 END),0),COALESCE(SUM(CASE WHEN type='expense' THEN amount_paise ELSE 0 END),0),COALESCE(SUM(CASE WHEN type='transfer' THEN amount_paise ELSE 0 END),0),COUNT(*) FROM transactions WHERE deleted_at IS NULL AND date>=? AND date<=?",
            listOf(start, end)
        ) { c -> SummaryRecord(c.long(0), c.long(1), c.long(2), c.long(3)) } ?: SummaryRecord(0, 0, 0, 0)

    suspend fun breakdown(start: String, end: String, type: String): List<BreakdownRecord> =
        query(
            "SELECT COALESCE(c.name,'Uncategorized'),COALESCE(c.color,'#64748B'),SUM(t.amount_paise),COUNT(*) FROM transactions t LEFT JOIN categories c ON c.id=t.category_id AND c.deleted_at IS NULL WHERE t.deleted_at IS NULL AND t.type=? AND t.date>=? AND t.date<=? GROUP BY c.id ORDER BY SUM(t.amount_paise) DESC",
            listOf(type, start, end)
        ) { c -> BreakdownRecord(c.text(0), c.text(1), c.long(2), c.long(3)) }

    suspend fun daily(days: Int = 14): List<DailyRecord> {
        val dates = (days - 1 downTo 0).map { offset -> epochDayOffset(-offset) }
        val start = dates.first()
        val end = dates.last()
        val totals = query(
            "SELECT date,type,SUM(amount_paise) FROM transactions WHERE deleted_at IS NULL AND date>=? AND date<=? AND type IN ('income','expense') GROUP BY date,type",
            listOf(start, end)
        ) { c -> Triple(c.text(0), c.text(1), c.long(2)) }
        return dates.map { d ->
            DailyRecord(
                d,
                totals.filter { it.first == d && it.second == "income" }.sumOf { it.third },
                totals.filter { it.first == d && it.second == "expense" }.sumOf { it.third }
            )
        }
    }

    suspend fun saveTransaction(
        id: String?,
        type: String,
        amount: Long,
        account: String,
        toAccount: String?,
        category: String?,
        date: String,
        note: String,
        purpose: String?,
        people: Int?,
    ) {
        require(amount > 0) { "Amount must be greater than zero." }
        require(account.isNotBlank()) { "Choose an account." }
        require(type != "transfer" || (!toAccount.isNullOrBlank() && toAccount != account)) { "Choose a different destination account." }
        require(purpose != "shared" || (people ?: 0) >= 2) { "Shared expenses need at least two people." }
        val stamp = nowIso()
        val rowId = id ?: newId("tx")
        driver.execute(
            null,
            "INSERT INTO transactions(id,type,amount_paise,account_id,to_account_id,category_id,date,note,created_at,updated_at,expense_purpose,people_count) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET type=excluded.type,amount_paise=excluded.amount_paise,account_id=excluded.account_id,to_account_id=excluded.to_account_id,category_id=excluded.category_id,date=excluded.date,note=excluded.note,updated_at=excluded.updated_at,expense_purpose=excluded.expense_purpose,people_count=excluded.people_count,deleted_at=NULL",
            12
        ) {
            bindString(0, rowId)
            bindString(1, type)
            bindLong(2, amount)
            bindString(3, account)
            bindString(4, if (type == "transfer") toAccount else null)
            bindString(5, category)
            bindString(6, date)
            bindString(7, if (note.isBlank()) null else note.trim())
            bindString(8, stamp)
            bindString(9, stamp)
            bindString(10, if (type == "expense") purpose else null)
            if (type == "expense" && purpose == "shared" && people != null) bindLong(11, people.toLong()) else bindString(11, null)
        }
        queueCurrentRecord("transaction", rowId)
    }

    suspend fun saveAccount(id: String?, name: String, type: String, opening: Long, color: String) {
        require(name.isNotBlank() && name.length <= 100) { "Enter an account name up to 100 characters." }
        val stamp = nowIso()
        val rowId = id ?: newId("acc")
        driver.execute(
            null,
            "INSERT INTO accounts(id,name,type,opening_balance_paise,color,icon,created_at,updated_at) VALUES(?,?,?,?,?,'wallet-outline',?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,type=excluded.type,opening_balance_paise=excluded.opening_balance_paise,color=excluded.color,updated_at=excluded.updated_at,deleted_at=NULL",
            7
        ) {
            bindString(0, rowId)
            bindString(1, name.trim())
            bindString(2, type)
            bindLong(3, opening)
            bindString(4, color)
            bindString(5, stamp)
            bindString(6, stamp)
        }
        queueCurrentRecord("account", rowId)
    }

    suspend fun deleteAccount(id: String) {
        val count = queryOne("SELECT COUNT(*) FROM transactions WHERE account_id=? OR to_account_id=?", listOf(id, id)) { it.long(0) } ?: 0
        require(count == 0L) { "Delete or move its transactions before removing this account." }
        require(accounts().size > 1) { "At least one account must remain." }
        queueDelete("account", id)
        driver.execute(null, "UPDATE accounts SET deleted_at=?,revision=revision+1 WHERE id=?", 2) {
            bindString(0, nowIso())
            bindString(1, id)
        }
    }

    suspend fun saveCategory(id: String?, name: String, type: String, color: String) {
        require(name.isNotBlank() && name.length <= 80) { "Enter a category name up to 80 characters." }
        val stamp = nowIso()
        val rowId = id ?: newId("cat")
        driver.execute(
            null,
            "INSERT INTO categories(id,name,type,color,is_system,created_at,updated_at) VALUES(?,?,?,?,0,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,color=excluded.color,updated_at=excluded.updated_at,deleted_at=NULL",
            6
        ) {
            bindString(0, rowId)
            bindString(1, name.trim())
            bindString(2, type)
            bindString(3, color)
            bindString(4, stamp)
            bindString(5, stamp)
        }
        queueCurrentRecord("category", rowId)
    }

    suspend fun deleteCategory(id: String) {
        val cat = queryOne("SELECT is_system FROM categories WHERE id=?", listOf(id)) { it.long(0) } ?: 1
        require(cat == 0L) { "Default categories cannot be deleted." }
        val affected = query("SELECT id FROM transactions WHERE category_id=? AND deleted_at IS NULL", listOf(id)) { it.text(0) }
        driver.execute(null, "UPDATE transactions SET category_id=NULL WHERE category_id=?", 1) { bindString(0, id) }
        affected.forEach { queueCurrentRecord("transaction", it) }
        queueDelete("category", id)
        driver.execute(null, "UPDATE categories SET deleted_at=?,revision=revision+1 WHERE id=?", 2) {
            bindString(0, nowIso())
            bindString(1, id)
        }
    }

    suspend fun deleteTransaction(id: String) {
        queueDelete("transaction", id)
        driver.execute(null, "UPDATE transactions SET deleted_at=?,revision=revision+1 WHERE id=?", 2) {
            bindString(0, nowIso())
            bindString(1, id)
        }
    }

    suspend fun setting(key: String): String? =
        queryOne("SELECT value FROM settings WHERE key=?", listOf(key)) { it.nullText(0) }

    suspend fun setSetting(key: String, value: String?) {
        if (value == null) {
            driver.execute(null, "DELETE FROM settings WHERE key=?", 1) { bindString(0, key) }
        } else {
            driver.execute(
                null,
                "INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
                2
            ) {
                bindString(0, key)
                bindString(1, value)
            }
        }
    }

    suspend fun importedSmsIds(): Set<String> = query("SELECT message_id FROM imported_sms") { it.text(0) }.toSet()

    suspend fun markSmsImported(id: String) {
        driver.execute(null, "INSERT OR IGNORE INTO imported_sms(message_id,imported_at) VALUES(?,?)", 2) {
            bindString(0, id)
            bindString(1, nowIso())
        }
    }

    suspend fun claimCloudUser(user: CloudUser) {
        val owner = setting("auth_owner_user_id")
        require(owner == null || owner == user.id) {
            "This device already has finance data linked to another cloud account. Sign in with that account to protect the local data."
        }
        val now = nowIso()
        driver.execute(
            null,
            "INSERT INTO users(id,email,display_name,created_at,updated_at,last_login_at) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET email=excluded.email,display_name=excluded.display_name,updated_at=excluded.updated_at,last_login_at=excluded.last_login_at",
            6
        ) {
            bindString(0, user.id)
            bindString(1, user.email)
            bindString(2, user.displayName)
            bindString(3, user.createdAt)
            bindString(4, now)
            bindString(5, now)
        }
        if (owner == null) {
            setSetting("auth_owner_user_id", user.id)
            queueInitialSnapshot()
        }
    }

    suspend fun queueInitialSnapshot() {
        query("SELECT id FROM categories WHERE deleted_at IS NULL ORDER BY id") { it.text(0) }.forEach { queueCurrentRecord("category", it) }
        query("SELECT id FROM accounts WHERE deleted_at IS NULL ORDER BY id") { it.text(0) }.forEach { queueCurrentRecord("account", it) }
        query("SELECT id FROM transactions WHERE deleted_at IS NULL ORDER BY created_at,id") { it.text(0) }.forEach { queueCurrentRecord("transaction", it) }
    }

    suspend fun queueCurrentRecord(entity: String, id: String) {
        val (revision, payload) = syncRecord(entity, id) ?: return
        queueSyncChange(entity, id, "upsert", payload, revision)
    }

    private suspend fun syncRecord(entity: String, id: String): Pair<Long, String>? {
        val data: JsonObject
        var revision = 0L
        when (entity) {
            "account" -> {
                data = queryOne(
                    "SELECT id,name,type,opening_balance_paise,color,icon,created_at,updated_at,revision FROM accounts WHERE id=? AND deleted_at IS NULL",
                    listOf(id)
                ) { c ->
                    revision = c.long(8)
                    buildJsonObject {
                        put("id", c.text(0))
                        put("name", c.text(1))
                        put("type", c.text(2))
                        put("opening_balance_paise", c.long(3))
                        put("color", c.text(4))
                        put("icon", c.text(5))
                        put("created_at", c.text(6))
                        put("updated_at", c.text(7))
                    }
                } ?: return null
            }
            "category" -> {
                data = queryOne(
                    "SELECT id,name,type,icon,color,is_system,created_at,updated_at,revision FROM categories WHERE id=? AND deleted_at IS NULL",
                    listOf(id)
                ) { c ->
                    revision = c.long(8)
                    buildJsonObject {
                        put("id", c.text(0))
                        put("name", c.text(1))
                        put("type", c.text(2))
                        put("icon", c.text(3))
                        put("color", c.text(4))
                        put("is_system", c.long(5))
                        put("created_at", c.text(6))
                        put("updated_at", c.text(7))
                    }
                } ?: return null
            }
            else -> {
                data = queryOne(
                    "SELECT id,type,amount_paise,account_id,to_account_id,category_id,date,note,expense_purpose,people_count,created_at,updated_at,revision FROM transactions WHERE id=? AND deleted_at IS NULL",
                    listOf(id)
                ) { c ->
                    revision = c.long(12)
                    buildJsonObject {
                        put("id", c.text(0))
                        put("type", c.text(1))
                        put("amount_paise", c.long(2))
                        put("account_id", c.text(3))
                        putNullable("to_account_id", c.nullText(4))
                        putNullable("category_id", c.nullText(5))
                        put("date", c.text(6))
                        putNullable("note", c.nullText(7))
                        putNullable("expense_purpose", c.nullText(8))
                        if (c.nullLong(9) == null) put("people_count", JsonNull) else put("people_count", c.long(9))
                        put("created_at", c.text(10))
                        put("updated_at", c.text(11))
                    }
                } ?: return null
            }
        }
        return revision to data.toString()
    }

    private suspend fun queueDelete(entity: String, id: String) {
        val table = entityTable(entity)
        val rev = queryOne("SELECT revision FROM $table WHERE id=?", listOf(id)) { it.long(0) } ?: 0L
        queueSyncChange(entity, id, "delete", buildJsonObject { put("id", id) }.toString(), rev)
    }

    private suspend fun queueSyncChange(entity: String, id: String, operation: String, payload: String, baseRevision: Long) {
        val old = queryOne("SELECT base_revision FROM sync_outbox WHERE entity=? AND record_id=?", listOf(entity, id)) { it.long(0) }
        driver.execute(
            null,
            "INSERT INTO sync_outbox(entity,record_id,operation,base_revision,payload,queued_at) VALUES(?,?,?,?,?,?) ON CONFLICT(entity,record_id) DO UPDATE SET operation=excluded.operation,payload=excluded.payload,queued_at=excluded.queued_at",
            6
        ) {
            bindString(0, entity)
            bindString(1, id)
            bindString(2, operation)
            bindLong(3, old ?: baseRevision)
            bindString(4, payload)
            bindString(5, nowIso())
        }
    }

    suspend fun pendingSyncChanges(limit: Int = 100): List<QueuedSyncChange> = query(
        "SELECT change_id,entity,record_id,operation,base_revision,payload FROM sync_outbox ORDER BY CASE WHEN operation='delete' AND entity='category' THEN 3 WHEN entity='category' THEN 0 WHEN entity='account' THEN 1 ELSE 2 END,change_id LIMIT ?",
        listOf(limit)
    ) { c -> QueuedSyncChange(c.long(0), c.text(1), c.text(2), c.text(3), c.long(4), c.text(5)) }

    suspend fun hasQueuedChange(entity: String, id: String): Boolean =
        queryOne("SELECT 1 FROM sync_outbox WHERE entity=? AND record_id=?", listOf(entity, id)) { true } ?: false

    suspend fun acknowledgeSync(changeId: Long, entity: String, id: String, revision: Long, sentOperation: String, sentPayload: String) {
        val table = entityTable(entity)
        driver.execute(null, "UPDATE $table SET revision=? WHERE id=?", 2) {
            bindLong(0, revision)
            bindString(1, id)
        }
        val current = queryOne("SELECT operation,payload FROM sync_outbox WHERE change_id=?", listOf(changeId)) { it.text(0) to it.text(1) }
        if (current == null || (current.first == sentOperation && current.second == sentPayload)) {
            driver.execute(null, "DELETE FROM sync_outbox WHERE change_id=?", 1) { bindLong(0, changeId) }
        } else {
            driver.execute(null, "UPDATE sync_outbox SET base_revision=? WHERE change_id=?", 2) {
                bindLong(0, revision)
                bindLong(1, changeId)
            }
        }
    }

    suspend fun pendingCount(): Long = queryOne("SELECT COUNT(*) FROM sync_outbox") { it.long(0) } ?: 0
    suspend fun currentCursor(): Long = setting("server_cursor")?.toLongOrNull() ?: 0L
    suspend fun updateCursor(cursor: Long) = setSetting("server_cursor", cursor.toString())

    suspend fun saveSyncConflict(
        entity: String,
        id: String,
        serverRevision: Long,
        localPayload: String,
        serverPayload: String,
        localOperation: String = "upsert",
    ) {
        driver.execute(
            null,
            "INSERT INTO sync_conflicts(entity,record_id,server_revision,local_payload,server_payload,created_at,local_operation) VALUES(?,?,?,?,?,?,?) ON CONFLICT(entity,record_id) DO UPDATE SET server_revision=excluded.server_revision,local_payload=excluded.local_payload,server_payload=excluded.server_payload,created_at=excluded.created_at,local_operation=excluded.local_operation",
            7
        ) {
            bindString(0, entity)
            bindString(1, id)
            bindLong(2, serverRevision)
            bindString(3, localPayload)
            bindString(4, serverPayload)
            bindString(5, nowIso())
            bindString(6, localOperation)
        }
    }

    suspend fun applyRemoteChange(entity: String, id: String, operation: String, data: JsonObject?, revision: Long) {
        if (operation == "delete" || data == null) {
            val stamp = nowIso()
            val table = entityTable(entity)
            driver.execute(null, "UPDATE $table SET deleted_at=?,revision=? WHERE id=?", 3) {
                bindString(0, stamp)
                bindLong(1, revision)
                bindString(2, id)
            }
            driver.execute(
                null,
                "INSERT INTO sync_tombstones(entity,record_id,revision,deleted_at) VALUES(?,?,?,?) ON CONFLICT(entity,record_id) DO UPDATE SET revision=excluded.revision,deleted_at=excluded.deleted_at",
                4
            ) {
                bindString(0, entity)
                bindString(1, id)
                bindLong(2, revision)
                bindString(3, stamp)
            }
            return
        }
        driver.execute(null, "DELETE FROM sync_tombstones WHERE entity=? AND record_id=?", 2) {
            bindString(0, entity)
            bindString(1, id)
        }
        fun text(key: String, default: String? = null) = data[key]?.jsonPrimitive?.contentOrNull ?: default
        fun number(key: String, default: Long = 0L) = data[key]?.jsonPrimitive?.longOrNull ?: default
        val created = text("created_at") ?: nowIso()
        val updated = text("updated_at", created) ?: created
        when (entity) {
            "account" -> driver.execute(
                null,
                "INSERT INTO accounts(id,name,type,opening_balance_paise,color,icon,created_at,updated_at,revision,deleted_at) VALUES(?,?,?,?,?,?,?,?,?,NULL) ON CONFLICT(id) DO UPDATE SET name=excluded.name,type=excluded.type,opening_balance_paise=excluded.opening_balance_paise,color=excluded.color,icon=excluded.icon,updated_at=excluded.updated_at,revision=excluded.revision,deleted_at=NULL",
                9
            ) {
                bindString(0, id)
                bindString(1, text("name").orEmpty())
                bindString(2, text("type").orEmpty())
                bindLong(3, number("opening_balance_paise"))
                bindString(4, text("color", "#564CE0"))
                bindString(5, text("icon", "wallet-outline"))
                bindString(6, created)
                bindString(7, updated)
                bindLong(8, revision)
            }
            "category" -> driver.execute(
                null,
                "INSERT INTO categories(id,name,type,icon,color,is_system,created_at,updated_at,revision,deleted_at) VALUES(?,?,?,?,?,?,?,?,?,NULL) ON CONFLICT(id) DO UPDATE SET name=excluded.name,type=excluded.type,icon=excluded.icon,color=excluded.color,is_system=excluded.is_system,updated_at=excluded.updated_at,revision=excluded.revision,deleted_at=NULL",
                9
            ) {
                bindString(0, id)
                bindString(1, text("name").orEmpty())
                bindString(2, text("type").orEmpty())
                bindString(3, text("icon", "folder-outline"))
                bindString(4, text("color", "#64748B"))
                bindLong(5, number("is_system"))
                bindString(6, created)
                bindString(7, updated)
                bindLong(8, revision)
            }
            else -> driver.execute(
                null,
                "INSERT INTO transactions(id,type,amount_paise,account_id,to_account_id,category_id,date,note,created_at,updated_at,expense_purpose,people_count,revision,deleted_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,NULL) ON CONFLICT(id) DO UPDATE SET type=excluded.type,amount_paise=excluded.amount_paise,account_id=excluded.account_id,to_account_id=excluded.to_account_id,category_id=excluded.category_id,date=excluded.date,note=excluded.note,updated_at=excluded.updated_at,expense_purpose=excluded.expense_purpose,people_count=excluded.people_count,revision=excluded.revision,deleted_at=NULL",
                13
            ) {
                bindString(0, id)
                bindString(1, text("type").orEmpty())
                bindLong(2, number("amount_paise"))
                bindString(3, text("account_id").orEmpty())
                bindString(4, text("to_account_id"))
                bindString(5, text("category_id"))
                bindString(6, text("date").orEmpty())
                bindString(7, text("note"))
                bindString(8, created)
                bindString(9, updated)
                bindString(10, text("expense_purpose"))
                data["people_count"]?.jsonPrimitive?.longOrNull?.let { bindLong(11, it) } ?: bindString(11, null)
                bindLong(12, revision)
            }
        }
    }

    suspend fun syncConflicts(): List<SyncConflictRecord> =
        query("SELECT entity,record_id,server_revision,local_payload,server_payload,local_operation FROM sync_conflicts ORDER BY created_at DESC") { c ->
            SyncConflictRecord(c.text(0), c.text(1), c.long(2), c.text(3), c.text(4), c.text(5))
        }

    suspend fun resolveSyncConflict(conflict: SyncConflictRecord, useCloud: Boolean) {
        val local = Json.parseToJsonElement(conflict.localPayload) as? JsonObject
        val remote = runCatching { Json.parseToJsonElement(conflict.serverPayload) as? JsonObject }.getOrNull()
        driver.execute(null, "DELETE FROM sync_outbox WHERE entity=? AND record_id=?", 2) {
            bindString(0, conflict.entity)
            bindString(1, conflict.recordId)
        }
        if (useCloud) {
            val op = if (remote == null || (remote["deleted_at"] != null && remote["deleted_at"] != JsonNull)) "delete" else "upsert"
            applyRemoteChange(conflict.entity, conflict.recordId, op, remote, conflict.serverRevision)
        } else if (conflict.localOperation == "delete") {
            applyRemoteChange(conflict.entity, conflict.recordId, if (remote == null) "delete" else "upsert", remote, conflict.serverRevision)
            queueSyncChange(conflict.entity, conflict.recordId, "delete", buildJsonObject { put("id", conflict.recordId) }.toString(), conflict.serverRevision)
            val table = entityTable(conflict.entity)
            driver.execute(null, "UPDATE $table SET deleted_at=?,revision=? WHERE id=?", 3) {
                bindString(0, nowIso())
                bindLong(1, conflict.serverRevision)
                bindString(2, conflict.recordId)
            }
        } else if (local != null) {
            applyRemoteChange(conflict.entity, conflict.recordId, "upsert", local, conflict.serverRevision)
            queueCurrentRecord(conflict.entity, conflict.recordId)
        }
        driver.execute(null, "DELETE FROM sync_conflicts WHERE entity=? AND record_id=?", 2) {
            bindString(0, conflict.entity)
            bindString(1, conflict.recordId)
        }
    }

    private suspend fun <T> query(sql: String, args: List<Any?> = emptyList(), map: (SqlCursor) -> T): List<T> = withContext(Dispatchers.Default) {
        driver.executeQuery(
            null,
            sql,
            { cursor -> QueryResult.Value(buildList { while (cursor.next().value) add(map(cursor)) }) },
            args.size
        ) {
            args.forEachIndexed { i, v ->
                when (v) {
                    null -> bindString(i, null)
                    is String -> bindString(i, v)
                    is Long -> bindLong(i, v)
                    is Int -> bindLong(i, v.toLong())
                    else -> bindString(i, v.toString())
                }
            }
        }.value
    }

    private suspend fun <T> queryOne(sql: String, args: List<Any?> = emptyList(), map: (SqlCursor) -> T): T? =
        query(sql, args, map).firstOrNull()

    private fun SqlCursor.text(i: Int) = getString(i) ?: ""
    private fun SqlCursor.nullText(i: Int) = getString(i)
    private fun SqlCursor.long(i: Int) = getLong(i) ?: 0L
    private fun SqlCursor.nullLong(i: Int) = getLong(i)

    private fun JsonObjectBuilder.putNullable(key: String, value: String?) {
        if (value == null) put(key, JsonNull) else put(key, value)
    }

    private fun entityTable(entity: String) = when (entity) {
        "account" -> "accounts"
        "category" -> "categories"
        "transaction" -> "transactions"
        else -> error("Unknown sync entity.")
    }

    @OptIn(kotlin.time.ExperimentalTime::class)
    companion object {
        private fun newId(prefix: String) =
            "${prefix}_${kotlin.time.Clock.System.now().toEpochMilliseconds()}_${Random.nextInt(10000, 99999)}"

        private fun nowIso() = kotlin.time.Clock.System.now().toString()
    }

    private fun execScript(script: String) {
        script.split(';').map { it.trim() }.filter { it.isNotEmpty() }.forEach { driver.execute(null, it, 0) }
    }

    private suspend fun ensureColumn(table: String, column: String, declaration: String) {
        val exists = query("PRAGMA table_info($table)") { it.text(1) }.any { it == column }
        if (!exists) driver.execute(null, "ALTER TABLE $table ADD COLUMN $column $declaration", 0)
    }
}
