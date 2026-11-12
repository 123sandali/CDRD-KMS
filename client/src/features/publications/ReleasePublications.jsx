import { useEffect, useState } from 'react';
import api from '../../api/axios';

import PublicationStatus from './PublicationStatus';

export default function ReleasePublications() {
  const [publications, setPublications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;

    api.get('/publications/approved')
      .then(({ data }) => {
        if (active) setPublications(data);
      })
      .catch(() => {
        if (active) setError('Unable to load approved publications.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  async function release(publication) {
    if (!window.confirm(`Release "${publication.title}" to the internal library?`)) {
      return;
    }

    setBusyId(publication.id);
    setError('');
    setMessage('');

    try {
      await api.post(`/publications/${publication.id}/publish`);

      setPublications(items =>
        items.filter(item => item.id !== publication.id)
      );

      setMessage('Publication released successfully.');
    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to release this publication.'
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <h1 className="text-3xl font-bold text-cdrd-navy">
        Release Publications
      </h1>
      <p className="mt-2 text-cdrd-muted">
        Approved publications awaiting release to the internal Knowledge Library.
      </p>

      {message && (
        <p role="status" className="mt-4 text-green-700">{message}</p>
      )}
      {error && (
        <p role="alert" className="mt-4 text-red-600">{error}</p>
      )}

      <section aria-busy={loading} className="mt-6 rounded-xl bg-white p-6">
        {loading && <p role="status">Loading publications...</p>}

        {!loading && !error && publications.length === 0 && (
          <p className="text-cdrd-muted">
            No publications awaiting release.
          </p>
        )}

        {publications.map(publication => (
          <article
            key={publication.id}
            className="flex flex-wrap items-center justify-between gap-4 border-b py-4 "
          >
            <div>
              <h2 className="font-semibold text-cdrd-navy">
                {publication.title}
              </h2>
              <p className="mt-1 text-sm text-cdrd-muted">
                {publication.owner.name} · {publication.wing.name}
                {' · '}{publication.year}
              </p>
              <PublicationStatus status="APPROVED" className="mt-2" />
            </div>

            <button
              onClick={() => release(publication)}
              disabled={busyId !== null}
              className="rounded-lg bg-cdrd-orange px-4 py-2 font-semibold text-white disabled:opacity-50"
            >
              {busyId === publication.id ? 'Releasing...' : 'Release'}
            </button>
          </article>
        ))}
      </section>
    </div>
  );
}
