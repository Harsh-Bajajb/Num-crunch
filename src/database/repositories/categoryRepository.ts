import { getDatabase } from '../db';
import { Category, CategoryType, CreateCategoryInput, UpdateCategoryInput } from '../../types/category';
import { queueCurrentRecord, queueLocalDelete, queueSyncChange } from '../../services/syncQueue';

export class CategoryRepository {
  static async getAll(type?: CategoryType): Promise<Category[]> {
    const db = await getDatabase();
    if (type) {
      return await db.getAllAsync<Category>(
        'SELECT * FROM categories WHERE type = ? AND deleted_at IS NULL ORDER BY is_system DESC, name ASC',
        [type]
      );
    }
    return await db.getAllAsync<Category>('SELECT * FROM categories WHERE deleted_at IS NULL ORDER BY type ASC, is_system DESC, name ASC');
  }

  static async getById(id: string): Promise<Category | null> {
    const db = await getDatabase();
    const result = await db.getFirstAsync<Category>('SELECT * FROM categories WHERE id = ? AND deleted_at IS NULL', [id]);
    return result || null;
  }

  static async create(input: CreateCategoryInput): Promise<Category> {
    const db = await getDatabase();
    const id = `cat_${input.type.substring(0, 3)}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();
    const icon = input.icon || (input.type === 'income' ? 'wallet-outline' : 'folder-outline');
    const color = input.color || (input.type === 'income' ? '#16A34A' : '#64748B');

    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `INSERT INTO categories (id, name, type, icon, color, is_system, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
        [id, input.name.trim(), input.type, icon, color, now, now]
      );
      await queueCurrentRecord(db, 'category', id);
    });

    const created = await this.getById(id);
    if (!created) {
      throw new Error('Failed to retrieve created category.');
    }
    return created;
  }

  static async update(input: UpdateCategoryInput): Promise<Category> {
    const db = await getDatabase();
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `UPDATE categories
         SET name = ?, icon = COALESCE(?, icon), color = COALESCE(?, color), updated_at = ?
         WHERE id = ?`,
        [input.name.trim(), input.icon || null, input.color || null, new Date().toISOString(), input.id]
      );
      await queueCurrentRecord(db, 'category', input.id);
    });

    const updated = await this.getById(input.id);
    if (!updated) {
      throw new Error(`Category with id ${input.id} not found.`);
    }
    return updated;
  }

  static async delete(id: string): Promise<boolean> {
    const db = await getDatabase();
    const category = await this.getById(id);
    if (!category) {
      throw new Error('Category not found.');
    }
    if (category.is_system === 1) {
      throw new Error('Default system categories cannot be deleted.');
    }

    const categoryRevision = await db.getFirstAsync<{ revision: number }>('SELECT revision FROM categories WHERE id = ?', [id]);
    const affectedTransactions = await db.getAllAsync<{ id: string }>('SELECT id FROM transactions WHERE category_id = ? AND deleted_at IS NULL', [id]);
    await db.withTransactionAsync(async () => {
      await db.runAsync('UPDATE transactions SET category_id = NULL WHERE category_id = ?', [id]);
      await queueLocalDelete(db, 'category', id);
      for (const transaction of affectedTransactions) {
        await queueCurrentRecord(db, 'transaction', transaction.id);
      }
      await queueSyncChange(db, 'category', id, 'delete', { id }, categoryRevision?.revision ?? 0);
      await db.runAsync('UPDATE categories SET deleted_at = ?, revision = revision + 1 WHERE id = ?', [new Date().toISOString(), id]);
    });
    return true;
  }
}
