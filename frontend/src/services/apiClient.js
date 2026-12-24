import { supabase } from './supabase';

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/$/, '');

const DEFAULT_TIMEOUT_MS = 15000;

async function getAccessToken() {
  const {
    data: { session },
    error
  } = await supabase.auth.getSession();

  if (error || !session?.access_token) {
    throw new Error('Your session has expired. Please log in again.');
  }

  return session.access_token;
}

export async function apiRequest(
  path,
  { timeoutMs = DEFAULT_TIMEOUT_MS, headers = {}, ...options } = {}
) {
  const token = await getAccessToken();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${token}`,
        ...headers
      }
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error(
        'The request timed out. Please check your connection and try again.'
      );
    }

    throw new Error(
      'Unable to reach the backend server. Make sure the backend is running.'
    );
  } finally {
    clearTimeout(timer);
  }

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401) {
      await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
      const authError = new Error(
        payload?.error || 'Your session has expired. Please log in again.'
      );
      authError.status = 401;
      throw authError;
    }

    const error = new Error(
      payload?.error || 'Request failed. Please try again.'
    );
    error.status = response.status;

    if (typeof payload?.imageDeleted === 'boolean') {
      error.imageDeleted = payload.imageDeleted;
    }

    throw error;
  }

  return payload;
}
