import { getDatabase } from '../database/db';
import { AuthSession } from '../types/auth';
import { entityTable, queueSyncChange, QueuedChange, SyncEntity } from './syncQueue';
import { actionAfterAcknowledgement, conflictChoiceOperation } from './syncProtocol';

const API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL || '').replace(/\/+$/, '');
const BATCH_SIZE = 100;

export interface SyncConflict {
  entity: SyncEntity;
  record_id: string;
  server_revision: number;
  local_payload: string;
  server_payload: string;
  created_at: string;
}

interface PushResponse {
  accepted: { changeId: number; entity: SyncEntity; id: string; revision: number; cursor: number }[];
  conflicts: { changeId: number; entity: SyncEntity; id: string; serverRecord: Record<string, unknown> | null }[];
}

async function apiRequest<T>(path: string, accessToken: string, options?: { method?: string; body?: unknown }): Promise<T> {
  if (!API_BASE_URL) throw new Error('Cloud sync is not configured yet. Set EXPO_PUBLIC_API_BASE_URL after deployment.');
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/v1${path}`, {
      method: options?.method ?? 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(options?.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(options?.body === undefined ? {} : { body: JSON.stringify(options.body) }),
    });
  } catch {
    throw new Error('Could not reach NumCrunch. Your local changes are safe and will sync when connected.');
  }
  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof payload.message === 'string' ? payload.message : 'Sync request failed.');
  return payload as T;
}

function parsePayload(value: string): Record<string, unknown> {
  try { return JSON.parse(value) as Record<string, unknown>; }
  catch { return {}; }
}

const asText = (value: unknown, fallback = ''): string => value === null || value === undefined ? fallback : String(value);
const asNumber = (value: unknown): number => Number(value ?? 0);

async function applyRemoteRecord(entity: SyncEntity, recordId: string, operation: 'upsert' | 'delete', data: Record<string, unknown> | null, revision: number) {
  const db = await getDatabase();
  const table = entityTable[entity];
  if (operation === 'delete' || !data) {
    await db.runAsync(
      `INSERT INTO sync_tombstones (entity,record_id,revision,deleted_at) VALUES (?,?,?,?)
       ON CONFLICT(entity,record_id) DO UPDATE SET revision=excluded.revision,deleted_at=excluded.deleted_at`,
      [entity, recordId, revision, asText(data?.deleted_at, new Date().toISOString())]
    );
    await db.runAsync(`UPDATE ${table} SET deleted_at = ?, revision = ? WHERE id = ?`, [asText(data?.deleted_at, new Date().toISOString()), revision, recordId]);
    return;
  }

  await db.runAsync('DELETE FROM sync_tombstones WHERE entity = ? AND record_id = ?', [entity, recordId]);

  if (entity === 'account') {
    await db.runAsync(
      `INSERT INTO accounts (id,name,type,opening_balance_paise,color,icon,created_at,updated_at,revision,deleted_at)
       VALUES (?,?,?,?,?,?,?,?,?,NULL) ON CONFLICT(id) DO UPDATE SET name=excluded.name,type=excluded.type,
       opening_balance_paise=excluded.opening_balance_paise,color=excluded.color,icon=excluded.icon,
       updated_at=excluded.updated_at,revision=excluded.revision,deleted_at=NULL`,
      [recordId, asText(data.name), asText(data.type), asNumber(data.opening_balance_paise), asText(data.color, '#564CE0'), asText(data.icon, 'wallet-outline'),
        asText(data.created_at), asText(data.updated_at), revision]
    );
  } else if (entity === 'category') {
    await db.runAsync(
      `INSERT INTO categories (id,name,type,icon,color,is_system,created_at,updated_at,revision,deleted_at)
       VALUES (?,?,?,?,?,?,?,?,?,NULL) ON CONFLICT(id) DO UPDATE SET name=excluded.name,type=excluded.type,
       icon=excluded.icon,color=excluded.color,is_system=excluded.is_system,updated_at=excluded.updated_at,
       revision=excluded.revision,deleted_at=NULL`,
      [recordId, asText(data.name), asText(data.type), asText(data.icon, 'folder-outline'), asText(data.color, '#64748B'), data.is_system ? 1 : 0,
        asText(data.created_at), asText(data.updated_at, asText(data.created_at)), revision]
    );
  } else {
    await db.runAsync(
      `INSERT INTO transactions (id,type,amount_paise,account_id,to_account_id,category_id,date,note,
       expense_purpose,people_count,created_at,updated_at,revision,deleted_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,NULL) ON CONFLICT(id) DO UPDATE SET type=excluded.type,
       amount_paise=excluded.amount_paise,account_id=excluded.account_id,to_account_id=excluded.to_account_id,
       category_id=excluded.category_id,date=excluded.date,note=excluded.note,expense_purpose=excluded.expense_purpose,
       people_count=excluded.people_count,updated_at=excluded.updated_at,revision=excluded.revision,deleted_at=NULL`,
      [recordId, asText(data.type), asNumber(data.amount_paise), asText(data.account_id), data.to_account_id == null ? null : asText(data.to_account_id),
        data.category_id == null ? null : asText(data.category_id), asText(data.date), data.note == null ? null : asText(data.note), data.expense_purpose == null ? null : asText(data.expense_purpose),
        data.people_count == null ? null : asNumber(data.people_count), asText(data.created_at), asText(data.updated_at), revision]
    );
  }
}

function sameBuiltIn(entity: SyncEntity, local: Record<string, unknown>, remote: Record<string, unknown> | null): boolean {
  if (!remote) return false;
  if (entity === 'category' && Boolean(local.is_system) && Boolean(remote.is_system)) {
    return ['name', 'type', 'icon', 'color'].every((key) => local[key] === remote[key]);
  }
  if (entity === 'account' && local.id === 'acc_default_cash' && remote.id === 'acc_default_cash') {
    return local.name === remote.name
      && local.type === remote.type
      && Number(local.opening_balance_paise) === Number(remote.opening_balance_paise);
  }
  return false;
}

async function handleConflicts(response: PushResponse, sent: QueuedChange[]): Promise<number> {
  const db = await getDatabase();
  const changeById = new Map(sent.map((change) => [change.change_id, change]));
  let unresolved = 0;
  for (const conflict of response.conflicts) {
    const localChange = changeById.get(conflict.changeId);
    if (!localChange) continue;
    const local = parsePayload(localChange.payload);
    if (sameBuiltIn(conflict.entity, local, conflict.serverRecord)) {
      const revision = Number(conflict.serverRecord!.revision ?? 0);
      await applyRemoteRecord(conflict.entity, conflict.id, 'upsert', conflict.serverRecord, revision);
      await db.runAsync('DELETE FROM sync_outbox WHERE change_id = ?', [conflict.changeId]);
      continue;
    }
    await db.runAsync(
      `INSERT INTO sync_conflicts (entity,record_id,server_revision,local_payload,server_payload,created_at)
       VALUES (?,?,?,?,?,?) ON CONFLICT(entity,record_id) DO UPDATE SET
       server_revision=excluded.server_revision,local_payload=excluded.local_payload,
       server_payload=excluded.server_payload,created_at=excluded.created_at`,
      [conflict.entity, conflict.id, Number(conflict.serverRecord?.revision ?? 0), localChange.payload,
        JSON.stringify(conflict.serverRecord), new Date().toISOString()]
    );
    unresolved += 1;
  }
  return unresolved;
}

async function pullChanges(accessToken: string): Promise<number> {
  const db = await getDatabase();
  const storedCursor = await db.getFirstAsync<{ value: string }>('SELECT value FROM sync_meta WHERE key = ?', ['server_cursor']);
  let cursor = Number(storedCursor?.value ?? 0);
  let applied = 0;

  while (true) {
    const page = await apiRequest<{
      changes: { cursor: number; entity: SyncEntity; id: string; operation: 'upsert' | 'delete'; revision: number; data: Record<string, unknown> | null }[];
      nextCursor: number;
      hasMore: boolean;
    }>(`/sync/pull?cursor=${cursor}&limit=${BATCH_SIZE}`, accessToken);

    for (const change of page.changes) {
      const queued = await db.getFirstAsync<{ change_id: number }>(
        'SELECT change_id FROM sync_outbox WHERE entity = ? AND record_id = ?',
        [change.entity, change.id]
      );
      const conflict = await db.getFirstAsync<{ record_id: string }>(
        'SELECT record_id FROM sync_conflicts WHERE entity = ? AND record_id = ?',
        [change.entity, change.id]
      );
      cursor = change.cursor;
      if (queued || conflict) {
        const localChange = queued ? await db.getFirstAsync<QueuedChange>(
          'SELECT change_id,entity,record_id,operation,base_revision,payload FROM sync_outbox WHERE entity = ? AND record_id = ?',
          [change.entity, change.id]
        ) : null;
        if (conflict) {
          // Keep the conflict snapshot current as the cursor moves past later server
          // edits. Otherwise choosing cloud could apply an old record permanently.
          await db.runAsync(
            `UPDATE sync_conflicts SET server_revision = ?,
             local_payload = COALESCE(?,local_payload), server_payload = ?, created_at = ?
             WHERE entity = ? AND record_id = ?`,
            [change.revision, localChange?.payload ?? null, JSON.stringify(change.data), new Date().toISOString(), change.entity, change.id]
          );
        } else if (localChange) {
          await db.runAsync(
            `INSERT INTO sync_conflicts (entity,record_id,server_revision,local_payload,server_payload,created_at)
             VALUES (?,?,?,?,?,?) ON CONFLICT(entity,record_id) DO NOTHING`,
            [change.entity, change.id, change.revision, localChange.payload, JSON.stringify(change.data), new Date().toISOString()]
          );
        }
      } else {
        await applyRemoteRecord(change.entity, change.id, change.operation, change.data, change.revision);
        applied += 1;
      }
    }

    if (page.nextCursor > cursor) cursor = page.nextCursor;
    await db.runAsync(
      `INSERT INTO sync_meta (key,value) VALUES ('server_cursor',?)
       ON CONFLICT(key) DO UPDATE SET value=excluded.value`,
      [String(cursor)]
    );
    if (!page.hasMore) break;
  }
  return applied;
}

async function performSync(session: AuthSession): Promise<{ applied: number; conflicts: number; pending: number }> {
    const db = await getDatabase();
    let conflicts = 0;
    while (true) {
      const changes = await db.getAllAsync<QueuedChange>(
        `SELECT change_id,entity,record_id,operation,base_revision,payload FROM sync_outbox
         ORDER BY CASE WHEN operation='delete' AND entity='category' THEN 3
                       WHEN entity='category' THEN 0 WHEN entity='account' THEN 1 ELSE 2 END,
                  change_id ASC LIMIT ?`,
        [BATCH_SIZE]
      );
      if (changes.length === 0) break;

      const response = await apiRequest<PushResponse>('/sync/push', session.accessToken, {
        method: 'POST',
        body: {
          changes: changes.map((change) => ({
            changeId: change.change_id,
            entity: change.entity,
            id: change.record_id,
            operation: change.operation,
            baseRevision: change.base_revision,
            ...(change.operation === 'upsert' ? { data: parsePayload(change.payload) } : {}),
          })),
        },
      });

      for (const accepted of response.accepted) {
        if (accepted.revision > 0) {
          await db.runAsync(`UPDATE ${entityTable[accepted.entity]} SET revision = ? WHERE id = ?`, [accepted.revision, accepted.id]);
        }
        const sent = changes.find((change) => change.change_id === accepted.changeId);
        if (sent) {
          const current = await db.getFirstAsync<{ operation: 'upsert' | 'delete'; payload: string }>(
            'SELECT operation, payload FROM sync_outbox WHERE change_id = ?', [accepted.changeId]
          );
          const action = actionAfterAcknowledgement(sent, current, accepted.revision);
          if (action.kind === 'delete') {
            await db.runAsync('DELETE FROM sync_outbox WHERE change_id = ?', [accepted.changeId]);
          } else if (action.kind === 'rebase') {
            // A newer local edit replaced this coalesced queue row while the request
            // was in flight. Rebase it on the server revision just acknowledged.
            await db.runAsync('UPDATE sync_outbox SET base_revision = ? WHERE change_id = ?', [action.baseRevision, accepted.changeId]);
          }
        }
      }
      conflicts += await handleConflicts(response, changes);
      if (response.accepted.length === 0) break;
    }

    const applied = await pullChanges(session.accessToken);
    const pendingRow = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) as count FROM sync_outbox');
    return { applied, conflicts, pending: pendingRow?.count ?? 0 };
}

let syncInFlight: Promise<{ applied: number; conflicts: number; pending: number }> | null = null;

export const SyncService = {
  syncNow(session: AuthSession): Promise<{ applied: number; conflicts: number; pending: number }> {
    if (syncInFlight) return syncInFlight;
    syncInFlight = performSync(session).finally(() => { syncInFlight = null; });
    return syncInFlight;
  },

  async getConflictCount(): Promise<number> {
    const db = await getDatabase();
    const result = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) as count FROM sync_conflicts');
    return result?.count ?? 0;
  },

  async getPendingCount(): Promise<number> {
    const db = await getDatabase();
    const result = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) as count FROM sync_outbox');
    return result?.count ?? 0;
  },

  async getConflicts(): Promise<SyncConflict[]> {
    const db = await getDatabase();
    return db.getAllAsync<SyncConflict>('SELECT * FROM sync_conflicts ORDER BY created_at DESC');
  },

  async resolveConflict(conflict: SyncConflict, choice: 'device' | 'cloud'): Promise<void> {
    const db = await getDatabase();
    const persistedConflict = await db.getFirstAsync<SyncConflict>(
      'SELECT * FROM sync_conflicts WHERE entity = ? AND record_id = ?',
      [conflict.entity, conflict.record_id]
    );
    if (!persistedConflict) return;
    const activeConflict = persistedConflict;
    const queued = await db.getFirstAsync<QueuedChange>(
      'SELECT change_id,entity,record_id,operation,base_revision,payload FROM sync_outbox WHERE entity = ? AND record_id = ?',
      [activeConflict.entity, activeConflict.record_id]
    );
    const local = queued ? parsePayload(queued.payload) : parsePayload(activeConflict.local_payload);
    const localOperation = conflictChoiceOperation(queued?.operation ?? null, local);
    const remote = JSON.parse(activeConflict.server_payload) as Record<string, unknown> | null;

    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM sync_outbox WHERE entity = ? AND record_id = ?', [activeConflict.entity, activeConflict.record_id]);
      if (choice === 'cloud') {
        const operation = remote && !remote.deleted_at ? 'upsert' : 'delete';
        await applyRemoteRecord(activeConflict.entity, activeConflict.record_id, operation, remote, activeConflict.server_revision);
      } else if (localOperation === 'delete') {
        await db.runAsync('DELETE FROM sync_tombstones WHERE entity = ? AND record_id = ?', [activeConflict.entity, activeConflict.record_id]);
        await db.runAsync(
          `UPDATE ${entityTable[activeConflict.entity]} SET revision = ?, deleted_at = COALESCE(deleted_at, ?) WHERE id = ?`,
          [activeConflict.server_revision, new Date().toISOString(), activeConflict.record_id]
        );
        await queueSyncChange(db, activeConflict.entity, activeConflict.record_id, 'delete', { id: activeConflict.record_id }, activeConflict.server_revision);
      } else {
        // Reapply the device's chosen payload at the cloud revision, including the
        // case where the cloud row is missing or has been tombstoned.
        await applyRemoteRecord(activeConflict.entity, activeConflict.record_id, 'upsert', local, activeConflict.server_revision);
        const current = await db.getFirstAsync<Record<string, unknown>>(
          `SELECT * FROM ${entityTable[activeConflict.entity]} WHERE id = ?`, [activeConflict.record_id]
        );
        if (current) {
          await queueSyncChange(db, activeConflict.entity, activeConflict.record_id, 'upsert', current, activeConflict.server_revision);
        }
      }
      await db.runAsync('DELETE FROM sync_conflicts WHERE entity = ? AND record_id = ?', [activeConflict.entity, activeConflict.record_id]);
    });
  },
};
