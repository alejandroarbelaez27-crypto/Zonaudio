import Database from 'better-sqlite3';
import { env } from './env.js';

export const db = new Database(env.DATABASE_FILE);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Envoltura que imita la forma { rows } del cliente pg para minimizar cambios
// en las rutas. Usa placeholders posicionales de SQLite ("?", no "$1").
export function query(text, params = []) {
  const startedAt = Date.now();
  const stmt = db.prepare(text);
  const result = stmt.reader ? { rows: stmt.all(...params) } : runWrite(stmt, params);
  const duration = Date.now() - startedAt;

  if (env.NODE_ENV !== 'production' && duration > 300) {
    console.warn(`Slow query (${duration}ms): ${text}`);
  }

  return result;
}

function runWrite(stmt, params) {
  const info = stmt.run(...params);
  return { rows: [], rowCount: info.changes, lastInsertRowid: info.lastInsertRowid };
}
