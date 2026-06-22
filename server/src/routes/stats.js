import { Router } from 'express';
import { query } from '../db.js';

export const statsRouter = Router();

statsRouter.get('/', (_req, res, next) => {
  try {
    const result = query(`
      SELECT
        (SELECT count(*) FROM clients) AS clients,
        (SELECT count(*) FROM services) AS services,
        (SELECT count(*) FROM services WHERE status = 'pendiente') AS pending,
        (SELECT COALESCE(sum(value), 0) FROM services WHERE status = 'completado') AS revenue,
        (SELECT COALESCE(sum(value), 0) FROM services WHERE status = 'pendiente') AS pendingValue;
    `);

    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});
