-- Esquema SQLite para Zona Audio.
-- Destructivo: elimina y recrea services, clients, users y vuelve a sembrar
-- los datos de demostracion. El usuario admin se inserta desde load-schema.mjs
-- porque su contrasena se hashea con bcrypt en Node (SQLite no trae pgcrypto).
-- Los ids se autogeneran con lower(hex(randomblob(16))) salvo en los seeds,
-- donde se fijan para poder enlazar servicios con sus clientes.

DROP TABLE IF EXISTS services;
DROP TABLE IF EXISTS clients;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE clients (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  plate TEXT NOT NULL,
  vehicle_model TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE services (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  value NUMERIC NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('pendiente', 'completado', 'garantia')),
  notes TEXT NOT NULL DEFAULT '',
  service_date TEXT NOT NULL DEFAULT (date('now')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX services_client_id_idx ON services(client_id);
CREATE INDEX services_status_idx ON services(status);
CREATE INDEX services_service_date_idx ON services(service_date DESC);

INSERT INTO clients (id, name, phone, plate, vehicle_model)
VALUES
  ('00000000-0000-0000-0000-000000000001', 'Carlos Perez', '300 123 4567', 'ABC 123', 'Toyota Corolla 2020'),
  ('00000000-0000-0000-0000-000000000002', 'Andrea Molina', '310 555 2200', 'KLM 551', 'Chevrolet Spark GT 2020'),
  ('00000000-0000-0000-0000-000000000003', 'Jorge Ramirez', '315 888 9044', 'RNS 882', 'Mazda 3 2018');

INSERT INTO services (client_id, description, value, status, notes, service_date)
VALUES
  ('00000000-0000-0000-0000-000000000001', 'Instalacion de amplificador Pioneer', 680000, 'completado', 'Incluye ajuste de ganancia y prueba final.', date('now', '-12 days')),
  ('00000000-0000-0000-0000-000000000001', 'Revision de ruido en parlantes delanteros', 90000, 'pendiente', 'Revisar cableado de puerta derecha.', date('now', '-2 days')),
  ('00000000-0000-0000-0000-000000000002', 'Pantalla Android con camara de reversa', 1250000, 'completado', 'Cliente solicita conservar mandos del timon.', date('now', '-7 days')),
  ('00000000-0000-0000-0000-000000000003', 'Garantia de subwoofer', 0, 'garantia', 'Validar bobina y caja acustica.', date('now', '-1 days'));
