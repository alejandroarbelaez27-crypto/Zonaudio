import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

const clientOrigins = (process.env.CLIENT_ORIGINS || process.env.CLIENT_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean);

// Render inyecta RENDER_EXTERNAL_URL con la URL publica del servicio; al ser
// deploy de un solo servicio, el frontend la usa como origen de sus peticiones.
if (process.env.RENDER_EXTERNAL_URL) {
  clientOrigins.push(process.env.RENDER_EXTERNAL_URL);
}

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT || 4000),
  DATABASE_FILE: process.env.DATABASE_FILE || path.join(here, '..', 'db', 'zonaudio.db'),
  AUTH_SECRET: process.env.AUTH_SECRET || 'zonaudio-dev-secret-change-me',
  CLIENT_ORIGINS: clientOrigins
};
