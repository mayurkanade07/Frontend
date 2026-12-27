import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Alert from './Alert.jsx';
import HostSearchSelect from './HostSearchSelect.jsx';
import { createVisitor, getPurposes, updateVisitor } from '../services/api.js';
import { newCorrelationId, newGuid } from '../services/ids.js';
import { parseUtc, toLocalInputValue } from '../services/dateUtils.js';
import { LIMITS, validateVisitor } from '../services/visitorValidation.js';

export const SAVE_SUCCESS_MESSAGE = 'Visitor record saved successfully.';
const STATUSES = ['Scheduled', 'Completed', 'Cancelled'];

function toInitialValues(visitor) {
  return {
    visitorName: visitor?.visitorName ?? '',
    companyName: visitor?.companyName ?? '',
    mobileNumber: visitor?.mobileNumber ?? '',
    email: visitor?.email ?? '',
    visitDateTime: visitor ? toLocalInputValue(visitor.visitDateTimeUtc) : '',
    hostId: visitor?.hostId ?? null,
    hostName: visitor?.hostName ?? '',
    purposeId: visitor?.purposeId ? String(visitor.purposeId) : '',
    remarks: visitor?.remarks ?? '',
    status: visitor?.status ?? 'Scheduled',
  };
}

// Server keys are camelCase; tolerate "$.field" / PascalCase just in case.
function mapServerErrors(errors) {
  const mapped = {};
  Object.entries(errors).forEach(([key, messages]) => {
    const name = key.replace(/^\$\./, '');
    const field = name.charAt(0).toLowerCase() + name.slice(1);
    mapped[field] = Array.isArray(messages) ? messages.join(' ') : String(messages);
  });
  return mapped;
}

/**
 * Shared by create (mode="create"), edit (mode="edit") and read-only details (mode="view").
 * `visitor` is the loaded record for edit/view.
 */
