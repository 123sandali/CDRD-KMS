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
  ].filter(([, , permission]) => user.permissions.includes(permission));

  return (
    <div>
      <section className="rounded-2xl border-l-[5px] border-cdrd-orange bg-[linear-gradient(120deg,#042A59,#143F7C)] px-[clamp(1.5rem,5vw,3.5rem)] py-[clamp(1.5rem,5vw,3.5rem)] text-[#e4efff]">
        <p className="mb-2 text-xs font-extrabold tracking-[0.14em] text-[#ffd1af] uppercase">
          CDRD workspace
        </p>
        <h1 className="cdrd-page-title max-w-3xl break-words text-white">
          Welcome, {user.name}
        </h1>
        <p className="mt-4 max-w-xl leading-relaxed">
          Explore released research or continue your publication work.
        </p>
        {shortcuts.length > 0 && (
          <nav aria-label="Quick actions" className="mt-5 flex flex-wrap gap-2">
            {shortcuts.map(([label, path]) => (
              <Link
                key={path}
                to={path}
                className={`cdrd-button ${path === '/library' ? 'cdrd-button--accent' : 'cdrd-button--secondary'} text-sm`}
              >
                {label}
              </Link>
            ))}
          </nav>
        )}
      </section>

      {canRead && (
        <section
          aria-busy={loading}
          className="cdrd-card mt-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cdrd-line pb-3">
            <h2 className="text-xl font-bold text-cdrd-navy">
              Recent Publications
            </h2>
            <Link
              to="/library"
              className="cdrd-button cdrd-button--secondary text-sm"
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
              className="border-b border-cdrd-line py-4 last:border-0 last:pb-0"
            >
              <h3 className="font-bold text-cdrd-navy">
                <Link
                  to={`/library/${publication.id}`}
                  className="break-words underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-cdrd-blue"
                >
                  {publication.title}
                </Link>
              </h3>

              <p className="mt-1 text-sm text-cdrd-secondary-text">
                {publication.wing.name} · {publication.type.name}
                {' · '}{publication.year}
              </p>

              <p className="mt-2 line-clamp-2 text-sm leading-relaxed">
                {publication.abstract}
              </p>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
