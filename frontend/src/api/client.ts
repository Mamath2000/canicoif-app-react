import axios, { type AxiosError } from 'axios';

// The session is an HttpOnly cookie: the front end stores nothing.
// The header proves that the request comes from the application (CSRF protection, checked by the API).
export const api = axios.create({ headers: { 'X-Requested-With': 'canicoif' } });

const events = new EventTarget();
// account: the signed-in account itself has changed ; message: error to show ; done: confirmation that goes away by itself
export type AppEvent = 'signed-out' | 'changed' | 'account' | 'message' | 'done';
export function emit(name: AppEvent, detail?: string) {
  events.dispatchEvent(new CustomEvent(name, { detail }));
}
export function listen(name: AppEvent, handler: (detail: string) => void) {
  const listener = (event: Event) => handler((event as CustomEvent<string>).detail);
  events.addEventListener(name, listener);
  return () => events.removeEventListener(name, listener);
}

// 401: session missing, expired or revoked
api.interceptors.response.use(undefined, (error: AxiosError) => {
  if (error.response?.status === 401 && !error.config?.url?.startsWith('/api/auth/')) emit('signed-out');
  return Promise.reject(error);
});

// Message for a failed call. The input stays on screen, so that the user can try again.
export function errorMessage(error: unknown, fallback: string): string {
  if (!axios.isAxiosError(error)) return fallback;
  if (!error.response) return `${fallback} Le serveur ne répond pas : vérifiez la connexion, puis réessayez.`;
  const text = (error.response.data as { error?: unknown } | undefined)?.error;
  return error.response.status >= 500 || typeof text !== 'string' ? `${fallback} Réessayez dans un instant.` : `${fallback} ${text}`;
}

// Identifier chosen by the front end for a new record: a creation sent again after a network failure
// updates the first one instead of adding a second one
export function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const time = Math.floor(Date.now() / 1000).toString(16).padStart(8, '0');
  return time + Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
