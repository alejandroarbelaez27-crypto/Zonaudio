import { Router } from 'express';
import { db, query } from '../db.js';
import { createClientSchema, createServiceSchema, serviceStatusSchema } from '../validation.js';

export const clientsRouter = Router();

clientsRouter.get('/', (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const status = req.query.status ? serviceStatusSchema.parse(req.query.status) : null;
    const params = [];
    const conditions = [];

    if (search) {
      const like = `%${search.toLowerCase()}%`;
      params.push(like, like, like, like);
      conditions.push(`(
        lower(c.name) LIKE ?
        OR lower(c.phone) LIKE ?
        OR lower(c.plate) LIKE ?
        OR lower(c.vehicle_model) LIKE ?
      )`);
    }

    if (status) {
      params.push(status);
      conditions.push(`EXISTS (
        SELECT 1 FROM services sx
        WHERE sx.client_id = c.id AND sx.status = ?
      )`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = query(
      `
      SELECT
        c.id,
        c.name,
        c.phone,
        c.plate,
        c.vehicle_model AS vehicleModel,
        c.created_at AS createdAt,
        (
          SELECT json_group_array(json_object(
            'id', s.id,
            'description', s.description,
            'value', s.value,
            'status', s.status,
            'notes', s.notes,
            'serviceDate', s.service_date,
            'createdAt', s.created_at
          ))
          FROM (
            SELECT * FROM services
            WHERE client_id = c.id
            ORDER BY service_date DESC, id DESC
          ) s
        ) AS services
      FROM clients c
      ${where}
      ORDER BY c.created_at DESC;
      `,
      params
    );

    const clients = result.rows.map(row => ({
      ...row,
      services: JSON.parse(row.services)
    }));

    res.json(clients);
  } catch (error) {
    next(error);
  }
});

clientsRouter.post('/', (req, res, next) => {
  try {
    const data = createClientSchema.parse(req.body);

    const created = db.transaction(() => {
      const client = db
        .prepare(
          `
          INSERT INTO clients (name, phone, plate, vehicle_model)
          VALUES (?, ?, ?, ?)
          RETURNING id, name, phone, plate, vehicle_model AS vehicleModel, created_at AS createdAt;
          `
        )
        .get(data.name, data.phone, data.plate, data.vehicleModel);

      if (data.firstService) {
        db.prepare(
          `
          INSERT INTO services (client_id, description, value, status, notes)
          VALUES (?, ?, ?, ?, ?);
          `
        ).run(
          client.id,
          data.firstService.description,
          data.firstService.value,
          data.firstService.status,
          data.firstService.notes
        );
      }

      return client;
    })();

    res.status(201).json(created);
  } catch (error) {
    next(error);
  }
});

clientsRouter.post('/:clientId/services', (req, res, next) => {
  try {
    const clientId = req.params.clientId;
    const data = createServiceSchema.parse(req.body);
    const result = query(
      `
      INSERT INTO services (client_id, description, value, status, notes)
      VALUES (?, ?, ?, ?, ?)
      RETURNING id, description, value, status, notes, service_date AS serviceDate, created_at AS createdAt;
      `,
      [clientId, data.description, data.value, data.status, data.notes]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});