export default function VisitorForm({ mode = 'create', visitor = null }) {
  const navigate = useNavigate();
  const isEdit = mode === 'edit';
  const readOnly = mode === 'view';
  const originalDate = visitor ? toLocalInputValue(visitor.visitDateTimeUtc) : null;

  const [values, setValues] = useState(() => toInitialValues(visitor));
  const [errors, setErrors] = useState({});
  const [banner, setBanner] = useState(null); // { type, text, details }
  const [saving, setSaving] = useState(false);
  const [purposes, setPurposes] = useState([]);
  const [purposesError, setPurposesError] = useState(false);

  const inFlight = useRef(false); // blocks double submits even before React re-renders
  const idempotencyKey = useRef(newGuid()); // one key per form session; reused on retry
  const submitCorrelationId = useRef(null); // reused when the same submit is retried

  useEffect(() => {
    let cancelled = false;
    getPurposes()
      .then((data) => {
        if (!cancelled) setPurposes(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (!cancelled) setPurposesError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function validate() {
    return validateVisitor(values, { isEdit, originalDate });
  }

  function handleChange(field, value) {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function handleBlur(field) {
    if (readOnly) return;
    const message = validate()[field];
    setErrors((prev) => {
      const next = { ...prev };
      if (message) next[field] = message;
      else delete next[field];
      return next;
    });
  }

  function handleHostChange(host) {
    setValues((prev) => ({ ...prev, hostId: host ? host.id : null, hostName: host ? host.fullName : '' }));
    setErrors((prev) => {
      if (!prev.hostId) return prev;
      const next = { ...prev };
      delete next.hostId;
      return next;
    });
  }

  function buildPayload() {
    const dateUnchanged = isEdit && values.visitDateTime === originalDate;
    // Unchanged date: send the stored value so seconds are not lost and the future rule is not triggered.
    const visitDateTime = dateUnchanged
      ? parseUtc(visitor.visitDateTimeUtc).toISOString()
      : new Date(values.visitDateTime).toISOString();
    const payload = {
      visitorName: values.visitorName.trim(),
      companyName: values.companyName.trim(),
      mobileNumber: values.mobileNumber.trim(),
      email: values.email.trim(),
      visitDateTime,
      hostId: Number(values.hostId),
      purposeId: Number(values.purposeId),
      remarks: values.remarks.trim() || null,
    };
    if (isEdit) payload.status = values.status;
    return payload;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (readOnly || inFlight.current) return;

    const clientErrors = validate();
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      setBanner({ type: 'error', text: 'Please correct the highlighted fields and submit again.' });
      return;
    }

    inFlight.current = true;
    setSaving(true);
    setBanner(null);
    if (!submitCorrelationId.current) submitCorrelationId.current = newCorrelationId();
    const correlationId = submitCorrelationId.current;

    try {
      const payload = buildPayload();
      if (isEdit) await updateVisitor(visitor.id, payload, { correlationId });
      else await createVisitor(payload, { idempotencyKey: idempotencyKey.current, correlationId });

      // Next form session gets fresh ids.
      idempotencyKey.current = newGuid();
      submitCorrelationId.current = null;
      navigate('/visitors', { state: { message: SAVE_SUCCESS_MESSAGE } });
    } catch (err) {
      const reference = err.correlationId || correlationId;
      if (err.status === 400 && err.errors) {
        const mapped = mapServerErrors(err.errors);
        setErrors(mapped);
        setBanner({
          type: 'error',
          text: `Unable to save the visitor record. Please correct the highlighted fields. Reference: ${reference}.`,
          details: Object.values(mapped),
        });
        submitCorrelationId.current = null; // data will change, so this is a new attempt
      } else if (err.code === 'unauthorized') {
        setBanner({ type: 'error', text: err.message });
      } else {
        setBanner({
          type: 'error',
          text: `Unable to save the visitor record. Please try again. Reference: ${reference}.`,
        });
      }
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  function describedBy(field, hasHint = false) {
    const ids = [];
    if (hasHint) ids.push(`${field}-hint`);
    if (errors[field]) ids.push(`${field}-error`);
    return ids.length ? ids.join(' ') : undefined;
  }

  function fieldError(field) {
    return errors[field] ? (
      <p className="field-error" id={`${field}-error`}>{errors[field]}</p>
    ) : null;
  }

  const purposeOptions =
    purposes.length === 0 && values.purposeId && visitor?.purposeName
      ? [{ id: Number(values.purposeId), name: visitor.purposeName }]
      : purposes;
  const minDate = toLocalInputValue(new Date());

  return (
    <form className="card form" onSubmit={handleSubmit} noValidate aria-busy={saving}>
      <div className="live-region">
        {banner && (
          <Alert type={banner.type}>
            <p>{banner.text}</p>
            {banner.details && banner.details.length > 0 && (
              <ul>
                {banner.details.map((message, index) => (
                  <li key={index}>{message}</li>
                ))}
              </ul>
            )}
          </Alert>
        )}
        {saving && <p className="muted" role="status">Saving...</p>}
      </div>

      <div className="form-grid">
        <div className="field">
          <label htmlFor="visitorName">Visitor name <span aria-hidden="true">*</span></label>
          <input
            id="visitorName"
            type="text"
            maxLength={LIMITS.visitorName}
            value={values.visitorName}
            readOnly={readOnly}
            aria-required="true"
            aria-invalid={Boolean(errors.visitorName) || undefined}
            aria-describedby={describedBy('visitorName')}
            onChange={(e) => handleChange('visitorName', e.target.value)}
            onBlur={() => handleBlur('visitorName')}
          />
          {fieldError('visitorName')}
        </div>

        <div className="field">
          <label htmlFor="companyName">Company name <span aria-hidden="true">*</span></label>
          <input
            id="companyName"
            type="text"
            maxLength={LIMITS.companyName}
            value={values.companyName}
            readOnly={readOnly}
            aria-required="true"
            aria-invalid={Boolean(errors.companyName) || undefined}
            aria-describedby={describedBy('companyName')}
            onChange={(e) => handleChange('companyName', e.target.value)}
            onBlur={() => handleBlur('companyName')}
          />
          {fieldError('companyName')}
        </div>

        <div className="field">
          <label htmlFor="mobileNumber">Mobile number <span aria-hidden="true">*</span></label>
          <input
            id="mobileNumber"
            type="tel"
            inputMode="tel"
            value={values.mobileNumber}
            readOnly={readOnly}
            aria-required="true"
            aria-invalid={Boolean(errors.mobileNumber) || undefined}
            aria-describedby={describedBy('mobileNumber', true)}
            onChange={(e) => handleChange('mobileNumber', e.target.value)}
            onBlur={() => handleBlur('mobileNumber')}
          />
          {!readOnly && <p className="hint" id="mobileNumber-hint">10 to 15 digits, optional leading +.</p>}
          {fieldError('mobileNumber')}
        </div>

        <div className="field">
          <label htmlFor="email">Email address <span aria-hidden="true">*</span></label>
          <input
            id="email"
            type="email"
            maxLength={LIMITS.email}
            value={values.email}
            readOnly={readOnly}
            aria-required="true"
            aria-invalid={Boolean(errors.email) || undefined}
            aria-describedby={describedBy('email')}
            onChange={(e) => handleChange('email', e.target.value)}
            onBlur={() => handleBlur('email')}
          />
          {fieldError('email')}
        </div>

        <div className="field">
          <label htmlFor="visitDateTime">Visit date/time <span aria-hidden="true">*</span></label>
          <input
            id="visitDateTime"
            type="datetime-local"
            min={readOnly ? undefined : minDate}
            value={values.visitDateTime}
            readOnly={readOnly}
            aria-required="true"
            aria-invalid={Boolean(errors.visitDateTime) || undefined}
            aria-describedby={describedBy('visitDateTime', true)}
            onChange={(e) => handleChange('visitDateTime', e.target.value)}
            onBlur={() => handleBlur('visitDateTime')}
          />
          {!readOnly && <p className="hint" id="visitDateTime-hint">Visit date must be in the future.</p>}
          {fieldError('visitDateTime')}
        </div>

        <div className="field">
          <label htmlFor="hostId">Host name <span aria-hidden="true">*</span></label>
          <HostSearchSelect
            id="hostId"
            value={values.hostId ? { id: values.hostId, fullName: values.hostName } : null}
            onChange={handleHostChange}
            onBlur={() => handleBlur('hostId')}
            disabled={readOnly}
            invalid={Boolean(errors.hostId)}
            describedBy={describedBy('hostId')}
          />
          {fieldError('hostId')}
        </div>

        <div className="field">
          <label htmlFor="purposeId">Purpose of visit <span aria-hidden="true">*</span></label>
          <select
            id="purposeId"
            value={values.purposeId}
            disabled={readOnly}
            aria-required="true"
            aria-invalid={Boolean(errors.purposeId) || undefined}
            aria-describedby={describedBy('purposeId')}
            onChange={(e) => handleChange('purposeId', e.target.value)}
            onBlur={() => handleBlur('purposeId')}
          >
            <option value="">Select a purpose</option>
            {purposeOptions.map((p) => (
              <option key={p.id} value={String(p.id)}>{p.name}</option>
            ))}
          </select>
          {purposesError && <p className="field-error">Unable to load purposes. Please reload the page.</p>}
          {fieldError('purposeId')}
        </div>

        {(isEdit || readOnly) && (
          <div className="field">
            <label htmlFor="status">Status</label>
            <select
              id="status"
              value={values.status}
              disabled={readOnly}
              aria-invalid={Boolean(errors.status) || undefined}
              aria-describedby={describedBy('status')}
              onChange={(e) => handleChange('status', e.target.value)}
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            {fieldError('status')}
          </div>
        )}
      </div>

      <div className="field">
        <label htmlFor="remarks">Remarks</label>
        <textarea
          id="remarks"
          rows={4}
          maxLength={LIMITS.remarks}
          value={values.remarks}
          readOnly={readOnly}
          aria-invalid={Boolean(errors.remarks) || undefined}
          aria-describedby={describedBy('remarks', true)}
          onChange={(e) => handleChange('remarks', e.target.value)}
          onBlur={() => handleBlur('remarks')}
        />
        <p className="hint" id="remarks-hint">{values.remarks.length}/{LIMITS.remarks} characters</p>
        {fieldError('remarks')}
      </div>

      <div className="form-actions">
        {!readOnly && (
          <button type="submit" className="btn btn-primary" disabled={saving}>Submit</button>
        )}
        <button type="button" className="btn btn-secondary" disabled={saving} onClick={() => navigate('/visitors')}>
          {readOnly ? 'Back to list' : 'Cancel'}
        </button>
      </div>
    </form>
  );
}
