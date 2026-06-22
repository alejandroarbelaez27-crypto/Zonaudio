import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { query } from './db.js';
import { env } from './env.js';

const TOKEN_TTL_MS = 1000 * 60 * 60 * 12;

export const authRouter = Router();

authRouter.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ message: 'Ingresa usuario y contrasena' });
    }

    const result = query(
      `
      SELECT id, name, email, password_hash AS passwordHash
      FROM users
      WHERE lower(email) = ? AND is_active = 1;
      `,
      [email]
    );

    const row = result.rows[0];

    if (!row || !bcrypt.compareSync(password, row.passwordHash)) {
      return res.status(401).json({ message: 'Usuario o contrasena incorrectos' });
    }

    const user = { id: row.id, name: row.name, email: row.email };

    res.json({
      token: signToken({ sub: user.id, email: user.email, name: user.name }),
      user
    });
  } catch (error) {
    next(error);
  }
});

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const payload = verifyToken(token);

  if (!payload) {
    return res.status(401).json({ message: 'Sesion vencida o no autorizada' });
  }

  req.user = payload;
  return next();
}

function signToken(payload) {
  const body = {
    ...payload,
    exp: Date.now() + TOKEN_TTL_MS
  };
  const encoded = base64Url(JSON.stringify(body));
  const signature = signatureFor(encoded);

  return `${encoded}.${signature}`;
}

function verifyToken(token) {
  const [encoded, signature] = token.split('.');

  if (!encoded || !signature || signature !== signatureFor(encoded)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    return payload.exp > Date.now() ? payload : null;
  } catch {
    return null;
  }
}

function signatureFor(value) {
  return crypto.createHmac('sha256', env.AUTH_SECRET).update(value).digest('base64url');
}

function base64Url(value) {
  return Buffer.from(value).toString('base64url');
}
