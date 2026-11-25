import { useEffect, useState } from 'react';
import api from '../../api/axios';
import AdminNavigation from './AdminNavigation';

function AccessForm({ publication }) {
  const [visibility, setVisibility] = useState(
    publication.accessRule?.visibility ?? 'ALL_STAFF'
  );
  const [allowDownload, setAllowDownload] = useState(
    publication.accessRule?.allowDownload ?? true
  );
  const [isShown, setIsShown] = useState(publication.accessRule?.isShown ?? true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      const { data } = await api.put(
        `/admin/publication-access/${publication.id}`,
        { visibility, allowDownload, isShown }
      );

      setIsShown(data.isShown);
      setVisibility(data.visibility);
      setAllowDownload(data.allowDownload);
      setFeedback({ message: 'Access settings saved.' });
    } catch (error) {
      setFeedback({
        error: true,
        message: error.response?.data?.message || 'Unable to save access settings.'
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="border-b border-cdrd-line py-5 last:border-0">
      <h2 className="font-semibold text-cdrd-navy">{publication.title}</h2>
      <p className="mt-1 text-sm text-cdrd-secondary-text">
        {publication.wing.name} · {publication.status === 'APPROVED' ? 'Approved' : 'Published'}
      </p>

      <form onSubmit={save} className="mt-4">
        <fieldset disabled={saving} className="flex flex-wrap items-end gap-4">
          <legend className="sr-only">Access settings for {publication.title}</legend>

          <label className="grid gap-1 text-sm font-medium">
            Visibility
            <select
              value={visibility}
              onChange={event => {
                setVisibility(event.target.value);
                setFeedback(null);
              }}
              className="cdrd-control"
            >
              <option value="ALL_STAFF">All staff</option>
              <option value="WING_ONLY">Publication wing only</option>
            </select>
          </label>

          <label className="flex items-center gap-2 py-2 text-sm">
            <input
              type="checkbox"
              checked={allowDownload}
              onChange={event => {
                setAllowDownload(event.target.checked);
                setFeedback(null);
              }}
            />
            Allow downloads
          </label>

          <div className="grid gap-2 text-sm font-medium">
            <span>Appearance</span>
            <button type="button" role="switch" aria-checked={isShown}
              aria-label={`Show ${publication.title}`}
              onClick={() => { setIsShown(current => !current); setFeedback(null); }}
              className={`flex h-7 w-20 items-center justify-between rounded-full px-1.5 text-[11px] font-bold text-white focus-visible:outline-2 focus-visible:outline-cdrd-blue ${isShown ? 'bg-cdrd-orange' : 'bg-slate-600'}`}>
              <span className={`size-4 rounded-full bg-white ${isShown ? 'order-2' : ''}`} />
              {isShown ? 'SHOW' : 'HIDE'}
            </button>
          </div>

          <button type="submit" className="cdrd-button">
            {saving ? 'Saving…' : 'Save settings'}
          </button>
        </fieldset>
      </form>

      {feedback && (
        <p
          role={feedback.error ? 'alert' : 'status'}
          className={feedback.error ? 'mt-2 text-red-600' : 'mt-2 text-green-700'}
        >
          {feedback.message}
        </p>
      )}
    </article>
  );
}

export default function PublicationAccess() {
  const [search, setSearch] = useState('');
  const [request, setRequest] = useState({ page: 1 });
  const [result, setResult] = useState(null);

  useEffect(() => {
    let active = true;

    api.get('/admin/publication-access', {
      params: { ...request, limit: 20 }
    })
      .then(({ data }) => {
        if (active) setResult({ request, data });
      })
      .catch(error => {
        if (!active) return;

        setResult({
          request,
          error: error.response?.status === 403
            ? 'Super Admin access is required.'
            : 'Unable to load publications.'
        });
      });

    return () => { active = false; };
  }, [request]);

  const current = result?.request === request ? result : null;
  const data = current?.data;

  function searchPublications(event) {
    event.preventDefault();
    const title = search.trim();
    setRequest({ page: 1, ...(title && { search: title }) });
  }

  return (
    <div>
      <AdminNavigation />
      <h1 className="cdrd-page-title">Publication Settings</h1>
      <p className="mt-2 text-cdrd-secondary-text">
        Manage appearance, audience, and downloads for approved and published work. Changes apply when saved.
      </p>

      <form onSubmit={searchPublications} className="mt-6 flex flex-wrap items-end gap-3">
        <label className="grid flex-1 gap-1 text-sm font-medium">
          Publication title
          <input
            value={search}
            onChange={event => setSearch(event.target.value)}
            maxLength={200}
            className="cdrd-control"
          />
        </label>
        <button type="submit" className="cdrd-button">
          Search
        </button>
      </form>

      <section aria-label="Publication access rules" aria-busy={!current} className="mt-6 cdrd-card">
        {!current && <p role="status">Loading publications…</p>}

        {current?.error && (
          <div>
            <p role="alert" className="text-red-600">{current.error}</p>
            <button type="button" onClick={() => setRequest({ ...request })} className="mt-2 underline">
              Try again
            </button>
          </div>
        )}

        {data?.publications.length === 0 && <p>No matching publications.</p>}
        {data?.publications.map(publication => (
          <AccessForm key={publication.id} publication={publication} />
        ))}

        {data?.totalPages > 1 && (
          <nav aria-label="Publication access pages" className="mt-5 flex items-center justify-center gap-4">
            <button
              type="button"
              disabled={request.page === 1}
              onClick={() => setRequest({ ...request, page: request.page - 1 })}
              className="cdrd-button cdrd-button--secondary"
            >
              Previous
            </button>
            <span>Page {request.page} of {data.totalPages}</span>
            <button
              type="button"
              disabled={request.page >= data.totalPages}
              onClick={() => setRequest({ ...request, page: request.page + 1 })}
              className="cdrd-button cdrd-button--secondary"
            >
              Next
            </button>
          </nav>
        )}
      </section>
    </div>
  );
}
