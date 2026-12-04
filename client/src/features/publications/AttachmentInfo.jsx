export default function AttachmentInfo({ file }) {
  const kind = file.isMainPaper ? 'Main paper'
    : file.externalUrl ? (file.mimeType === 'application/vnd.cdrd.github' ? 'Source code (GitHub)' : 'External link')
    : file.youtubeVideoId ? 'YouTube video'
    : file.mimeType.startsWith('image/') ? 'Image' : 'Supporting document';

  return (
    <div className="min-w-0">
      <p className="break-words font-medium text-cdrd-navy">{file.title || file.fileName}</p>
      {file.title && file.title !== file.fileName && <p className="mt-1 break-all text-xs text-cdrd-muted">{file.fileName}</p>}
      <p className="mt-1 text-xs text-cdrd-muted">
        <span className={file.isMainPaper ? 'font-semibold text-cdrd-navy' : ''}>{kind}</span>
        {!file.externalUrl && !file.youtubeVideoId && ` · ${(file.size / 1024 / 1024).toFixed(2)} MB`}
      </p>
    </div>
  );
}
