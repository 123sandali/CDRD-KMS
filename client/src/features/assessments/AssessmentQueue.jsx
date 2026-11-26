import { useEffect, useState } from 'react';
import api from '../../api/axios';
import { Link } from 'react-router-dom';
import { useToast } from '../../context/ToastContext';

import PublicationStatus from '../publications/PublicationStatus';

export default function AssessmentQueue() {
  const { showToast } = useToast();
  const [wings, setWings] = useState([]);
  const [wingId, setWingId] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ publications: [], total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [wingsError, setWingsError] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    api.get('/wings')
      .then(({ data }) => { if (active) setWings(data); })
      .catch(() => {
        if (!active) return;
        const message = 'Wing filters are unavailable. You can still browse the queue.';
        setWingsError(message);
        showToast(message, 'warning');
      });
    return () => { active = false; };
  }, [showToast]);

  useEffect(() => {
    let active = true;
    api.get('/assessments/queue', {
      params: { page, limit: 10, ...(wingId && { wingId }) }
    })
      .then(({ data }) => { if (active) setResult(data); })
      .catch(err => {
        if (!active) return;
        const message = err.response?.status === 403
          ? 'You do not have permission to assess publications.'
          : err.response?.status === 401
            ? 'Your session has expired. Sign in again.'
            : 'Unable to load the assessment queue. Please try again.';
        setError(message);
        showToast(message, 'error');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, wingId, refresh, showToast]);

  function changePage(nextPage) {
    setLoading(true);
    setError('');
    setPage(nextPage);
  }

  return (
    <div>
      <h1 className="text-3xl font-bold text-cdrd-navy">Assessment Queue</h1>
      <p className="mt-2 text-cdrd-muted">
        Pending publications within your assessment scope. Your own submissions are excluded.
      </p>

      <section aria-label="Pending submissions" aria-busy={loading} className="mt-8 rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <label htmlFor="assessment-wing" className="mb-2 block text-sm font-semibold text-cdrd-navy">Wing</label>
            <select id="assessment-wing" value={wingId} disabled={!!wingsError}
              onChange={event => {
                setWingId(event.target.value);
                changePage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white p-3 text-sm">
              <option value="">All permitted wings</option>
              {wings.map(wing => <option key={wing.id} value={wing.id}>{wing.name}</option>)}
            </select>
          </div>
          {!loading && !error && (
            <p role="status" className="text-sm text-cdrd-muted">
              {result.total} pending submission{result.total === 1 ? '' : 's'}
            </p>
          )}
        </div>
        {wingsError && <p role="alert" className="mb-4 text-amber-700">{wingsError}</p>}
        {loading && <p role="status">Loading submissions...</p>}
        {!loading && error && (
          <div role="alert" className="text-red-600">
            <p>{error}</p>
            <button onClick={() => { setLoading(true); setError(''); setRefresh(value => value + 1); }}
              className="mt-3 rounded-lg border px-4 py-2 text-sm font-semibold">Try Again</button>
          </div>
        )}
        {!loading && !error && result.publications.length === 0 && (
          <p className="py-10 text-center text-cdrd-muted">
            No pending submissions found within your assessment scope for this filter.
          </p>
        )}
        {!loading && !error && result.publications.map(publication => (
          <article key={publication.id} className="border-b py-5 first:pt-0 last:border-0">
            <h2 className="font-semibold text-cdrd-navy">{publication.title}</h2>
            <p className="mt-2 text-sm text-cdrd-muted">
              {publication.wing.name} · {publication.category.name} · {publication.type.name} · {publication.year}
            </p>
            <p className="mt-2 text-sm text-cdrd-muted">
              Submitted by {publication.owner.name} · {publication.submittedAt
                ? new Date(publication.submittedAt).toLocaleString('en-LK', { timeZone: 'Asia/Colombo' })
                : 'Submission date unavailable'}
            </p>
            <PublicationStatus status="PENDING_REVIEW" className="mt-3" />
            <div className="mt-4">
              <Link
                to={`/assessments/${publication.id}`}
                className="inline-block rounded-lg bg-cdrd-navy px-4 py-2 text-sm font-semibold text-white"
              >
                Review Submission
              </Link>
            </div>
          </article>
        ))}
        {!loading && !error && result.totalPages > 1 && (
          <nav aria-label="Assessment queue pages" className="mt-6 flex items-center justify-center gap-4">
            <button disabled={page === 1} onClick={() => changePage(page - 1)}
              className="rounded-lg border px-4 py-2 disabled:opacity-40">Previous</button>
            <span>Page {page} of {result.totalPages}</span>
            <button disabled={page >= result.totalPages} onClick={() => changePage(page + 1)}
              className="rounded-lg border px-4 py-2 disabled:opacity-40">Next</button>
          </nav>
        )}
      </section>
    </div>
  );
}