// Random GUID; falls back when crypto.randomUUID is unavailable (e.g. plain-http dev hosts).
export function newGuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

// 32-char hex GUID, the format the API expects in X-Correlation-ID.
export function newCorrelationId() {
  return newGuid().replace(/-/g, '');
}
