const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

async function request(path, options = {}) {
  const token = localStorage.getItem('zonaudio_token');
  const response = await fetch(`${API_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    },
    ...options
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    const requestError = new Error(error.message || 'No se pudo completar la solicitud');
    requestError.status = response.status;
    throw requestError;
  }

  return response.json();
}

export const api = {
  login: credentials => request('/auth/login', { method: 'POST', body: JSON.stringify(credentials) }),
  getClients: (params = {}) => {
    const query = new URLSearchParams(params);
    return request(`/clients${query.size ? `?${query}` : ''}`);
  },
  getStats: () => request('/stats'),
  createClient: data => request('/clients', { method: 'POST', body: JSON.stringify(data) }),
  createService: (clientId, data) =>
    request(`/clients/${clientId}/services`, { method: 'POST', body: JSON.stringify(data) })
};
