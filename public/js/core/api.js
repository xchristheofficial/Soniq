// Fetch wrapper with auth headers, error handling, and typed API helpers.
const TOKEN_KEY = 'soniq_token';
const USER_KEY = 'soniq_user';

export function getToken() {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}
export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch { /* storage unavailable */ }
}
export function getStoredUser() {
  try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); } catch { return null; }
}
export function setStoredUser(user) {
  try {
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_KEY);
  } catch { /* ignore */ }
}
export function clearSession() {
  setToken(null);
  setStoredUser(null);
}
export function isLoggedIn() { return !!getToken(); }

export function qs(params = {}) {
  const usp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') usp.set(k, String(v));
  }
  const s = usp.toString();
  return s ? `?${s}` : '';
}

export async function apiRequest(method, path, { body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Network error — is the SONIQ server running?');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  // Auth
  signup: (payload) => apiRequest('POST', '/auth/signup', { body: payload }),
  login: (payload) => apiRequest('POST', '/auth/login', { body: payload }),
  me: () => apiRequest('GET', '/auth/me'),

  // Projects
  myProjects: () => apiRequest('GET', '/projects?mine=1'),
  createProject: (payload) => apiRequest('POST', '/projects', { body: payload }),
  getProject: (id) => apiRequest('GET', `/projects/${id}`),
  updateProject: (id, payload) => apiRequest('PUT', `/projects/${id}`, { body: payload }),
  deleteProject: (id) => apiRequest('DELETE', `/projects/${id}`),
  forkProject: (id) => apiRequest('POST', `/projects/${id}/fork`, { body: {} }),
  publishProject: (id, published) => apiRequest('POST', `/projects/${id}/publish`, { body: { published } }),
  pinProject: (id) => apiRequest('POST', `/projects/${id}/pin`, { body: {} }),
  playProject: (id) => apiRequest('POST', `/projects/${id}/play`, { body: {} }),

  // Feed
  feed: (params = {}) => apiRequest('GET', `/feed${qs(params)}`),
  like: (id) => apiRequest('POST', `/feed/${id}/like`, { body: {} }),
  comments: (id) => apiRequest('GET', `/feed/${id}/comments`),
  addComment: (id, body) => apiRequest('POST', `/feed/${id}/comments`, { body: { body } }),
  play: (id) => apiRequest('POST', `/feed/${id}/play`, { body: {} }),

  // Samples
  samples: (params = {}) => apiRequest('GET', `/samples${qs(params)}`),
  playSample: (id) => apiRequest('POST', `/samples/${id}/play`, { body: {} }),

  // Users
  profile: (username) => apiRequest('GET', `/users/${encodeURIComponent(username)}`),
  follow: (username) => apiRequest('POST', `/users/${encodeURIComponent(username)}/follow`, { body: {} }),
};

// Toast helper shared by UI modules (single #toast element per page).
let toastTimer = null;
export function showToast(msg) {
  let t = document.getElementById('toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'toast';
    t.className = 'toast';
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}
