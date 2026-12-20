package com.numcrunch.tracker.sync

import com.numcrunch.tracker.data.FinanceStore
import com.numcrunch.tracker.platform.cloudRequest
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.longOrNull
import kotlinx.serialization.json.put

@Serializable
data class SyncAccepted(
    val changeId: Long,
    val entity: String,
    val id: String,
    val revision: Long,
    val cursor: Long = 0,
)

@Serializable
data class SyncConflict(
    val changeId: Long,
    val entity: String,
    val id: String,
    val serverRecord: JsonObject? = null,
)

@Serializable
data class PushResponse(
    val accepted: List<SyncAccepted> = emptyList(),
    val conflicts: List<SyncConflict> = emptyList(),
)

@Serializable
data class PulledChange(
    val cursor: Long,
    val entity: String,
    val id: String,
    val operation: String,
    val revision: Long,
    val data: JsonObject? = null,
)

@Serializable
data class PullResponse(
    val changes: List<PulledChange> = emptyList(),
    val nextCursor: Long = 0,
    val hasMore: Boolean = false,
)

data class SyncResult(
    val applied: Int,
    val conflicts: Int,
    val pending: Long,
    val session: CloudSession,
)

object CloudSync {
    private val json = Json {
        ignoreUnknownKeys = true
        explicitNulls = false
    }

    suspend fun syncNow(store: FinanceStore, session: CloudSession): SyncResult {
        val activeSession = CloudAuth.ensureFresh(session, store)
        while (true) {
            val changes = store.pendingSyncChanges(100)
            if (changes.isEmpty()) break
            val batch = buildJsonObject {
                put(
                    "changes",
                    buildJsonArray {
                        changes.forEach { change ->
                            add(
                                buildJsonObject {
                                    put("changeId", change.changeId)
                                    put("entity", change.entity)
                                    put("id", change.recordId)
                                    put("operation", change.operation)
                                    put("baseRevision", change.baseRevision)
                                    if (change.operation == "upsert") {
                                        put("data", Json.parseToJsonElement(change.payload))
                                    }
                                }
                            )
                        }
                    }
                )
            }.toString()
            val response = json.decodeFromString<PushResponse>(
                cloudRequest("/sync/push", "POST", batch, activeSession.accessToken)
            )
            response.accepted.forEach { accepted ->
                val sent = changes.firstOrNull { it.changeId == accepted.changeId } ?: return@forEach
                store.acknowledgeSync(accepted.changeId, accepted.entity, accepted.id, accepted.revision, sent.operation, sent.payload)
            }
            response.conflicts.forEach { conflict ->
                val local = changes.firstOrNull { it.changeId == conflict.changeId } ?: return@forEach
                store.saveSyncConflict(
                    conflict.entity,
                    conflict.id,
                    conflict.serverRecord?.get("revision")?.jsonPrimitive?.longOrNull ?: 0L,
                    local.payload,
                    conflict.serverRecord?.toString() ?: "null",
                    local.operation,
                )
            }
            if (response.accepted.isEmpty()) break
        }

        var cursor = store.currentCursor()
        var applied = 0
        while (true) {
            val page = json.decodeFromString<PullResponse>(
                cloudRequest("/sync/pull?cursor=$cursor&limit=100", "GET", null, activeSession.accessToken)
            )
            for (change in page.changes) {
                cursor = change.cursor
                val alreadyConflicted = store.syncConflicts().any { it.entity == change.entity && it.recordId == change.id }
                if (store.hasQueuedChange(change.entity, change.id) || alreadyConflicted) {
                    val queued = store.pendingSyncChanges(500).firstOrNull { it.entity == change.entity && it.recordId == change.id }
                    store.saveSyncConflict(
                        change.entity,
                        change.id,
                        change.revision,
                        queued?.payload ?: "{}",
                        change.data?.toString() ?: "null",
                        queued?.operation ?: "upsert",
                    )
                } else {
                    store.applyRemoteChange(change.entity, change.id, change.operation, change.data, change.revision)
                    applied++
                }
            }
            if (page.nextCursor > cursor) cursor = page.nextCursor
            store.updateCursor(cursor)
            if (!page.hasMore) break
        }
        return SyncResult(applied, store.syncConflicts().size, store.pendingCount(), activeSession)
    }
}
