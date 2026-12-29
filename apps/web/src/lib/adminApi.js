/**
 * Admin API client — auth-aware wrapper over the protected /api/v1/admin
 * routes. Access token lives in localStorage; the rotating refresh token is
 * an httpOnly cookie the browser manages for us (credentials: 'include').
 * On a 401 we silently try /auth/refresh once, then replay the request.
 */
const BASE =
  import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? '' : 'http://localhost:8080');
const TOKEN_KEY = 'aazhi_access_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
const setToken = (token) =>
  token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY);

export async function refreshSession() {
  try {
    const res = await fetch(`${BASE}/api/v1/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    });
    if (!res.ok) return false;
    const data = await res.json();
    setToken(data.accessToken);
    return true;
  } catch {
    return false;
  }
}

async function request(path, { method = 'GET', body, auth = true, isForm = false, retry = true } = {}) {
  const headers = {};
  if (!isForm && body !== undefined) headers['content-type'] = 'application/json';
  if (auth && getToken()) headers.authorization = `Bearer ${getToken()}`;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    credentials: 'include',
    body: isForm ? body : body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401 && auth && retry) {
    const ok = await refreshSession();
    if (ok) return request(path, { method, body, auth, isForm, retry: false });
    setToken(null);
    window.dispatchEvent(new Event('aazhi:logged-out'));
    throw new Error('Session expired — please sign in again');
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Request failed (${res.status})`);
  }
  if (res.status === 204) return null;
  return res.json();
}

/* ---------------------------------- Auth --------------------------------- */

export async function login(email, password) {
  const data = await request('/api/v1/auth/login', {
    method: 'POST',
    body: { email, password },
    auth: false,
  });
  setToken(data.accessToken);
  return data.user;
}

export async function logout() {
  try {
    await request('/api/v1/auth/logout', { method: 'POST' });
  } finally {
    setToken(null);
  }
}

export async function getMe() {
  return request('/api/v1/auth/me');
}

/* -------------------------------- Catalog -------------------------------- */

export const adminCategories = {
  list: () => request('/api/v1/admin/categories'),
  create: (dto) => request('/api/v1/admin/categories', { method: 'POST', body: dto }),
  update: (id, dto) => request(`/api/v1/admin/categories/${id}`, { method: 'PUT', body: dto }),
  remove: (id) => request(`/api/v1/admin/categories/${id}`, { method: 'DELETE' }),
};

export const adminProducts = {
  list: (params = {}) =>
    request(`/api/v1/admin/products?${new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== '' && v != null),
    )}`),
  create: (dto) => request('/api/v1/admin/products', { method: 'POST', body: dto }),
  update: (id, dto) => request(`/api/v1/admin/products/${id}`, { method: 'PUT', body: dto }),
  remove: (id) => request(`/api/v1/admin/products/${id}`, { method: 'DELETE' }),
};

export const adminImages = {
  upload: (productId, file, alt = '') => {
    const form = new FormData();
    form.append('file', file);
    form.append('alt', alt);
    return request(`/api/v1/admin/products/${productId}/images`, {
      method: 'POST',
      body: form,
      isForm: true,
    });
  },
  setPrimary: (id) => request(`/api/v1/admin/images/${id}/primary`, { method: 'PATCH' }),
  remove: (id) => request(`/api/v1/admin/images/${id}`, { method: 'DELETE' }),
};
