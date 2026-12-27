import { useState } from 'react';
import Alert from '../components/Alert.jsx';
import { useFeatureFlags } from '../hooks/useFeatureFlags.js';
import { setFeatureFlag } from '../services/api.js';
import { formatDateTime } from '../services/dateUtils.js';

export default function FeatureFlagsPage() {
  const { flags, setFlags, loading, error, reload } = useFeatureFlags();
  const [pending, setPending] = useState({}); // featureName -> true while saving
  const [feedback, setFeedback] = useState(null); // { type, text }

  async function handleToggle(flag) {
    if (pending[flag.featureName]) return;
    setPending((p) => ({ ...p, [flag.featureName]: true }));
    setFeedback(null);
    try {
      const updated = await setFeatureFlag(flag.featureName, !flag.isEnabled);
      setFlags((current) => current.map((f) => (f.featureName === flag.featureName ? { ...f, ...updated } : f)));
      setFeedback({
        type: 'success',
        text: `${flag.featureName} is now ${updated.isEnabled ? 'enabled' : 'disabled'}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: `Unable to update ${flag.featureName}. ${err.message} Reference: ${err.correlationId}.`,
      });
    } finally {
      setPending((p) => ({ ...p, [flag.featureName]: false }));
    }
  }

  return (
    <section aria-labelledby="page-title">
      <h1 id="page-title">Feature Flags</h1>
      <div className="live-region">
        {feedback && <Alert type={feedback.type}>{feedback.text}</Alert>}
      </div>

      {loading && <p role="status">Loading feature flags...</p>}
      {error && (
        <div>
          <Alert type="error">{error.message} Reference: {error.correlationId}.</Alert>
          <button type="button" className="btn btn-secondary" onClick={reload}>Retry</button>
        </div>
      )}
      {!loading && !error && flags.length === 0 && <p>No feature flags found.</p>}

      <ul className="flag-list">
        {flags.map((flag) => (
          <li key={flag.featureName} className="card flag-item">
            <div>
              <strong id={`flag-${flag.featureName}`}>{flag.featureName}</strong>
              {flag.description && <p className="muted">{flag.description}</p>}
              {flag.updatedAtUtc && <p className="muted small">Last updated {formatDateTime(flag.updatedAtUtc)}</p>}
            </div>
            <button
              type="button"
              role="switch"
              className={flag.isEnabled ? 'switch on' : 'switch'}
              aria-checked={flag.isEnabled}
              aria-labelledby={`flag-${flag.featureName}`}
              disabled={Boolean(pending[flag.featureName])}
              onClick={() => handleToggle(flag)}
            >
              <span className="switch-knob" />
              <span className="switch-text">{flag.isEnabled ? 'On' : 'Off'}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
