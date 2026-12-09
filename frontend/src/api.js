// frontend/src/api.js
let onUnauthorizedHandler = null;

export function setUnauthorizedHandler(fn) {
  onUnauthorizedHandler = typeof fn === 'function' ? fn : null;
}

export function formatRuleError(err, fallback = 'Action could not be completed.') {
  if (!err) return fallback;
  const status = err.status;
  const data = err.data || {};
  const detail =
    data.details ||
    data.reason ||
    (Array.isArray(data.errors) ? data.errors.join(', ') : '') ||
    '';
  const baseMessage = data.error || data.message || err.message || fallback;

  if (status === 401) {
    return `${baseMessage} (Session expired or unauthenticated — please sign in again.)`;
  }
  if (status === 403) {
    return `${baseMessage} (Insufficient role permission for this action.)`;
  }
  if (status === 409) {
    return detail ? `${baseMessage}: ${detail}` : `${baseMessage} (Workflow conflict.)`;
  }
  if (status === 400) {
    return detail ? `${baseMessage}: ${detail}` : baseMessage;
  }

  return detail ? `${baseMessage} (${detail})` : baseMessage;
}

async function request(path, options = {}) {
  const url = path.startsWith('/api') ? path : `/api/${path.replace(/^\//, '')}`;
  const headers = { ...(options.headers || {}) };

  if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, {
    credentials: 'same-origin',
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.error || data.message || `Request failed (${response.status})`);
    error.status = response.status;
    error.code = data.code || null;
    error.data = data;

    if (response.status === 401 && onUnauthorizedHandler && !url.includes('/api/auth.php')) {
      onUnauthorizedHandler(error);
    }

    throw error;
  }

  return data;
}

export const api = {
  get: (path) => request(path, { method: 'GET' }),
  post: (path, body) => request(path, { method: 'POST', body: JSON.stringify(body) }),
  put: (path, body) => request(path, { method: 'PUT', body: JSON.stringify(body) }),
  patch: (path, body) => request(path, { method: 'PATCH', body: JSON.stringify(body) }),
  del: (path) => request(path, { method: 'DELETE' }),
};