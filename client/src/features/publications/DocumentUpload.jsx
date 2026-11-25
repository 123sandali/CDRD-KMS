import { useEffect, useState } from 'react';
import api from '../../api/axios';
import { useNavigate } from 'react-router-dom';
import AttachmentActions from './AttachmentActions';
import { useToast } from '../../context/ToastContext';

const documentTypes = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
];

function UploadPicker({ id, title, label, accept, count, ready, disabled, onChange }) {
  return (
    <div className="rounded-lg border border-slate-200 p-4">
      <p className="text-sm font-medium text-cdrd-navy">{title}</p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <input id={id} type="file" accept={accept} disabled={disabled}
          onChange={onChange} aria-describedby={`${id}-status`} className="peer sr-only" />
        <label htmlFor={id} className="cursor-pointer rounded-lg border px-3 py-2 text-sm font-semibold text-cdrd-navy peer-focus-visible:ring-2 peer-focus-visible:ring-cdrd-blue peer-disabled:cursor-not-allowed peer-disabled:opacity-50">
          {label}
        </label>
        <p id={`${id}-status`} className="text-sm text-cdrd-muted">
          {ready ? `${count} uploaded` : 'Checking saved files…'}
        </p>
      </div>
    </div>
  );
}

export default function DocumentUpload({ publicationId, saving, hasUnsavedChanges, onBusyChange }) {
  const toast = useToast();
  const navigate = useNavigate();
  const [files, setFiles] = useState([]);
  const [progress, setProgress] = useState(0);
  const [uploadingName, setUploadingName] = useState('');
  const [loadError, setLoadError] = useState('');
  const [loadingFiles, setLoadingFiles] = useState(true);
  const [retryLoad, setRetryLoad] = useState(0);
  const [action, setAction] = useState(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [videoTitle, setVideoTitle] = useState('');
  const busy = action !== null;

  const documentCount = files.filter(file => documentTypes.includes(file.mimeType)).length;
  const imageCount = files.filter(file => file.mimeType.startsWith('image/')).length;
  const hasDocument = documentCount > 0;

  useEffect(() => {
    let active = true;
    api.get(`/publications/${publicationId}/attachments`)
      .then(({ data }) => {
        if (active) {
          setFiles(previous => [
            ...data,
            ...previous.filter(file => !data.some(item => item.id === file.id))
          ]);
        }
      })
      .catch(err => {
        if (!active) return;
        const msg = err.response?.data?.message || 'Unable to load attachments. Check that the server is running.';
        setLoadError(msg);
        toast.error(msg);
      })
      .finally(() => { if (active) setLoadingFiles(false); });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publicationId, retryLoad]);

  async function submitPublication() {
    const ok = await toast.confirm('Submit this publication for assessment?', {
      confirmLabel: 'Submit'
    });
    if (!ok) return;

    setAction('submit');
    onBusyChange(true);

    try {
      await api.post(`/publications/${publicationId}/submit`);
      toast.success('Publication submitted successfully for review!');
      navigate('/my-publications', { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Submission failed');
    } finally {
      setAction(null);
      onBusyChange(false);
    }
  }

  async function deletePublication() {
    const ok = await toast.confirm(
      'Delete this draft? This will permanently remove the draft and any uploaded files. This cannot be undone.',
      { confirmLabel: 'Delete', danger: true }
    );
    if (!ok) return;

    setAction('delete');
    onBusyChange(true);

    try {
      await api.delete(`/publications/${publicationId}`);
      toast.success('Draft deleted.');
      navigate('/my-publications', { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to delete the draft.');
      setAction(null);
      onBusyChange(false);
    }
  }

  async function upload(e) {
    const file = e.target.files[0];
    if (!file) return;

    if (!/\.(pdf|doc|docx|jpe?g|png|webp)$/i.test(file.name) || file.size > 25 * 1024 * 1024) {
      toast.error('Select a PDF, DOC, DOCX, JPG, PNG, or WebP file up to 25 MB.');
      e.target.value = '';
      return;
    }

    const form = new FormData();
    form.append('file', file);

    setAction('upload');
    setUploadingName(file.name);
    onBusyChange(true);
    setProgress(0);

    try {
      const { data } = await api.post(
        `/publications/${publicationId}/attachments`,
        form,
        {
          onUploadProgress: event => {
            if (event.total) setProgress(Math.round(event.loaded * 100 / event.total));
          }
        }
      );
      setFiles(previous => [...previous, data]);
      toast.success(`Uploaded ${data.fileName || file.name}.`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed.');
    } finally {
      setAction(null);
      onBusyChange(false);
      e.target.value = '';
    }
  }

  async function addVideo(event) {
    event.preventDefault();
    if (busy || saving) return;
    setAction('video');
    onBusyChange(true);
    try {
      const { data } = await api.post(`/publications/${publicationId}/attachments/youtube`, {
        url: videoUrl,
        title: videoTitle
      });
      setFiles(previous => [...previous, data]);
      setVideoUrl('');
      setVideoTitle('');
      toast.success('YouTube link added.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to add the YouTube link.');
    } finally {
      setAction(null);
      onBusyChange(false);
    }
  }

  return (
    <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
      <h2 className="mb-4 text-lg font-bold text-cdrd-navy">Attachments</h2>

      <div className="grid gap-3 sm:grid-cols-2">
        <UploadPicker id="publication-document" title="Document (required)" label="Upload document"
          accept=".pdf,.doc,.docx" count={documentCount} ready={!loadingFiles && !loadError}
          disabled={busy || saving} onChange={upload} />
        <UploadPicker id="publication-image" title="Image (optional)" label="Upload image"
          accept=".jpg,.jpeg,.png,.webp" count={imageCount} ready={!loadingFiles && !loadError}
          disabled={busy || saving} onChange={upload} />
      </div>

      <form onSubmit={addVideo} className="mt-4">
        <fieldset disabled={busy || saving} className="flex flex-wrap items-end gap-3">
          <label className="grid min-w-0 flex-1 gap-2 text-sm font-medium">
            YouTube video URL (optional)
            <input type="url" required maxLength={2048} value={videoUrl}
              onChange={event => setVideoUrl(event.target.value)}
              placeholder="https://www.youtube.com/watch?v=…"
              className="rounded-lg border p-3" />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Video title (optional)
            <input value={videoTitle} maxLength={191}
              onChange={event => setVideoTitle(event.target.value)}
              className="rounded-lg border p-3" />
          </label>
          <button type="submit" className="rounded-lg border px-4 py-3 font-semibold text-cdrd-navy disabled:opacity-50">
            {action === 'video' ? 'Adding…' : 'Add YouTube link'}
          </button>
        </fieldset>
      </form>

      {action === 'upload' && (
        <p role="status" className="mt-2 break-words text-sm">
          Uploading {uploadingName}… {progress}%
        </p>
      )}
      {loadingFiles && <p role="status" className="mt-2 text-sm text-cdrd-muted">Loading attachments…</p>}
      {loadError && (
        <div className="mt-2">
          <button type="button" className="text-sm font-semibold text-cdrd-navy underline" onClick={() => {
            setLoadError('');
            setLoadingFiles(true);
            setRetryLoad(count => count + 1);
          }}>Try again</button>
        </div>
      )}

      {files.length > 0 && (
        <div className="mt-5">
          <h3 className="text-sm font-semibold text-cdrd-navy">Saved attachments</h3>
          <ul className="mt-2 space-y-2">
            {files.map(file => (
              <li key={file.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 p-3">
                <span className="min-w-0 break-all text-sm">{file.fileName}</span>
                <AttachmentActions file={file} />
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={submitPublication}
          disabled={busy || saving || loadingFiles || !!loadError || hasUnsavedChanges || !hasDocument}
          className="rounded-lg bg-cdrd-orange px-6 py-3 font-semibold text-white disabled:opacity-50"
        >
          {action === 'submit' ? 'Submitting...' : 'Submit for Review'}
        </button>

        <button
          type="button"
          onClick={deletePublication}
          disabled={busy || saving}
          className="text-sm font-semibold text-red-600 underline-offset-4 hover:underline disabled:opacity-50"
        >
          {action === 'delete' ? 'Deleting…' : 'Delete draft'}
        </button>
      </div>

      {!loadingFiles && !loadError && !hasDocument && (
        <p className="mt-2 text-sm">Upload a PDF or Word document before submitting for review.</p>
      )}
      {hasUnsavedChanges && (
        <p className="mt-2 text-sm">Save your changes and reopen the draft before submitting.</p>
      )}
    </section>
  );
}