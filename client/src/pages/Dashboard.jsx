import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import api from '../api/axios';
import publicationThumbnail from '../assets/publication-thumbnail-editorial.png';
import dashboardBackground from '../assets/dashboard-emblem-background.png';

export default function Dashboard() {
  const { user } = useAuth();
  const [publications, setPublications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedIds, setExpandedIds] = useState([]);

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
    ['New Publication', '/publications/new', 'publication:create']
  ].filter(([, , permission]) => user.permissions.includes(permission));

  return (
    <div>
      <section
        className="flex min-h-[360px] flex-col items-start justify-center overflow-hidden rounded-2xl bg-cdrd-navy bg-cover bg-left bg-no-repeat px-[clamp(1.5rem,5vw,3.5rem)] py-14 text-left text-white sm:min-h-[400px]"
        style={{ backgroundImage: `linear-gradient(90deg, rgba(4, 22, 44, 0.94), rgba(4, 22, 44, 0.7) 50%, rgba(4, 22, 44, 0.15)), url(${dashboardBackground})` }}
      >
        <p className="mb-3 text-xs font-bold tracking-[0.18em] text-slate-200 uppercase">
          CDRD workspace
        </p>
        <h1 className="max-w-xl text-3xl font-bold leading-tight break-words text-white sm:text-4xl lg:text-5xl">
          Welcome, {user.name}
        </h1>
        <p className="mt-4 max-w-xl leading-relaxed text-slate-100">
          Explore released research or continue your publication work.
        </p>
        {shortcuts.length > 0 && (
          <nav aria-label="Quick actions" className="mt-7 flex max-w-xl flex-wrap gap-3">
            {shortcuts.map(([label, path]) => (
              <Link
                key={path}
                to={path}
                className={`cdrd-button ${path === '/library' ? 'bg-white text-cdrd-navy' : 'border-white/50 bg-cdrd-navy/80 text-white'} text-sm`}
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
          className="mt-6 border-t border-cdrd-line bg-white px-4 py-6 sm:px-8 sm:py-8"
        >
          <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-normal text-cdrd-orange sm:text-3xl">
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
              className="mb-9 grid grid-cols-[72px_minmax(0,1fr)] items-start gap-4 last:mb-0 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-8 lg:gap-12"
            >
              <img
                src={publicationThumbnail}
                alt=""
                width={140}
                height={180}
                loading="lazy"
                className="h-24 w-[72px] border border-cdrd-line bg-slate-50 object-cover sm:h-[180px] sm:w-[140px]"
              />

              <div className="min-w-0 [overflow-wrap:anywhere]">
                <h3 className="text-lg font-normal leading-relaxed text-[#187ca0] sm:text-xl">
                  <Link
                    to={`/library/${publication.id}`}
                    className="break-words underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-cdrd-blue"
                  >
                    {publication.title}
                  </Link>
                </h3>

                <p className="mt-1 text-sm leading-relaxed text-cdrd-secondary-text sm:text-base">
                  ({publication.wing.name}, {publication.year})
                  {' '}{publication.authors?.map(author => author.name).join('; ')}
                  {' · '}{publication.type.name}
                </p>

                <p
                  id={`recent-abstract-${publication.id}`}
                  className={`mt-1 text-sm leading-relaxed text-cdrd-text sm:text-base ${expandedIds.includes(publication.id) ? '' : 'line-clamp-2'}`}
                >
                  {publication.abstract}
                </p>
                <button
                  type="button"
                  aria-expanded={expandedIds.includes(publication.id)}
                  aria-controls={`recent-abstract-${publication.id}`}
                  onClick={() => setExpandedIds(current => current.includes(publication.id)
                    ? current.filter(id => id !== publication.id)
                    : [...current, publication.id])}
                  className="mt-1 rounded text-sm text-[#187ca0] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-cdrd-blue sm:text-base"
                >
                  {expandedIds.includes(publication.id) ? '⌃ Show less' : '⌄ Show more'}
                </button>
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
