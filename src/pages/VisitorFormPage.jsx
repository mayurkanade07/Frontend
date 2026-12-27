import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import Alert from '../components/Alert.jsx';
import VisitorForm from '../components/VisitorForm.jsx';
import { getVisitor } from '../services/api.js';

const TITLES = { create: 'New Visitor', edit: 'Edit Visitor', view: 'Visitor Details' };

// mode: "create" | "edit" | "view"
export default function VisitorFormPage({ mode }) {
  const { id } = useParams();
  const [visitor, setVisitor] = useState(null);
  const [loading, setLoading] = useState(mode !== 'create');
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (mode === 'create') return undefined;
    let cancelled = false;
    setLoading(true);
    setError(null);
    getVisitor(id)
      .then((data) => {
        if (!cancelled) setVisitor(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mode, id, reloadKey]);

  const retry = useCallback(() => setReloadKey((k) => k + 1), []);

  // Only scheduled visitors can be edited (the API returns 409 otherwise), so show them read-only.
  const notEditable = mode === 'edit' && visitor && visitor.status !== 'Scheduled';
  const effectiveMode = notEditable ? 'view' : mode;

  return (
    <section aria-labelledby="page-title">
      <h1 id="page-title">{TITLES[mode]}</h1>
      {loading && <p role="status">Loading visitor...</p>}
      {error && (
        <div>
          <Alert type="error">
            {error.message}
            {error.correlationId ? ` Reference: ${error.correlationId}.` : ''}
          </Alert>
          <button type="button" className="btn btn-secondary" onClick={retry}>Retry</button>
        </div>
      )}
      {notEditable && (
        <Alert type="info">This visitor is {visitor.status.toLowerCase()} and can no longer be edited.</Alert>
      )}
      {!loading && !error && (mode === 'create' || visitor) && (
        <VisitorForm key={`${effectiveMode}-${visitor?.id ?? 'new'}`} mode={effectiveMode} visitor={visitor} />
      )}
    </section>
  );
}
