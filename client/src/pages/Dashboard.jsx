import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import api from '../api/axios';

export default function Dashboard() {
  const { user } = useAuth();
  const [publications, setPublications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const canRead = user.permissions.includes('publication:read');

  useEffect(() => {
    if (!canRead) return;

    let active = true;

    api.get('/publications', {
      params: { page: 1, limit: 5 }
    })
      .then(({ data }) => {
        if (active) setPublications(data.publications);
      })
      .catch(() => {
        if (active) {
          setError('Unable to load recent publications. Please try the Knowledge Library.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [canRead]);

  const shortcuts = [
    ['Knowledge Library', '/library', 'publication:read'],
    ['New Publication', '/publications/new', 'publication:create'],
    ['Assess Submissions', '/assessments', 'publication:assess'],
    ['Release Publications', '/releases', 'publication:publish']
  ];

  return (
    <div>
      <h1 className="text-3xl font-bold text-cdrd-navy">
        Welcome, {user.name}
      </h1>

      <p className="mt-3 text-cdrd-muted">
        Explore approved research publications and manage your submissions.
      </p>

      <section className="mt-8 rounded-xl bg-cdrd-navy p-10 text-white">
        <h2 className="text-2xl font-semibold">
          Preserve Research. Share Knowledge.
        </h2>
        <p className="mt-3">
          A centralized platform for institutional knowledge sharing.
        </p>
      </section>

      <nav
        aria-label="Quick actions"
        className="mt-6 flex flex-wrap gap-3"
      >
        {shortcuts
          .filter(([, , permission]) =>
            user.permissions.includes(permission)
          )
          .map(([label, path]) => (
            <Link
              key={path}
              to={path}
              className="rounded-lg border bg-white px-5 py-3 font-semibold text-cdrd-navy hover:bg-blue-50"
            >
              {label}
            </Link>
          ))}
      </nav>

      {canRead && (
        <section
          aria-busy={loading}
          className="mt-8 rounded-xl border bg-white p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-cdrd-navy">
              Recent Publications
            </h2>
            <Link
              to="/library"
              className="font-semibold text-cdrd-orange"
            >
              View All →
            </Link>
          </div>

          {loading && (
            <p role="status" className="mt-4">
              Loading publications...
            </p>
          )}

          {error && (
            <p role="alert" className="mt-4 text-red-600">
              {error}
            </p>
          )}

          {!loading && !error && publications.length === 0 && (
            <p className="mt-4 text-cdrd-muted">
              No publications have been released yet.
            </p>
          )}

          {!loading && !error && publications.map(publication => (
            <article
              key={publication.id}
              className="border-b py-5 last:border-0"
            >
              <h3 className="font-bold text-cdrd-navy">
                <Link
                  to={`/library/${publication.id}`}
                  className="hover:underline"
                >
                  {publication.title}
                </Link>
              </h3>

              <p className="mt-2 text-sm text-cdrd-muted">
                {publication.wing.name} · {publication.type.name}
                {' · '}{publication.year}
              </p>

              <p className="mt-2 line-clamp-2">
                {publication.abstract}
              </p>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}