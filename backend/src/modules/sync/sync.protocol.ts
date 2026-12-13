type Entity = 'account' | 'category' | 'transaction';

export function serverRecordMatches(
  entity: Entity,
  data: Record<string, unknown>,
  current: Record<string, unknown> | null
): boolean {
  if (!current || current.deleted_at) return false;
  const fields: Record<Entity, string[]> = {
    account: ['id', 'name', 'type', 'opening_balance_paise', 'color', 'icon'],
    category: ['id', 'name', 'type', 'icon', 'color', 'is_system'],
    transaction: [
      'id', 'type', 'amount_paise', 'account_id', 'to_account_id', 'category_id',
      'date', 'note', 'expense_purpose', 'people_count',
    ],
  };

  return fields[entity].every((field) => {
    const incoming = data[field] ?? null;
    const existing = current[field] ?? null;
    if (field.endsWith('_paise')) return Number(incoming) === Number(existing);
    if (field === 'is_system') return Boolean(incoming) === Boolean(existing);
    return incoming === existing;
  });
}
