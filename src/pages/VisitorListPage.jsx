import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Alert from '../components/Alert.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useDebouncedValue } from '../hooks/useDebouncedValue.js';
import { useFeatureFlags } from '../hooks/useFeatureFlags.js';
import { exportVisitorsCsv, listVisitors } from '../services/api.js';
import { formatDateTime } from '../services/dateUtils.js';

const COLUMNS = [
  { key: 'visitorName', label: 'Visitor Name' },
  { key: 'companyName', label: 'Company' },
  { key: 'hostName', label: 'Host' },
  { key: 'visitDate', label: 'Visit Date' },
  { key: 'status', label: 'Status' },
];
const PAGE_SIZES = [5, 10, 25, 50];

function describeError(err) {
  return `${err.message}${err.correlationId ? ` Reference: ${err.correlationId}.` : ''}`;
}

export default function VisitorListPage() {
  const { isAdmin } = useAuth();
  const { isEnabled } = useFeatureFlags();
  const location = useLocation();
  const navigate = useNavigate();

  const [searchText, setSearchText] = useState('');
  const debouncedSearch = useDebouncedValue(searchText, 300);
  const [query, setQuery] = useState({ search: '', sortBy: 'visitDate', sortDirection: 'desc', page: 1, pageSize: 10 });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [successMessage, setSuccessMessage] = useState(location.state?.message || '');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');

  // Show the message passed by the form once, then drop it from history state.
  useEffect(() => {
    if (location.state?.message) navigate(location.pathname, { replace: true, state: null });
  }, [location, navigate]);

  // A new search term always goes back to page 1.
  useEffect(() => {
    setQuery((q) => (q.search === debouncedSearch ? q : { ...q, search: debouncedSearch, page: 1 }));
  }, [debouncedSearch]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    listVisitors(query)
      .then((data) => {
        if (!cancelled) setResult(data);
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
  }, [query, reloadKey]);

  function handleSort(key) {
    setQuery((q) => ({
      ...q,
      sortBy: key,
      sortDirection: q.sortBy === key && q.sortDirection === 'asc' ? 'desc' : 'asc',
      page: 1,
    }));
  }

  async function handleExport() {
    setExporting(true);
    setExportError('');
    try {
      await exportVisitorsCsv({ search: query.search, sortBy: query.sortBy, sortDirection: query.sortDirection });
    } catch (err) {
      setExportError(`Unable to export visitors. ${describeError(err)}`);
    } finally {
      setExporting(false);
    }
  }

  const items = result?.items ?? [];
  const totalPages = Math.max(result?.totalPages ?? 1, 1);
  const totalCount = result?.totalCount ?? 0;

  function ariaSort(key) {
    if (query.sortBy !== key) return 'none';
    return query.sortDirection === 'asc' ? 'ascending' : 'descending';
  }

  return (
    <section aria-labelledby="page-title">
      <div className="page-header">
        <h1 id="page-title">Visitors</h1>
        {isEnabled('VisitorCsvExport') && (
          <button type="button" className="btn btn-secondary" onClick={handleExport} disabled={exporting}>
            {exporting ? 'Exporting...' : 'Export CSV'}
          </button>
        )}
      </div>

      <div className="live-region">
        {successMessage && <Alert type="success">{successMessage}</Alert>}
        {exportError && <Alert type="error">{exportError}</Alert>}
      </div>

      <div className="toolbar">
        <label htmlFor="visitor-search" className="visually-hidden">Search visitors</label>
        <input
          id="visitor-search"
          type="search"
          placeholder="Search visitors"
          value={searchText}
          onChange={(e) => {
            setSearchText(e.target.value);
            setSuccessMessage('');
          }}
        />
        <label className="page-size">
          Rows per page
          <select
            value={query.pageSize}
            onChange={(e) => setQuery((q) => ({ ...q, pageSize: Number(e.target.value), page: 1 }))}
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>{size}</option>
            ))}
          </select>
        </label>
      </div>

      {error && (
        <div>
          <Alert type="error">{describeError(error)}</Alert>
          <button type="button" className="btn btn-secondary" onClick={() => setReloadKey((k) => k + 1)}>Retry</button>
        </div>
      )}

      {!error && (
        <div className="table-wrapper" aria-busy={loading}>
          <table className="table">
            <thead>
              <tr>
                {COLUMNS.map((col) => (
                  <th key={col.key} scope="col" aria-sort={ariaSort(col.key)}>
                    <button type="button" className="sort-button" onClick={() => handleSort(col.key)}>
                      {col.label}
                      <span aria-hidden="true" className="sort-icon">
                        {query.sortBy === col.key ? (query.sortDirection === 'asc' ? ' \u25B2' : ' \u25BC') : ''}
                      </span>
                    </button>
                  </th>
                ))}
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={COLUMNS.length + 1} role="status">Loading visitors...</td>
                </tr>
              )}
              {!loading && items.length === 0 && (
                <tr>
                  <td colSpan={COLUMNS.length + 1}>No visitors found.</td>
                </tr>
              )}
              {!loading &&
                items.map((v) => (
                  <tr key={v.id}>
                    <td>{v.visitorName}</td>
                    <td>{v.companyName}</td>
                    <td>{v.hostName}</td>
                    <td>{formatDateTime(v.visitDateTimeUtc)}</td>
                    <td><StatusBadge status={v.status} /></td>
                    <td className="actions">
                      <Link to={`/visitors/${v.id}`}>View</Link>
                      {isAdmin && v.status === 'Scheduled' && <Link to={`/visitors/${v.id}/edit`}>Edit</Link>}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {!error && (
        <div className="pagination">
          <span>{totalCount} total</span>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            disabled={loading || query.page <= 1}
            onClick={() => setQuery((q) => ({ ...q, page: q.page - 1 }))}
          >
            Previous
          </button>
          <span aria-live="polite">Page {query.page} of {totalPages}</span>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            disabled={loading || query.page >= totalPages}
            onClick={() => setQuery((q) => ({ ...q, page: q.page + 1 }))}
          >
            Next
          </button>
        </div>
      )}
    </section>
  );
}
