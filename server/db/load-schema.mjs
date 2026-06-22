// Carga schema.sql en la base de datos SQLite y siembra el usuario admin.
// Uso: npm run db:seed --workspace server
import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const dbFile = process.env.DATABASE_FILE || path.join(here, 'zonaudio.db');
const sql = await readFile(path.join(here, 'schema.sql'), 'utf8');

try {
  const db = new Database(dbFile);
  db.pragma('foreign_keys = ON');
  db.exec(sql);

  const passwordHash = bcrypt.hashSync('12345Zona', 10);
  db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)').run(
    'Administrador',
    'admin@gmail.com',
    passwordHash
  );

  const counts = db
    .prepare(
      'SELECT (SELECT count(*) FROM users) AS users, (SELECT count(*) FROM clients) AS clients, (SELECT count(*) FROM services) AS services'
    )
    .get();
  console.log('Esquema cargado:', counts);
  db.close();
} catch (error) {
  console.error('No se pudo cargar el esquema:', error.message);
  process.exit(1);
}
