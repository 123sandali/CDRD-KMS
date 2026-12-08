import { Link } from 'react-router-dom';
import api from '../../api/axios';
import { useToast } from '../../context/useToast';

const linkStyle = 'whitespace-nowrap text-sm font-semibold text-cdrd-navy underline-offset-4 hover:underline';

function CopyDatasetPath({ path }) {
  const { showToast } = useToast();
  async function copy() {
    try {
      await navigator.clipboard.writeText(path);
      showToast('Dataset path copied.', 'success');
    } catch {
      showToast('Select and copy the dataset path manually.', 'info');
    }
  }
  return <button type="button" onClick={copy} className={linkStyle}>Copy path</button>;
}

export default function AttachmentActions({ file, canDownload = true, previewPath, showDownload = false, contentPath, compact = false }) {
  if (file.datasetPath) return <CopyDatasetPath path={file.datasetPath} />;
  if (file.externalUrl) {
    let url;
    try { url = new URL(file.externalUrl); } catch { /* Show a safe fallback for invalid stored links. */ }
    if (!url || url.protocol !== 'https:' || url.username || url.password)
      return <span className="text-sm text-cdrd-muted">Link unavailable</span>;
    return (
      <a href={url.href} target="_blank" rel="noopener noreferrer" className={linkStyle} title={url.hostname}>
        {compact ? 'Open ↗' : file.mimeType === 'application/vnd.cdrd.github' ? 'View source code ↗' : 'Open link ↗'}
      </a>
    );
  }
  if (file.youtubeVideoId) {
    return (
      <a href={`https://www.youtube.com/watch?v=${encodeURIComponent(file.youtubeVideoId)}`}
        target="_blank" rel="noopener noreferrer" className={linkStyle}>
        {compact ? 'View ↗' : 'Watch on YouTube ↗'}
      </a>
    );
  }

  const pdf = file.mimeType === 'application/pdf';
  const image = file.mimeType.startsWith('image/');

  if (!canDownload) {
    if (pdf && previewPath) {
      return <Link to={previewPath} state={{ fileName: file.title || file.fileName }} className={linkStyle}>{compact ? 'View' : 'Preview PDF'}</Link>;
    }
    return <span className="text-sm text-cdrd-muted">File access restricted</span>;
  }

  const url = api.getUri({ url: contentPath || `/attachments/${file.id}/content` });

  return (
    <div className="flex flex-wrap gap-4">
      {(pdf || image) && (
        <a href={url} target="_blank" rel="noopener noreferrer" className={linkStyle}>
          {compact ? 'View' : pdf ? 'Open PDF' : 'View image'}
        </a>
      )}
      {(showDownload || (!pdf && !image)) && (
        <a href={`${url}?download=true`} target="_blank" rel="noopener noreferrer" className={linkStyle}>Download</a>
      )}
    </div>
  );
}
