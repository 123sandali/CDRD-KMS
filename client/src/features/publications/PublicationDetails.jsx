import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/axios';

export default function PublicationDetails() {
  const { id } = useParams();
  const [result, setResult] = useState(null);

  useEffect(() => {
    let active = true;

    api.get(`/publications/library/${id}`)
      .then(({ data }) => {
        if (active) setResult({ id, publication: data });
      })
      .catch(err => {
        if (active) {
          setResult({
            id,
            error: err.response?.status === 404
              ? 'Publication unavailable or access restricted.'
              : 'Unable to load this publication. Please try again.'
          });
        }
      });

    return () => { active = false; };
  }, [id]);

  const current = result?.id === id ? result : null;
  const publication = current?.publication;

  function attachmentUrl(fileId, download = false) {
    return api.getUri({
      url: `/attachments/${fileId}/content`,
      params: download ? { download: true } : undefined
    });
  }

  return (
    <div className="mx-auto max-w-5xl">
      <Link to="/library" className="font-semibold text-cdrd-orange">
        ← Knowledge Library
      </Link>

      {!current && (
        <p role="status" className="mt-6">Loading publication...</p>
      )}

      {current?.error && (
        <p role="alert" className="mt-6 text-red-600">
          {current.error}
        </p>
      )}

      {publication && (
        <div className="mt-6 space-y-6">
          <section className="rounded-xl border bg-white p-6">
            <h1 className="text-3xl font-bold text-cdrd-navy">
              {publication.title}
            </h1>

            <p className="mt-3 text-cdrd-muted">
              {publication.wing.name} · {publication.category.name}
              {' · '}{publication.type.name} · {publication.year}
            </p>

            <h2 className="mt-6 font-bold text-cdrd-navy">Authors</h2>
            <p className="mt-2">
              {publication.authors.map(author => author.name).join(', ')}
            </p>

            <h2 className="mt-6 font-bold text-cdrd-navy">
              Abstract / Summary
            </h2>
            <p className="mt-2 whitespace-pre-wrap leading-relaxed">
              {publication.abstract}
            </p>
          </section>

          <section className="rounded-xl border bg-white p-6">
            <h2 className="text-lg font-bold text-cdrd-navy">
              Documents
            </h2>

            {publication.attachments.length === 0 && (
              <p className="mt-4 text-cdrd-muted">No documents available.</p>
            )}

            {publication.attachments.map(file => (
              <div
                key={file.id}
                className="border-b py-4 last:border-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-medium text-cdrd-navy">{file.fileName}</p>
                  <p className="mt-1 text-sm text-cdrd-muted">
                    {(file.size / 1024 / 1024).toFixed(2)} MB
                  </p>
                </div>

                <div className="flex gap-4">
                  {file.mimeType === 'application/pdf' && publication.canDownload && (
                    <a
                      href={attachmentUrl(file.id)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-cdrd-navy"
                    >
                      Open PDF
                    </a>
                  )}

                  {file.mimeType === 'application/pdf' && !publication.canDownload && (
                    <Link
                      to={`/reader/${id}/${file.id}`}
                      state={{ fileName: file.fileName }}
                      className="font-semibold text-cdrd-navy"
                    >
                      Preview PDF
                    </Link>
                  )}

                  {publication.canDownload && (
                    <a
                      href={attachmentUrl(file.id, true)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-cdrd-orange"
                    >
                      Download
                    </a>
                  )}

                  {file.mimeType !== 'application/pdf' &&
                    !publication.canDownload && (
                      <span className="text-sm text-cdrd-muted">
                        Download restricted
                      </span>
                    )}
                </div>
                </div>
              </div>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}
