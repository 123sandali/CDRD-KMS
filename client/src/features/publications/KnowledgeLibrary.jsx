import { useEffect, useState } from 'react';
import api from '../../api/axios';
import { Link } from 'react-router-dom';

const emptyFilters = {
  search: '',
  author: '',
  wingId: '',
  categoryId: '',
  typeId: '',
  year: ''
};

export default function KnowledgeLibrary() {
  // Keep typed filters separate from the query applied with Search.
  const [filters, setFilters] = useState(emptyFilters);
  const [query, setQuery] = useState({});
  const [page, setPage] = useState(1);
  const [options, setOptions] = useState(null);
  const [optionsError, setOptionsError] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    Promise.all([
      api.get('/wings'),
      api.get('/categories'),
      api.get('/publication-types')
    ])
      .then(([wings, categories, types]) => {
        if (active) {
          setOptions({
            wings: wings.data,
            categories: categories.data,
            types: types.data
          });
        }
      })
      .catch(() => {
        if (active) {
          setOptionsError('Some filters are unavailable. Search and year filtering still work.');
        }
      });

    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;

    api.get('/publications', {
      params: { ...query, page, limit: 20 }
    })
      .then(({ data }) => {
        if (active) setResult(data);
      })
      .catch(() => {
        if (active) {
          setError('Unable to load publications. Please try searching again.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [query, page]);

  function changeFilter(event) {
    const { name, value } = event.target;
    setFilters(current => ({ ...current, [name]: value }));
  }

  function search(event) {
    event.preventDefault();

    const values = Object.fromEntries(
      Object.entries(filters)
        .map(([key, value]) => [key, value.trim()])
        .filter(([, value]) => value !== '')
    );

    setLoading(true);
    setError('');
    setPage(1);
    setQuery(values);
  }

  function clearFilters() {
    setFilters(emptyFilters);
    setLoading(true);
    setError('');
    setPage(1);
    setQuery({});
  }

  function changePage(nextPage) {
    setLoading(true);
    setError('');
    setPage(nextPage);
  }

  const dropdowns = [
    ['wingId', 'Wing', options?.wings],
    ['categoryId', 'Category', options?.categories],
    ['typeId', 'Publication Type', options?.types]
  ];

  return (
    <div>
      <div className="cdrd-page-intro">
        <h1 className="cdrd-page-title">
          Knowledge Library
        </h1>
        <p className="cdrd-page-description">Find approved and released research publications.</p>
      </div>

      <div className="grid items-start gap-5 md:grid-cols-[minmax(225px,1fr)_minmax(0,3fr)]">
        <form
          onSubmit={search}
          className="cdrd-card space-y-3"
        >
          <h2 className="font-bold text-cdrd-navy">Search & Filters</h2>

          <div>
            <label htmlFor="library-search" className="block text-sm font-semibold text-cdrd-navy">
              Title or abstract
            </label>
            <input
              id="library-search"
              name="search"
              value={filters.search}
              onChange={changeFilter}
              maxLength={200}
              className="cdrd-control mt-1 text-sm"
            />
          </div>

          <div>
            <label htmlFor="library-author" className="block text-sm font-semibold text-cdrd-navy">
              Author
            </label>
            <input
              id="library-author"
              name="author"
              value={filters.author}
              onChange={changeFilter}
              maxLength={200}
              className="cdrd-control mt-1 text-sm"
            />
          </div>

          {dropdowns.map(([name, label, items]) => (
            <div key={name}>
              <label htmlFor={name} className="block text-sm font-semibold text-cdrd-navy">
                {label}
              </label>
              <select
                id={name}
                name={name}
                value={filters[name]}
                onChange={changeFilter}
                disabled={!items}
                className="cdrd-control mt-1 text-sm"
              >
                <option value="">All</option>
                {items?.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>
          ))}

          <div>
            <label htmlFor="library-year" className="block text-sm font-semibold text-cdrd-navy">
              Year
            </label>
            <input
              id="library-year"
              name="year"
              type="number"
              min="1900"
              max="2100"
              step="1"
              value={filters.year}
              onChange={changeFilter}
              className="cdrd-control mt-1 text-sm"
            />
          </div>

          {optionsError && (
            <p role="alert" className="text-sm text-amber-700">
              {optionsError}
            </p>
          )}

          <button
            type="submit"
            className="cdrd-button w-full text-sm"
          >
            Search
          </button>

          <button
            type="button"
            onClick={clearFilters}
            className="cdrd-button cdrd-button--secondary w-full text-sm"
          >
            Clear Filters
          </button>
        </form>

        <section
          aria-label="Library results"
          aria-busy={loading}
          className="cdrd-card min-w-0"
        >
          {loading && <p role="status">Loading publications...</p>}

          {!loading && error && (
            <p role="alert" className="text-red-600">{error}</p>
          )}

          {!loading && !error && result && (
            <>
              <p role="status" className="border-b border-cdrd-line pb-3 text-sm font-semibold text-cdrd-secondary-text">
                {result.total} publication{result.total === 1 ? '' : 's'} found
              </p>

              {result.publications.length === 0 && (
                <p className="py-8 text-center text-cdrd-muted">
                  No publications match your search.
                </p>
              )}

              {result.publications.map(publication => (
                <article
                  key={publication.id}
                  className="border-b border-cdrd-line py-4 last:border-0"
                >
                  <h2 className="break-words text-base font-bold text-cdrd-navy">
                    <Link
                        to={`/library/${publication.id}`}
                        className="rounded underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-cdrd-blue"
                    >
                        {publication.title}
                    </Link>
                  </h2>

                  <p className="mt-1 text-sm text-cdrd-secondary-text">
                    {publication.wing.name} · {publication.category.name}
                    {' · '}{publication.type.name} · {publication.year}
                  </p>

                  <p className="mt-1 text-sm text-cdrd-secondary-text">
                    {publication.authors.map(author => author.name).join(', ')}
                  </p>

                  <p className="mt-2 line-clamp-3 break-words text-sm leading-relaxed">
                    {publication.abstract}
                  </p>
                </article>
              ))}

              {result.totalPages > 1 && (
                <nav
                  aria-label="Library pages"
                  className="mt-5 flex flex-wrap items-center justify-center gap-3"
                >
                  <button
                    disabled={page === 1}
                    onClick={() => changePage(page - 1)}
                    className="cdrd-button cdrd-button--secondary text-sm"
                  >
                    Previous
                  </button>

                  <span>Page {page} of {result.totalPages}</span>

                  <button
                    disabled={page >= result.totalPages}
                    onClick={() => changePage(page + 1)}
                    className="cdrd-button cdrd-button--secondary text-sm"
                  >
                    Next
                  </button>
                </nav>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}