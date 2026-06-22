# Zona Audio

Proyecto base profesional para administrar clientes, vehiculos y servicios de Zona Audio.

## Arquitectura

- `client/`: aplicacion React con Vite.
- `server/`: API REST con Node.js, Express y SQLite (via `better-sqlite3`).
- `server/db/schema.sql`: tablas, indices y datos semilla para SQLite.

## Requisitos

- Node.js 20 o superior.

## Configuracion rapida

1. Copia las variables de entorno:

```powershell
Copy-Item server/.env.example server/.env
Copy-Item client/.env.example client/.env
```

2. Instala dependencias:

```powershell
npm install
```

3. Crea y siembra la base de datos (genera el archivo `server/db/zonaudio.db`):

```powershell
npm run db:seed --workspace server
```

4. Arranca todo:

```powershell
npm run dev
```

Frontend: http://localhost:5173
API: http://localhost:4000

## Despliegue en Render

El proyecto incluye [`render.yaml`](render.yaml): un solo **Web Service** que compila el frontend (Vite) y lo sirve junto a la API Express en el mismo dominio.

Pasos:

1. Sube el repo a GitHub/GitLab.
2. En Render: **New > Blueprint** y selecciona el repo. Render lee `render.yaml` y crea el servicio.
3. Deploy. La app queda en `https://<nombre>.onrender.com` (frontend y API juntos).

Detalles de la configuracion:

- **Build:** `npm install && npm run build --workspace client` → genera `client/dist`.
- **Start:** `npm run start` → Express sirve `client/dist` + la API. El frontend consume la API con ruta relativa `/api` (ver `client/.env.production`).
- **Auth:** `AUTH_SECRET` se genera automaticamente en Render (`generateValue`).
- **Origen:** Render inyecta `RENDER_EXTERNAL_URL`, que el server agrega a los origenes permitidos por CORS.

> **Datos (importante):** en el plan free el disco es efimero. La base SQLite se siembra sola al arrancar (usuario admin + datos demo) y **se resetea en cada deploy o reinicio** — sirve para demo, no para datos reales. El plan free tambien duerme el servicio tras inactividad, asi que la primera carga puede tardar ~1 min. Para datos persistentes se necesita un plan de pago con disco, o migrar a una base gestionada.

Login demo: **admin@gmail.com** / **12345Zona**

## Funciones incluidas

- Dashboard con clientes, servicios, pendientes e ingresos.
- Busqueda por cliente, telefono, placa o modelo.
- Filtro por estado de servicio.
- Registro de clientes con primer servicio.
- Detalle de cliente con historial completo.
- API REST con persistencia real en SQLite.
echo "# Zonaudio" >> README.md
git init
git add README.md
git commit -m "first commit"
git branch -M main
git remote add origin https://github.com/alejandroarbelaez27-crypto/Zonaudio.git
git push -u origin main