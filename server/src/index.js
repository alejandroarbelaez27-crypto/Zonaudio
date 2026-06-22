import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { ZodError } from 'zod';
import { authRouter, requireAuth } from './auth.js';
import { env } from './env.js';
import { ensureSeed } from './initDb.js';
import { clientsRouter } from './routes/clients.js';
import { statsRouter } from './routes/stats.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.join(here, '..', '..', 'client', 'dist');

const app = express();

app.use(
  cors({
    origin(origin, callback) {
      const isLocalDevOrigin = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin || '');

      if (!origin || isLocalDevOrigin || env.CLIENT_ORIGINS.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error(`Origen no permitido por CORS: ${origin}`));
    }
  })
);
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'zonaudio-api' });
});

app.use('/api/auth', authRouter);
app.use('/api/clients', requireAuth, clientsRouter);
app.use('/api/stats', requireAuth, statsRouter);

// En produccion (deploy de un solo servicio) Express sirve el frontend ya
// compilado. En desarrollo client/dist no existe y Vite sirve en :5173.
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  if (err instanceof ZodError) {
    return res.status(400).json({
      message: 'Datos invalidos',
      issues: err.issues
    });
  }

  console.error(err);
  return res.status(500).json({ message: 'Error interno del servidor' });
});

if (ensureSeed()) {
  console.log('Base de datos vacia: esquema y datos demo sembrados automaticamente.');
}

app.listen(env.PORT, () => {
  console.log(`Zona Audio API escuchando en el puerto ${env.PORT}`);
});
