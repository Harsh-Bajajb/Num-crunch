import { SQLiteDatabase } from 'expo-sqlite';
import { MIGRATIONS } from '../migrations';

describe('local schema migrations', () => {
  it('uses a contiguous, increasing migration version sequence', () => {
    expect(MIGRATIONS.map(({ version }) => version)).toEqual(
      Array.from({ length: MIGRATIONS.length }, (_, index) => index + 1)
    );
  });

  it('backfills updated_at for existing categories without dropping rows', async () => {
    const execAsync = jest.fn(async () => undefined);
    const migration = MIGRATIONS.find(({ version }) => version === 7);
    expect(migration).toBeDefined();
    await migration!.up({ execAsync } as unknown as SQLiteDatabase);

    expect(execAsync.mock.calls[0]?.[0]).toContain('UPDATE categories SET updated_at = created_at');
  });

  it('installs insert and update guards for all finance entities', async () => {
    const execAsync = jest.fn(async () => undefined);
    const migration = MIGRATIONS.find(({ version }) => version === 8);
    expect(migration).toBeDefined();
    await migration!.up({ execAsync } as unknown as SQLiteDatabase);
    const sql = execAsync.mock.calls[0]?.[0] as string;

    for (const name of [
      'validate_account_insert', 'validate_account_update',
      'validate_category_insert', 'validate_category_update',
      'validate_transaction_insert', 'validate_transaction_update',
    ]) {
      expect(sql).toContain(name);
    }
    expect(sql).toContain("NEW.amount_paise <= 0");
    expect(sql).toContain("NEW.to_account_id = NEW.account_id");
    expect(sql).toContain("NEW.people_count < 2");
  });

});
