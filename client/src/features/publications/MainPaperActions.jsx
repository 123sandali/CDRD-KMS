import { Download } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';

function PdfIcon() {
  return (
    <svg width="20" height="24" viewBox="0 0 20 24" fill="none" aria-hidden="true" className="shrink-0">
      <path d="M4 1h8l5 5v17H4z" fill="white" stroke="#d1d5db" />
      <path d="M12 1v5h5" stroke="#d1d5db" />
      <rect x="0" y="5" width="14" height="8" rx="1" fill="#dc2626" />
      <text x="7" y="11" textAnchor="middle" fill="white" fontSize="6" fontWeight="700" fontFamily="Arial, sans-serif">PDF</text>
      <path d="m7 19 3-5 3 5M8 18h4" stroke="#dc2626" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const viewStyle = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-sm bg-[#0077ad] px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#005f8b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cdrd-blue sm:text-base';

export default function MainPaperActions({ file, canDownload, publicationId }) {
  if (!file) return null;
  const pdf = file.mimeType === 'application/pdf';
  const url = api.getUri({ url: `/attachments/${file.id}/content` });

  return (
    <div aria-label="Main paper actions" className="flex flex-wrap items-center gap-x-6 gap-y-2">
      {pdf && (canDownload ? (
        <a href={url} target="_blank" rel="noopener noreferrer" title="View main paper PDF"
          className={viewStyle}>
          <PdfIcon /> View PDF
        </a>
      ) : (
        // Restricted readers use rendered pages rather than receiving the original PDF.
        <Link to={`/reader/${publicationId}/${file.id}`} state={{ fileName: file.title || file.fileName }}
          title="View main paper PDF" className={viewStyle}>
          <PdfIcon /> View PDF
        </Link>
      ))}
      {canDownload && (
        <a href={`${url}?download=true`} target="_blank" rel="noopener noreferrer" title="Download main paper"
          className="inline-flex min-h-11 items-center gap-2 py-2 text-sm font-medium text-[#0077ad] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cdrd-blue sm:text-base">
          <Download size={20} aria-hidden="true" /> {pdf ? 'Download main paper' : 'Download Word'}
        </a>
      )}
      {!canDownload && <span className="text-xs text-cdrd-muted">{pdf ? 'Downloads restricted' : 'Main paper access restricted'}</span>}
    </div>
  );
}
