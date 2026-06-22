import React, { useEffect, useMemo, useState } from 'react';
import {
  BadgeDollarSign,
  Car,
  CheckCircle2,
  Clock3,
  Headphones,
  LayoutDashboard,
  Plus,
  Search,
  LogOut,
  ShieldCheck,
  UserRound,
  Wrench
} from 'lucide-react';
import { api } from './api.js';
import { formatCurrency, formatDate, initials } from './format.js';

const fallbackClients = [
  {
    id: 'demo-1',
    name: 'Carlos Perez',
    phone: '300 123 4567',
    plate: 'ABC 123',
    vehicleModel: 'Toyota Corolla 2020',
    services: [
      {
        id: 'svc-1',
        description: 'Instalacion de amplificador Pioneer',
        value: 680000,
        status: 'completado',
        notes: 'Ajuste de ganancia y prueba final.',
        serviceDate: new Date().toISOString()
      },
      {
        id: 'svc-2',
        description: 'Revision de ruido en parlantes delanteros',
        value: 90000,
        status: 'pendiente',
        notes: 'Revisar cableado de puerta derecha.',
        serviceDate: new Date().toISOString()
      }
    ]
  },
  {
    id: 'demo-2',
    name: 'Andrea Molina',
    phone: '310 555 2200',
    plate: 'KLM 551',
    vehicleModel: 'Chevrolet Spark GT 2020',
    services: [
      {
        id: 'svc-3',
        description: 'Pantalla Android con camara de reversa',
        value: 1250000,
        status: 'completado',
        notes: 'Conservar mandos del timon.',
        serviceDate: new Date().toISOString()
      }
    ]
  }
];

const emptyForm = {
  name: '',
  phone: '',
  plate: '',
  vehicleModel: '',
  description: '',
  value: '',
  status: 'pendiente',
  notes: ''
};

const statusLabels = {
  pendiente: 'Pendiente',
  completado: 'Completado',
  garantia: 'Garantia'
};

