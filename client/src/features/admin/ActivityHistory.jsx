import { useEffect, useState } from 'react';
import api from '../../api/axios';
import AdminNavigation from './AdminNavigation';

const labels = {
  isShown: 'Appearance', visibility: 'Audience', allowDownload: 'Downloads',
  publicationId: 'Publication reference', updatedUserId: 'Account reference',
  createdUserId: 'Account reference', requireReleaseAuthorization: 'Manual release required'
};

function readable(value) {
  const text = String(value).replaceAll('_', ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function displayValue(key, value) {
  if (key === 'isShown') return value ? 'Shown' : 'Hidden';
  if (key === 'visibility') return value === 'WING_ONLY' ? 'Publication wing only' : readable(value);
  if (key === 'allowDownload') return value ? 'Allowed' : 'Not allowed';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (value == null) return 'Not assigned';
  if (Array.isArray(value)) return value.map(item => readable(item)).join(', ') || 'None';
  if (typeof value === 'object') return Object.entries(value).map(([name, item]) => `${readable(name)} — ${displayValue(name, item)}`).join('; ');
  return typeof value === 'string' && /^[A-Z_]+$/.test(value) ? readable(value) : String(value);
}

export default function ActivityHistory() {
  const [filters, setFilters] = useState({ action: '', user: '' });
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
      ...(filters.user.trim() && { user: filters.user.trim() })
    });
  }

  return (
    <div>
      <AdminNavigation />

      <h1 className="cdrd-page-title">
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
            className="mt-2 cdrd-control"
          />
        </div>

        <div>
          <label htmlFor="activity-user" className="block font-medium">
            Performed by
          </label>
          <input
            id="activity-user"
            type="search"
            maxLength={100}
            placeholder="Name or username"
            value={filters.user}
            onChange={event =>
              setFilters(current => ({
                ...current,
                user: event.target.value
              }))
            }
            className="mt-2 cdrd-control"
          />
        </div>

        <button
          type="submit"
          className="cdrd-button"
        >
          Search
        </button>

        <button
          type="button"
          onClick={() => {
            setFilters({ action: '', user: '' });
            load({ page: 1 });
          }}
          className="cdrd-button cdrd-button--secondary"
        >
          Clear
        </button>
      </form>

      <section
        aria-label="Recorded activity"
        aria-busy={loading}
        className="mt-6 cdrd-card"
      >
        {loading && <p role="status">Loading activity...</p>}

        {!loading && error && (
          <div role="alert">
            <p className="text-red-600">{error}</p>
            <button
              onClick={() => load({ ...request })}
              className="mt-3 cdrd-button cdrd-button--secondary"
            >
              Try Again
            </button>
          </div>
        )}

        {!loading && !error && result && (
          <>
            <p role="status" className="mb-4 text-sm text-cdrd-secondary-text">
              {result.total} event{result.total === 1 ? '' : 's'} found
            </p>

            {result.events.length === 0 && (
              <p className="py-6 text-cdrd-secondary-text">
                No activity matches these filters.
              </p>
            )}

            {result.events.map(event =>(
              <article
                key={event.id}
                className="border-b border-cdrd-line py-4 last:border-0"
              >
                <h2 className="font-semibold text-cdrd-navy">
                  {readable(event.action)}
                </h2>

                <p className="mt-2 text-sm text-cdrd-secondary-text">
                  {event.user
                    ? `${event.user.name} (@${event.user.username})`
                    : 'No user recorded'}
                </p>

                <time
                  dateTime={event.createdAt}
                  className="mt-1 block text-sm text-cdrd-secondary-text"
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
                    <dl className="mt-3 grid gap-3 rounded-lg bg-slate-50 p-4 text-sm sm:grid-cols-2">
                      {event.publication && <div><dt className="text-cdrd-secondary-text">Publication</dt><dd className="font-medium">{event.publication.title}</dd></div>}
                      {event.account && <div><dt className="text-cdrd-secondary-text">Account</dt><dd>{event.account.name} (@{event.account.username})</dd></div>}
                      {Object.entries(event.details).map(([key, value]) => {
                        if ((key === 'publicationId' && event.publication) ||
                            (['updatedUserId', 'createdUserId'].includes(key) && event.account)) return null;
                        return <div key={key}>
                          <dt className="text-cdrd-secondary-text">{labels[key] || readable(key.replace(/([a-z])([A-Z])/g, '$1 $2'))}</dt>
                          <dd className="mt-1 break-words font-medium">{displayValue(key, value)}</dd>
                        </div>;
                      })}
                    </dl>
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
                  className="cdrd-button cdrd-button--secondary"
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
                  className="cdrd-button cdrd-button--secondary"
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
