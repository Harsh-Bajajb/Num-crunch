export type OutboxOperation = 'upsert' | 'delete';

export interface SentOutboxChange {
  operation: OutboxOperation;
  payload: string;
}

export type CurrentOutboxChange = SentOutboxChange;

export type AcknowledgementAction =
  | { kind: 'delete' }
  | { kind: 'rebase'; baseRevision: number }
  | { kind: 'keep' };

/** Decide what to do when an acknowledgement races a newer local edit. */
export function actionAfterAcknowledgement(
  sent: SentOutboxChange,
  current: CurrentOutboxChange | null,
  acceptedRevision: number
): AcknowledgementAction {
  if (!current) return { kind: 'keep' };
  if (current.operation === sent.operation && current.payload === sent.payload) {
    return { kind: 'delete' };
  }
  return { kind: 'rebase', baseRevision: acceptedRevision };
}

export function conflictChoiceOperation(
  queuedOperation: OutboxOperation | null,
  localPayload: Record<string, unknown>
): OutboxOperation {
  if (queuedOperation) return queuedOperation;
  return localPayload.deleted_at ? 'delete' : 'upsert';
}