export function App() {
  const [session, setSession] = useState(() => {
    const token = localStorage.getItem('zonaudio_token');
    const user = localStorage.getItem('zonaudio_user');
    return token && user ? { token, user: JSON.parse(user) } : null;
  });
  const [clients, setClients] = useState([]);
  const [stats, setStats] = useState({ clients: 0, services: 0, pending: 0, revenue: 0, pendingValue: 0 });
  const [activeView, setActiveView] = useState('clientes');
  const [activeFilter, setActiveFilter] = useState('');
  const [search, setSearch] = useState('');
  const [selectedClient, setSelectedClient] = useState(null);
  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [loginForm, setLoginForm] = useState({ email: 'admin@gmail.com', password: '' });
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isOfflineDemo, setIsOfflineDemo] = useState(false);

  useEffect(() => {
    if (session) {
      loadData();
    }
  }, [session]);

  async function loadData(params = {}) {
    try {
      const [clientsData, statsData] = await Promise.all([api.getClients(params), api.getStats()]);
      setClients(clientsData);
      setStats(statsData);
      setIsOfflineDemo(false);
    } catch (error) {
      if (error.status === 401) {
        logout();
        return;
      }

      const demoStats = buildStats(fallbackClients);
      setClients(fallbackClients);
      setStats(demoStats);
      setIsOfflineDemo(true);
    }
  }

  useEffect(() => {
    if (!session) return undefined;

    const timeout = setTimeout(() => {
      loadData({ search, status: activeFilter });
    }, 250);

    return () => clearTimeout(timeout);
  }, [search, activeFilter, session]);

  const allServices = useMemo(
    () =>
      clients
        .flatMap(client => client.services.map(service => ({ ...service, client })))
        .sort((a, b) => new Date(b.serviceDate) - new Date(a.serviceDate)),
    [clients]
  );

  const topClients = useMemo(
    () =>
      [...clients]
        .map(client => ({
          ...client,
          revenue: client.services
            .filter(service => service.status === 'completado')
            .reduce((sum, service) => sum + Number(service.value), 0)
        }))
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 5),
    [clients]
  );

  function updateForm(field, value) {
    setForm(current => ({ ...current, [field]: value }));
    setFormError('');
  }

  async function handleLogin(event) {
    event.preventDefault();
    setLoginError('');
    setIsLoggingIn(true);

    try {
      const result = await api.login(loginForm);
      localStorage.setItem('zonaudio_token', result.token);
      localStorage.setItem('zonaudio_user', JSON.stringify(result.user));
      setSession(result);
    } catch (error) {
      setLoginError(error.message || 'No se pudo iniciar sesion');
    } finally {
      setIsLoggingIn(false);
    }
  }

  function logout() {
    localStorage.removeItem('zonaudio_token');
    localStorage.removeItem('zonaudio_user');
    setSession(null);
    setClients([]);
    setSelectedClient(null);
  }

  async function handleCreateClient(event) {
    event.preventDefault();
    setFormError('');

    const requiredFields = [
      ['name', 'nombre'],
      ['phone', 'telefono'],
      ['plate', 'placa'],
      ['vehicleModel', 'modelo']
    ];
    const missingField = requiredFields.find(([field]) => !form[field].trim());

    if (missingField) {
      setFormError(`Completa el campo ${missingField[1]} para guardar el cliente.`);
      return;
    }

    const payload = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      plate: form.plate.trim(),
      vehicleModel: form.vehicleModel.trim(),
      firstService: form.description.trim()
        ? {
            description: form.description.trim(),
            value: Number(form.value || 0),
            status: form.status,
            notes: form.notes.trim()
          }
        : undefined
    };

    try {
      setIsSaving(true);

      if (isOfflineDemo) {
        const created = {
          id: crypto.randomUUID(),
          name: payload.name,
          phone: payload.phone,
          plate: payload.plate.toUpperCase(),
          vehicleModel: payload.vehicleModel,
          services: payload.firstService
            ? [{ id: crypto.randomUUID(), ...payload.firstService, serviceDate: new Date().toISOString() }]
            : []
        };
        const nextClients = [created, ...clients];
        setClients(nextClients);
        setStats(buildStats(nextClients));
      } else {
        await api.createClient(payload);
        await loadData({ search, status: activeFilter });
      }

      setForm(emptyForm);
      setIsClientModalOpen(false);
    } catch (error) {
      setFormError(error.message || 'No se pudo guardar el cliente. Revisa la API e intenta de nuevo.');
    } finally {
      setIsSaving(false);
    }
  }

  if (!session) {
    return (
      <main className="login-page">
        <form className="login-card" onSubmit={handleLogin}>
          <div className="brand login-brand">
            <div className="brand-icon"><Headphones size={23} /></div>
            <div>
              <strong>Zona Audio</strong>
              <span>Acceso privado</span>
            </div>
          </div>

          <div className="login-title">
            <h1>Iniciar sesion</h1>
            <p>Ingresa con el usuario autorizado del negocio.</p>
          </div>

          <label>
            Usuario
            <input
              type="email"
              value={loginForm.email}
              onChange={event => setLoginForm(current => ({ ...current, email: event.target.value }))}
              autoComplete="username"
              required
            />
          </label>

          <label>
            Contrasena
            <input
              type="password"
              value={loginForm.password}
              onChange={event => setLoginForm(current => ({ ...current, password: event.target.value }))}
              autoComplete="current-password"
              required
            />
          </label>

          {loginError && <div className="form-error">{loginError}</div>}

          <button className="primary-button full" type="submit" disabled={isLoggingIn}>
            {isLoggingIn ? 'Entrando...' : 'Entrar'}
          </button>
        </form>
      </main>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon"><Headphones size={23} /></div>
          <div>
            <strong>Zona Audio</strong>
            <span>Historial tecnico</span>
          </div>
        </div>

        <nav className="nav">
          <span className="nav-label">Operacion</span>
          <button className={activeView === 'clientes' ? 'active' : ''} onClick={() => setActiveView('clientes')}>
            <UserRound size={18} /> Clientes
          </button>
          <button className={activeView === 'servicios' ? 'active' : ''} onClick={() => setActiveView('servicios')}>
            <Wrench size={18} /> Servicios
          </button>
          <button className={activeView === 'resumen' ? 'active' : ''} onClick={() => setActiveView('resumen')}>
            <LayoutDashboard size={18} /> Resumen
          </button>
        </nav>

        <div className="sidebar-stats">
          <div>
            <span>Ingresos completados</span>
            <strong>{formatCurrency(stats.revenue)}</strong>
          </div>
          <div>
            <span>Servicios pendientes</span>
            <strong>{stats.pending}</strong>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <h1>{viewTitle(activeView)}</h1>
          <label className="search">
            <Search size={16} />
            <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar cliente, placa, telefono..." />
          </label>
          <button className="primary-button" onClick={() => setIsClientModalOpen(true)}>
            <Plus size={18} /> Nuevo cliente
          </button>
          <button className="icon-button" onClick={logout} title="Cerrar sesion" aria-label="Cerrar sesion">
            <LogOut size={18} />
          </button>
        </header>

        {isOfflineDemo && (
          <div className="notice">
            API no disponible. Estas viendo datos demo; al conectar la base de datos se guardara de forma permanente.
          </div>
        )}

        <section className="stats-grid">
          <Metric icon={<UserRound />} label="Clientes" value={stats.clients} />
          <Metric icon={<Wrench />} label="Servicios" value={stats.services} />
          <Metric icon={<Clock3 />} label="Pendientes" value={stats.pending} />
          <Metric icon={<BadgeDollarSign />} label="Ingresos" value={formatCurrency(stats.revenue)} />
        </section>

        {activeView === 'clientes' && (
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Clientes registrados</h2>
                <p>{clients.length} resultados</p>
              </div>
              <div className="filters">
                {['', 'pendiente', 'completado', 'garantia'].map(status => (
                  <button key={status || 'todos'} className={activeFilter === status ? 'active' : ''} onClick={() => setActiveFilter(status)}>
                    {status ? statusLabels[status] : 'Todos'}
                  </button>
                ))}
              </div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Cliente</th>
                    <th>Vehiculo</th>
                    <th>Ultimo servicio</th>
                    <th>Estado</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {clients.map(client => {
                    const lastService = client.services[0];
                    const total = client.services
                      .filter(service => service.status === 'completado')
                      .reduce((sum, service) => sum + Number(service.value), 0);

                    return (
                      <tr key={client.id} onClick={() => setSelectedClient(client)}>
                        <td>
                          <div className="client-cell">
                            <span className="avatar">{initials(client.name)}</span>
                            <div>
                              <strong>{client.name}</strong>
                              <small>{client.phone}</small>
                            </div>
                          </div>
                        </td>
                        <td>
                          <strong>{client.plate}</strong>
                          <small>{client.vehicleModel}</small>
                        </td>
                        <td>{lastService?.description || 'Sin servicios'}</td>
                        <td><StatusBadge status={lastService?.status || 'pendiente'} /></td>
                        <td>{formatCurrency(total)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeView === 'servicios' && (
          <section className="services-list">
            {allServices.map(service => (
              <article className="service-card" key={service.id}>
                <div className="service-icon"><Wrench size={18} /></div>
                <div>
                  <div className="service-title">
                    <strong>{service.description}</strong>
                    <StatusBadge status={service.status} />
                  </div>
                  <p>{service.client.name} · {service.client.plate} · {formatDate(service.serviceDate)}</p>
                  <span>{service.notes || 'Sin observaciones'}</span>
                </div>
                <strong>{formatCurrency(service.value)}</strong>
              </article>
            ))}
          </section>
        )}

        {activeView === 'resumen' && (
          <section className="summary-grid">
            <div className="panel">
              <div className="panel-head">
                <div>
                  <h2>Clientes con mayor facturacion</h2>
                  <p>Servicios completados</p>
                </div>
              </div>
              <div className="ranking">
                {topClients.map((client, index) => (
                  <div key={client.id} className="rank-row">
                    <span>{index + 1}</span>
                    <strong>{client.name}</strong>
                    <div><i style={{ width: `${Math.max(8, (client.revenue / Math.max(topClients[0]?.revenue || 1, 1)) * 100)}%` }} /></div>
                    <b>{formatCurrency(client.revenue)}</b>
                  </div>
                ))}
              </div>
            </div>
            <div className="panel money-panel">
              <ShieldCheck size={34} />
              <span>Valor pendiente por cerrar</span>
              <strong>{formatCurrency(stats.pendingValue)}</strong>
              <p>Prioriza estos trabajos para mejorar caja y seguimiento de garantias.</p>
            </div>
          </section>
        )}
      </main>

      {isClientModalOpen && (
        <div className="overlay" onMouseDown={() => setIsClientModalOpen(false)}>
          <form className="modal" onSubmit={handleCreateClient} onMouseDown={event => event.stopPropagation()} noValidate>
            <div className="modal-head">
              <h2>Nuevo cliente</h2>
              <button type="button" onClick={() => setIsClientModalOpen(false)}>Cerrar</button>
            </div>
            <div className="form-grid">
              <Field label="Nombre" value={form.name} onChange={value => updateForm('name', value)} required />
              <Field label="Telefono" value={form.phone} onChange={value => updateForm('phone', value)} required />
              <Field label="Placa" value={form.plate} onChange={value => updateForm('plate', value.toUpperCase())} required />
              <Field label="Modelo" value={form.vehicleModel} onChange={value => updateForm('vehicleModel', value)} required />
              <Field className="wide" label="Servicio inicial" value={form.description} onChange={value => updateForm('description', value)} />
              <Field label="Valor" type="number" value={form.value} onChange={value => updateForm('value', value)} />
              <label>
                Estado
                <select value={form.status} onChange={event => updateForm('status', event.target.value)}>
                  <option value="pendiente">Pendiente</option>
                  <option value="completado">Completado</option>
                  <option value="garantia">Garantia</option>
                </select>
              </label>
              <label className="wide">
                Observaciones
                <textarea value={form.notes} onChange={event => updateForm('notes', event.target.value)} />
              </label>
            </div>
            {formError && <div className="form-error">{formError}</div>}
            <button className="primary-button full" type="submit" disabled={isSaving}>
              {isSaving ? 'Guardando...' : 'Guardar cliente'}
            </button>
          </form>
        </div>
      )}

      {selectedClient && (
        <div className="overlay" onMouseDown={() => setSelectedClient(null)}>
          <aside className="detail" onMouseDown={event => event.stopPropagation()}>
            <div className="detail-head">
              <span className="avatar large">{initials(selectedClient.name)}</span>
              <div>
                <h2>{selectedClient.name}</h2>
                <p>{selectedClient.phone}</p>
              </div>
            </div>
            <div className="detail-grid">
              <span><Car size={16} /> {selectedClient.plate}</span>
              <span><Headphones size={16} /> {selectedClient.vehicleModel}</span>
            </div>
            <h3>Historial</h3>
            {selectedClient.services.map(service => (
              <article className="history-item" key={service.id}>
                <div>
                  <strong>{service.description}</strong>
                  <p>{formatDate(service.serviceDate)} · {service.notes || 'Sin observaciones'}</p>
                </div>
                <StatusBadge status={service.status} />
                <b>{formatCurrency(service.value)}</b>
              </article>
            ))}
          </aside>
        </div>
      )}
    </div>
  );
}

function Metric({ icon, label, value }) {
  return (
    <article className="metric">
      <span>{icon}</span>
      <small>{label}</small>
      <strong>{value}</strong>
    </article>
  );
}

function Field({ label, value, onChange, type = 'text', required = false, className = '' }) {
  return (
    <label className={className}>
      {label}
      <input type={type} value={value} onChange={event => onChange(event.target.value)} required={required} />
    </label>
  );
}

function StatusBadge({ status }) {
  const icon = status === 'completado' ? <CheckCircle2 size={14} /> : status === 'garantia' ? <ShieldCheck size={14} /> : <Clock3 size={14} />;
  return <span className={`status ${status}`}>{icon}{statusLabels[status]}</span>;
}

function viewTitle(view) {
  return {
    clientes: 'Clientes',
    servicios: 'Servicios',
    resumen: 'Resumen'
  }[view];
}

function buildStats(clients) {
  const services = clients.flatMap(client => client.services);
  return {
    clients: clients.length,
    services: services.length,
    pending: services.filter(service => service.status === 'pendiente').length,
    revenue: services.filter(service => service.status === 'completado').reduce((sum, service) => sum + Number(service.value), 0),
    pendingValue: services.filter(service => service.status === 'pendiente').reduce((sum, service) => sum + Number(service.value), 0)
  };
}
