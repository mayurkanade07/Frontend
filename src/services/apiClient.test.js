import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  FORBIDDEN_MESSAGE,
  NETWORK_ERROR_MESSAGE,
  SESSION_EXPIRED_MESSAGE,
  apiClient,
  setAuthExpiredHandler,
} from './apiClient.js';
import { getSession, saveSession } from './sessionStore.js';

function mockResponse(status, body, headers = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name) => headers[name] ?? null },
    json: async () => {
      if (body === undefined) throw new Error('no body');
      return body;
    },
  };
}

describe('apiClient', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    setAuthExpiredHandler(null);
    vi.unstubAllGlobals();
  });

  it('parses the error contract into an ApiError', async () => {
    const body = {
      status: 400,
      code: 'validation_failed',
      message: 'One or more fields are invalid.',
      correlationId: 'server-id',
      errors: { mobileNumber: ['Enter a valid mobile number.'] },
    };
    fetch.mockResolvedValue(mockResponse(400, body));

    const error = await apiClient.post('/api/visitors', {}).catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 400, code: 'validation_failed', message: body.message, correlationId: 'server-id' });
    expect(error.errors).toEqual(body.errors);
  });

  it('sends a 32-char hex correlation id and reuses a caller supplied one', async () => {
    fetch.mockResolvedValue(mockResponse(200, []));

    await apiClient.get('/api/purposes');
    await apiClient.get('/api/purposes', { correlationId: 'abc123' });

    expect(fetch.mock.calls[0][1].headers['X-Correlation-ID']).toMatch(/^[0-9a-f]{32}$/);
    expect(fetch.mock.calls[1][1].headers['X-Correlation-ID']).toBe('abc123');
  });

  it('adds the bearer token when signed in', async () => {
    saveSession({ token: 'jwt-token', username: 'a', role: 'Admin', expiresAtUtc: '2999-01-01T00:00:00Z' });
    fetch.mockResolvedValue(mockResponse(200, []));

    await apiClient.get('/api/purposes');

    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer jwt-token');
  });

  it('clears the session and notifies on 401 unauthorized', async () => {
    saveSession({ token: 'old', username: 'a', role: 'User', expiresAtUtc: '2999-01-01T00:00:00Z' });
    const onExpired = vi.fn();
    setAuthExpiredHandler(onExpired);
    fetch.mockResolvedValue(
      mockResponse(401, { status: 401, code: 'unauthorized', message: 'raw server text', correlationId: 'c1', errors: null })
    );

    const error = await apiClient.get('/api/visitors').catch((e) => e);

    expect(error.message).toBe(SESSION_EXPIRED_MESSAGE);
    expect(onExpired).toHaveBeenCalledTimes(1);
    expect(getSession()).toBeNull();
  });

  it('does not end the session for invalid_credentials', async () => {
    const onExpired = vi.fn();
    setAuthExpiredHandler(onExpired);
    fetch.mockResolvedValue(
      mockResponse(401, { status: 401, code: 'invalid_credentials', message: 'Bad login', correlationId: 'c2', errors: null })
    );

    const error = await apiClient.post('/api/auth/login', {}).catch((e) => e);

    expect(error.code).toBe('invalid_credentials');
    expect(onExpired).not.toHaveBeenCalled();
  });

  it('shows a friendly message for 403', async () => {
    fetch.mockResolvedValue(mockResponse(403, { status: 403, code: 'forbidden', message: 'Role claim missing', correlationId: 'c3', errors: null }));

    const error = await apiClient.post('/api/visitors', {}).catch((e) => e);

    expect(error.status).toBe(403);
    expect(error.message).toBe(FORBIDDEN_MESSAGE);
  });

  it('turns network failures into a friendly ApiError with a generated correlation id', async () => {
    fetch.mockRejectedValue(new TypeError('Failed to fetch'));

    const error = await apiClient.get('/api/visitors').catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.message).toBe(NETWORK_ERROR_MESSAGE);
    expect(error.correlationId).toMatch(/^[0-9a-f]{32}$/);
  });

  it('never exposes a non-JSON error body', async () => {
    fetch.mockResolvedValue(mockResponse(500, undefined, { 'X-Correlation-ID': 'hdr-id' }));

    const error = await apiClient.get('/api/visitors').catch((e) => e);

    expect(error.message).toBe('Something went wrong. Please try again.');
    expect(error.correlationId).toBe('hdr-id');
  });
});
