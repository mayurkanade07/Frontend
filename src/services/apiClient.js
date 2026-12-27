import { getSession, clearSession } from './sessionStore.js';
import { newCorrelationId } from './ids.js';

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'https://localhost:7080').replace(/\/+$/, '');

export const SESSION_EXPIRED_MESSAGE = 'Your session has expired. Please sign in again.';
export const FORBIDDEN_MESSAGE = 'You do not have permission to perform this action.';
export const NETWORK_ERROR_MESSAGE = 'Unable to reach the server. Please check your connection and try again.';
const GENERIC_ERROR_MESSAGE = 'Something went wrong. Please try again.';

export class ApiError extends Error {
  constructor({ status, code, message, correlationId, errors = null }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.correlationId = correlationId;
    this.errors = errors;
  }
}

// AuthContext registers a callback here so the client can end the session on 401.
let authExpiredHandler = null;
export function setAuthExpiredHandler(handler) {
  authExpiredHandler = handler;
}

function buildUrl(path, query) {
  const params = new URLSearchParams();
  Object.entries(query || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.append(key, String(value));
  });
  const qs = params.toString();
  return `${API_BASE_URL}${path}${qs ? `?${qs}` : ''}`;
}

async function toApiError(response, sentCorrelationId) {
  let data = null;
  try {
    data = await response.json();
  } catch {
    // Body is empty or not JSON; fall back to generic text below.
  }

  const status = response.status;
  const code = data && typeof data.code === 'string' ? data.code : undefined;
  const correlationId =
    (data && data.correlationId) || response.headers?.get?.('X-Correlation-ID') || sentCorrelationId;

  // Only the contract `message` is ever shown; never raw server text.
  let message = data && typeof data.message === 'string' ? data.message : GENERIC_ERROR_MESSAGE;
  if (status === 403) message = FORBIDDEN_MESSAGE;

  const isExpiredSession = status === 401 && code !== 'invalid_credentials';
  if (isExpiredSession) message = SESSION_EXPIRED_MESSAGE;

  const error = new ApiError({
    status,
    code: code || (isExpiredSession ? 'unauthorized' : undefined),
    message,
    correlationId,
    errors: data && data.errors ? data.errors : null,
  });

  if (isExpiredSession) {
    clearSession();
    if (authExpiredHandler) authExpiredHandler();
  }
  return error;
}

// One X-Correlation-ID per call; callers pass `correlationId` to reuse the same id when retrying a submit.
export async function request(path, options = {}) {
  const { method = 'GET', body, query, correlationId, headers = {}, responseType = 'json' } = options;
  const cid = correlationId || newCorrelationId();

  const finalHeaders = { Accept: responseType === 'blob' ? 'text/csv' : 'application/json', 'X-Correlation-ID': cid, ...headers };
  const token = getSession()?.token;
  if (token) finalHeaders.Authorization = `Bearer ${token}`;
  if (body !== undefined) finalHeaders['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers: finalHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError({ status: 0, code: 'network_error', message: NETWORK_ERROR_MESSAGE, correlationId: cid });
  }

  if (!response.ok) throw await toApiError(response, cid);
  if (responseType === 'blob') return response.blob();
  if (response.status === 204) return null;
  return response.json();
}

export const apiClient = {
  get: (path, options) => request(path, { ...options, method: 'GET' }),
  post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
  put: (path, body, options) => request(path, { ...options, method: 'PUT', body }),
};
