import { actionAfterAcknowledgement, conflictChoiceOperation } from '../syncProtocol';

describe('outbox acknowledgement races', () => {
  it('removes a queue row when the acknowledged payload is still current', () => {
    expect(actionAfterAcknowledgement(
      { operation: 'upsert', payload: '{"name":"old"}' },
      { operation: 'upsert', payload: '{"name":"old"}' },
      4
    )).toEqual({ kind: 'delete' });
  });

  it('preserves and rebases a newer edit made while the request was in flight', () => {
    expect(actionAfterAcknowledgement(
      { operation: 'upsert', payload: '{"name":"old"}' },
      { operation: 'upsert', payload: '{"name":"new"}' },
      4
    )).toEqual({ kind: 'rebase', baseRevision: 4 });
  });

  it('preserves and rebases a delete that replaced an in-flight update', () => {
    expect(actionAfterAcknowledgement(
      { operation: 'upsert', payload: '{"name":"old"}' },
      { operation: 'delete', payload: '{"id":"a1"}' },
      5
    )).toEqual({ kind: 'rebase', baseRevision: 5 });
  });

  it('keeps the queue unchanged when another operation already removed the row', () => {
    expect(actionAfterAcknowledgement(
      { operation: 'delete', payload: '{"id":"a1"}' }, null, 5
    )).toEqual({ kind: 'keep' });
  });
});

describe('conflict resolution choice', () => {
  it('uses the queued operation as the source of truth', () => {
    expect(conflictChoiceOperation('delete', { id: 't1' })).toBe('delete');
    expect(conflictChoiceOperation('upsert', { id: 't1', deleted_at: null })).toBe('upsert');
  });

  it('falls back to the stored payload when an outbox row is unavailable', () => {
    expect(conflictChoiceOperation(null, { id: 't1' })).toBe('upsert');
    expect(conflictChoiceOperation(null, { id: 't1', deleted_at: '2026-01-01T00:00:00Z' })).toBe('delete');
  });
});
