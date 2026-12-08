import { attachmentVisibilityLabel, isSupportingAttachment } from './attachmentVisibility';

export default function AttachmentInfo({ file }) {
  const kind = file.isMainPaper ? 'Main paper'
    : file.datasetPath ? 'Dataset location'
    : file.externalUrl ? (file.mimeType === 'application/vnd.cdrd.github' ? 'Source code (GitHub)' : 'External link')
    : file.youtubeVideoId ? 'YouTube video'
    : file.mimeType.startsWith('image/') ? 'Image' : 'Supporting document';

  return (
    <div className="min-w-0">
      <p className="break-words font-medium text-cdrd-navy">{file.title || file.fileName}</p>
      {file.datasetPath && <p className="mt-2 break-all rounded-md bg-slate-100 px-3 py-2 font-mono text-sm text-cdrd-navy">{file.datasetPath}</p>}
      {file.title && file.title !== file.fileName && <p className="mt-1 break-all text-xs text-cdrd-muted">{file.fileName}</p>}
      <p className="mt-1 text-xs text-cdrd-muted">
        <span className={file.isMainPaper ? 'font-semibold text-cdrd-navy' : ''}>{kind}</span>
        {!file.datasetPath && !file.externalUrl && !file.youtubeVideoId && ` · ${(file.size / 1024 / 1024).toFixed(2)} MB`}
      </p>
      {isSupportingAttachment(file) && file.visibility && file.visibility !== 'ALL' && (
        <p className="mt-2 inline-block rounded-md bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800">
          {attachmentVisibilityLabel(file.visibility)}
        </p>
      )}
    </div>
  );
}
