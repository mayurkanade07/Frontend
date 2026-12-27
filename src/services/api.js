import { apiClient, request } from './apiClient.js';

export function login(username, password) {
  return apiClient.post('/api/auth/login', { username, password });
}

export function listVisitors(params) {
  return apiClient.get('/api/visitors', { query: params });
}

export function getVisitor(id) {
  return apiClient.get(`/api/visitors/${encodeURIComponent(id)}`);
}

export function createVisitor(payload, { idempotencyKey, correlationId } = {}) {
  return apiClient.post('/api/visitors', payload, {
    correlationId,
    headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
  });
}

export function updateVisitor(id, payload, { correlationId } = {}) {
  return apiClient.put(`/api/visitors/${encodeURIComponent(id)}`, payload, { correlationId });
}

export function searchHosts(search) {
  return apiClient.get('/api/hosts', { query: { search } });
}

export function getPurposes() {
  return apiClient.get('/api/purposes');
}

export function getFeatureFlags() {
  return apiClient.get('/api/feature-flags');
}

export function setFeatureFlag(featureName, isEnabled) {
  return apiClient.put(`/api/feature-flags/${encodeURIComponent(featureName)}`, { isEnabled });
}

// Authenticated download: a plain link could not send the Bearer token.
export async function exportVisitorsCsv(params) {
  const blob = await request('/api/visitors/export', { query: params, responseType: 'blob' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'visitors.csv';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
