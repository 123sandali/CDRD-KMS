import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/axios';
import { useToast } from '../../context/useToast';
import AttachmentActions from './AttachmentActions';
import AttachmentInfo from './AttachmentInfo';
import MainPaperActions from './MainPaperActions';

export default function PublicationDetails() {
  const { id } = useParams();
  const { showToast } = useToast();
  const [result, setResult] = useState(null);

  useEffect(() => {
    let active = true;

    api.get(`/publications/library/${id}`)
      .then(({ data }) => {
        if (active) setResult({ id, publication: data });
      })
      .catch(err => {
        if (!active) return;
        const message = err.response?.status === 404
          ? 'Publication unavailable or access restricted.'
          : 'Unable to load this publication. Please try again.';
        setResult({ id, error: message });
        showToast(message, 'error');
      });

    return () => { active = false; };
  }, [id, showToast]);

  const current = result?.id === id ? result : null;
  const publication = current?.publication;
  const mainPaper = publication?.attachments.find(file => file.isMainPaper);
  const supportingAttachments = publication?.attachments.filter(file => !file.isMainPaper) || [];

  return (
    <div className="mx-auto max-w-5xl">
      <Link to="/library" className="cdrd-button cdrd-button--secondary text-sm">
        ← Knowledge Library
      </Link>

      {!current && <p role="status" className="mt-6">Loading publication...</p>}

      {current?.error && <p role="alert" className="mt-6 text-red-600">{current.error}</p>}

      {publication && (
        <div className="mt-5 space-y-4">
          <section className="cdrd-card">
            <h1 className="cdrd-page-title break-words">{publication.title}</h1>

            <p className="mt-3 text-sm text-cdrd-secondary-text">
              {publication.wing.name} · {publication.category.name}
              {' · '}{publication.type.name} · {publication.year}
            </p>

            <h2 className="mt-5 font-semibold text-cdrd-navy">Authors</h2>
            <p className="mt-2">
              {publication.authors.map(author => author.name).join(', ')}
            </p>

            {mainPaper && <div className="mt-6">
              <MainPaperActions file={mainPaper} canDownload={publication.canDownload} publicationId={id} />
            </div>}

            <h2 className="mt-5 font-semibold text-cdrd-navy">Abstract / Summary</h2>
            <p className="mt-2 break-words whitespace-pre-wrap leading-relaxed">
              {publication.abstract}
            </p>
          </section>

          {supportingAttachments.length > 0 && <section className="cdrd-card">
            <h2 className="text-lg font-bold text-cdrd-navy">Supporting attachments</h2>

            {supportingAttachments.map(file => (
              <div key={file.id} className="border-b border-cdrd-line py-4 last:border-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <AttachmentInfo file={file} />
                  <AttachmentActions
                    file={file}
                    canDownload={publication.canDownload}
                    previewPath={`/reader/${id}/${file.id}`}
                    showDownload
                  />
                </div>
              </div>
            ))}
          </section>}
        </div>
      )}
    </div>
  );
}
