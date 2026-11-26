import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import api from '../../api/axios';
import { useToast } from '../../context/ToastContext';

const statuses = [
  ['DRAFT', 'Drafts'],
  ['PENDING_REVIEW', 'Pending Review'],
  ['CHANGES_REQUESTED', 'Changes Requested'],
  ['PUBLISHED', 'Published'],
];

export default function MyPublications() {
  const { showToast } = useToast();
  const location = useLocation();
  const notifiedRef = useRef(false);
  const [publications, setPublications] = useState([]);
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [counts, setCounts] = useState({});
  const [countsError, setCountsError] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  // Toast the navigation-state message once per entry
  useEffect(() => {
    if (notifiedRef.current) return;
    if (location.state?.message) {
      notifiedRef.current = true;
      showToast(location.state.message, 'success');
    }
  }, [location.state, showToast]);

  useEffect(() => {
    let active = true;

    api.get('/publications/counts')
      .then(({ data }) => { if (active) setCounts(data); })
      .catch(err => {
        if (!active) return;
        const message = err.response?.data?.message || 'Unable to load publication counts.';
        setCountsError(message);
        showToast(message, 'error');
      });

    return () => { active = false; };
  }, [showToast]);

  useEffect(() => {
    let active = true;

    api.get('/publications/mine', {
      params: { page, limit: 10, ...(filter && { status: filter }) }
    })
      .then(({ data }) => {
        if (!active) return;
        setPublications(data.publications);
        setTotalPages(data.totalPages);
      })
      .catch(err => {
        if (!active) return;
        const status = err.response?.status;
        const message = status === 401
          ? 'Your session has expired. Sign in again to view your publications.'
          : err.response?.data?.message || (status
            ? `Unable to load publications (HTTP ${status}).`
            : 'Unable to reach the publication API. Check that the backend is running.');
        setError(message);
        showToast(message, 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [page, filter, showToast]);

  const changeFilter = status => {
    setFilter(status);
    setPage(1);
    setLoading(true);
    setError('');
  };

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-cdrd-navy">My Publications</h1>
          <p className="mt-2 text-cdrd-muted">
            Manage your drafts and track submitted publications.
          </p>
        </div>

        <Link to="/publications/new" className="rounded-lg bg-cdrd-orange px-5 py-3 font-semibold text-white">
          + New Publication
        </Link>
      </div>

      {countsError && <p role="alert" className="mb-4 text-red-600">{countsError}</p>}
      <div className="mb-8 grid gap-4 md:grid-cols-4">
        {statuses.map(([status, label]) => (
          <button key={status}
            onClick={() => changeFilter(filter === status ? '' : status)}
            className={`rounded-xl border bg-white p-5 text-left shadow-sm ${filter === status ? 'border-cdrd-orange' : 'border-slate-200'}`}>
            <p className="text-sm text-cdrd-muted">{label}</p>
            <p className="mt-3 text-3xl font-bold text-cdrd-navy">
              {countsError ? '—' : counts[status] ?? 0}
            </p>
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-bold text-cdrd-navy">
            {filter ? statuses.find(s => s[0] === filter)?.[1] : 'All Publications'}
          </h2>
          {filter && (
            <button onClick={() => changeFilter('')} className="text-sm text-cdrd-orange">
              Clear Filter
            </button>
          )}
        </div>

        {error && <p role="alert" className="text-red-600">{error}</p>}
        {loading && <p>Loading publications...</p>}

        {!loading && !error && publications.length === 0 && (
          <p className="py-10 text-center text-cdrd-muted">No publications found.</p>
        )}

        {!loading && !error && publications.map(p => (
          <div key={p.id} className="flex flex-wrap items-center justify-between gap-4 border-b py-4 last:border-0">
            <div>
              <h3 className="font-semibold text-cdrd-navy">{p.title}</h3>
              <p className="mt-1 text-sm text-cdrd-muted">
                {p.wing.name} · {p.type.name} · {p.year}
              </p>
              <span className="mt-2 inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-cdrd-navy">
                {p.status.replaceAll('_', ' ')}
              </span>
            </div>

            <div className="flex items-center gap-4">
              {['DRAFT', 'CHANGES_REQUESTED'].includes(p.status) && (
                <Link to={`/publications/${p.id}/edit`}
                  className="rounded-lg border border-cdrd-navy px-4 py-2 text-sm text-cdrd-navy">
                  Edit Draft
                </Link>
              )}

              {p.status !== 'DRAFT' && (
                <Link to={`/publications/${p.id}/history`}
                  className="text-sm font-semibold text-cdrd-orange">
                  View History
                </Link>
              )}
            </div>
          </div>
        ))}

        {totalPages > 1 && !error && (
          <div className="mt-6 flex items-center justify-center gap-4">
            <button disabled={page === 1}
              onClick={() => { setPage(p => p - 1); setLoading(true); }}
              className="disabled:opacity-40">
              Previous
            </button>
            <span>Page {page} of {totalPages}</span>
            <button disabled={page === totalPages}
              onClick={() => { setPage(p => p + 1); setLoading(true); }}
              className="disabled:opacity-40">
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}