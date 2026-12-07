import { clearLocalSession, isTokenValid } from '../auth/authService';

const API_BASE = import.meta.env.VITE_API_URL || '';

function redirectToExpiredLogin(): never {
  clearLocalSession();
  if (window.location.pathname !== '/auth') {
    window.location.replace('/auth?expired=1');
  }
  throw new Error('Sesi telah tamat. Sila log masuk semula.');
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = localStorage.getItem('idToken') || localStorage.getItem('accessToken');
  if (token && !isTokenValid(token)) {
    redirectToExpiredLogin();
  }

  const headers = new Headers(options.headers);

  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401) {
    redirectToExpiredLogin();
  }

  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`API ${res.status}: ${text}`);
  }

  return res.json() as Promise<T>;
}
