import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/axios';

export default function SubmissionHistory() {
  const { id } = useParams();
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(`/publications/${id}/history`)
      .then(({ data }) => setHistory(data))
      .catch(() => setError('Unable to load submission history.'))
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <div className="mx-auto max-w-4xl">
      <Link to="/my-publications" className="text-cdrd-orange">
        ← My Publications
      </Link>

      <h1 className="my-6 text-3xl font-bold text-cdrd-navy">
        Submission History
      </h1>

      <div className="rounded-xl bg-white p-6 shadow-sm">
        {loading && <p>Loading...</p>}
        {error && <p role="alert" className="text-red-600">{error}</p>}

        {!loading && !error && history.length === 0 && (
          <p>No submission history available.</p>
        )}

        {!loading && !error && history.map(event => (
          <div key={event.id} className="border-b py-4 last:border-0">
            <p className="font-semibold text-cdrd-navy">
              {event.fromStatus?.replaceAll('_', ' ') || 'New'}
              {' → '}
              {event.toStatus.replaceAll('_', ' ')}
            </p>

            <p className="mt-1 text-sm text-cdrd-muted">
              {new Date(event.createdAt).toLocaleString('en-LK', {
                timeZone: 'Asia/Colombo'
              })}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}