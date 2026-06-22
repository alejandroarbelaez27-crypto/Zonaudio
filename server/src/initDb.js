// Siembra automatica al arrancar. Util en hosting efimero (p. ej. Render free):
// si el archivo SQLite se perdio en un redeploy/reinicio, recrea el esquema y
// el usuario admin. Es NO destructivo: si las tablas ya existen, no toca nada.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { db } from './db.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const schemaPath = path.join(here, '..', 'db', 'schema.sql');

export function ensureSeed() {
  const hasUsers = db
    .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'users'")
    .get();

  if (hasUsers) {
    return false;
  }

  db.exec(readFileSync(schemaPath, 'utf8'));
  const passwordHash = bcrypt.hashSync('12345Zona', 10);
  db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)').run(
    'Administrador',
    'admin@gmail.com',
    passwordHash
  );

  return true;
}
