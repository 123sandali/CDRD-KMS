import { useEffect, useState } from 'react';
import api from '../../api/axios';
import AdminNavigation from './AdminNavigation';

export default function ActivityHistory() {
  const [filters, setFilters] = useState({ action: '', userId: '' });
  const [request, setRequest] = useState({ page: 1 });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    api.get('/admin/activity', {
      params: { ...request, limit: 20 }
    })
      .then(({ data }) => {
        if (active) setResult(data);
      })
      .catch(err => {
        if (active) {
          setError(
            err.response?.status === 403
              ? 'Super Admin access is required.'
              : 'Unable to load activity. Please try again.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [request]);

  function load(nextRequest) {
    setLoading(true);
    setError('');
    setRequest(nextRequest);
  }

  function search(event) {
    event.preventDefault();

    load({
      page: 1,
      ...(filters.action.trim() && { action: filters.action.trim() }),
      ...(filters.userId && { userId: filters.userId })
    });
  }

  return (
    <div>
      <AdminNavigation />

      <h1 className="text-3xl font-bold text-cdrd-navy">
        Activity History
      </h1>

      <form
        onSubmit={search}
        className="mt-6 flex flex-wrap items-end gap-4"
      >
        <div>
          <label htmlFor="activity-action" className="block font-medium">
            Action
          </label>
          <input
            id="activity-action"
            value={filters.action}
            onChange={event =>
              setFilters(current => ({
                ...current,
                action: event.target.value
              }))
            }
            maxLength={100}
            placeholder="e.g. USER or PUBLICATION"
            className="mt-2 rounded-lg border bg-white p-3"
          />
        </div>

        <div>
          <label htmlFor="activity-user" className="block font-medium">
            Performed by user ID
          </label>
          <input
            id="activity-user"
            type="number"
            min="1"
            max="2147483647"
            step="1"
            value={filters.userId}
            onChange={event =>
              setFilters(current => ({
                ...current,
                userId: event.target.value
              }))
            }
            className="mt-2 rounded-lg border bg-white p-3"
          />
        </div>

        <button
          type="submit"
          className="rounded-lg bg-cdrd-navy px-5 py-3 font-semibold text-white"
        >
          Search
        </button>

        <button
          type="button"
          onClick={() => {
            setFilters({ action: '', userId: '' });
            load({ page: 1 });
          }}
          className="rounded-lg border bg-white px-5 py-3"
        >
          Clear
        </button>
      </form>

      <section
        aria-label="Recorded activity"
        aria-busy={loading}
        className="mt-6 rounded-xl border bg-white p-6"
      >
        {loading && <p role="status">Loading activity...</p>}

        {!loading && error && (
          <div role="alert">
            <p className="text-red-600">{error}</p>
            <button
              onClick={() => load({ ...request })}
              className="mt-3 rounded-lg border px-4 py-2"
            >
              Try Again
            </button>
          </div>
        )}

        {!loading && !error && result && (
          <>
            <p role="status" className="mb-4 text-sm text-cdrd-muted">
              {result.total} event{result.total === 1 ? '' : 's'} found
            </p>

            {result.events.length === 0 && (
              <p className="py-6 text-cdrd-muted">
                No activity matches these filters.
              </p>
            )}

            {result.events.map(event => (
              <article
                key={event.id}
                className="border-b py-4 last:border-0"
              >
                <h2 className="font-semibold text-cdrd-navy">
                  {event.action.replaceAll('_', ' ')}
                </h2>

                <p className="mt-2 text-sm text-cdrd-muted">
                  {event.user
                    ? `${event.user.name} (@${event.user.username}, ID ${event.user.id})`
                    : 'No user recorded'}
                </p>

                <time
                  dateTime={event.createdAt}
                  className="mt-1 block text-sm text-cdrd-muted"
                >
                  {new Date(event.createdAt).toLocaleString('en-LK', {
                    timeZone: 'Asia/Colombo'
                  })}
                </time>

                {event.details != null && (
                  <details className="mt-3">
                    <summary className="cursor-pointer text-sm font-semibold text-cdrd-navy">
                      Event details
                    </summary>
                    <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 text-xs">
                      {JSON.stringify(event.details, null, 2)}
                    </pre>
                  </details>
                )}
              </article>
            ))}

            {result.totalPages > 1 && (
              <nav
                aria-label="Activity pages"
                className="mt-6 flex items-center justify-center gap-4"
              >
                <button
                  disabled={request.page === 1}
                  onClick={() =>
                    load({ ...request, page: request.page - 1 })
                  }
                  className="rounded-lg border px-3 py-2 disabled:opacity-40"
                >
                  Previous
                </button>

                <span>
                  Page {request.page} of {result.totalPages}
                </span>

                <button
                  disabled={request.page >= result.totalPages}
                  onClick={() =>
                    load({ ...request, page: request.page + 1 })
                  }
                  className="rounded-lg border px-3 py-2 disabled:opacity-40"
                >
                  Next
                </button>
              </nav>
            )}
          </>
        )}
      </section>
    </div>
  );
}