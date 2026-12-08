import { useEffect, useState } from 'react';
import api from '../../api/axios';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../../context/useToast';
import AttachmentActions from './AttachmentActions';
import AttachmentInfo from './AttachmentInfo';
import { attachmentVisibilityOptions, isSupportingAttachment } from './attachmentVisibility';

const addTextStyle = 'justify-self-end whitespace-nowrap px-2 py-3 font-bold text-cdrd-navy underline-offset-4 hover:underline focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cdrd-blue disabled:cursor-not-allowed disabled:opacity-50';
const entryRowStyle = 'grid items-end gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto]';

function VisibilitySelect({ value, disabled, onChange, label = 'Supporting attachment visibility' }) {
  return (
    <label className="grid min-w-0 gap-2 text-sm font-medium sm:w-64">
      Visibility
      <select aria-label={label} value={value} disabled={disabled} onChange={onChange}
        className="min-w-0 rounded-lg border bg-white p-3 disabled:opacity-50">
        {attachmentVisibilityOptions.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
    </label>
  );
}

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

function ResourceLinkForm({ kind, disabled, adding, onAdd }) {
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const sourceCode = kind === 'GITHUB';
  const dataset = kind === 'DATASET';

  async function submit(event) {
    event.preventDefault();
    if (disabled) return;
    if (await onAdd({ kind, url, title })) {
      setUrl('');
      setTitle('');
    }
  }

  return (
    <form onSubmit={submit} className="mt-5 border-t border-slate-200 pt-4">
      <fieldset disabled={disabled} className={entryRowStyle}>
        <label className="grid min-w-0 flex-1 gap-2 text-sm font-medium">
          {dataset ? 'Dataset location (server / VM, optional)' : sourceCode ? 'Source code URL (GitHub, optional)' : 'Additional link URL (optional)'}
          <input type={dataset ? 'text' : 'url'} required maxLength={2048} value={url}
            onChange={event => setUrl(event.target.value)}
            placeholder={dataset ? 'research-vm:/srv/datasets/project' : sourceCode ? 'https://github.com/owner/project' : 'https://example.org/resource'}
            className="min-w-0 rounded-lg border p-3" />
        </label>
        <label className="grid min-w-0 gap-2 text-sm font-medium">
          {dataset ? 'Dataset title (optional)' : sourceCode ? 'Source code title (optional)' : 'Link title'}
          <input required={!sourceCode && !dataset} maxLength={191} value={title}
            onChange={event => setTitle(event.target.value)}
            placeholder={dataset ? 'e.g. Training dataset' : sourceCode ? 'Source code' : 'e.g. Project website'}
            className="min-w-0 rounded-lg border p-3" />
        </label>
        <button type="submit" aria-label={dataset ? 'Add dataset location' : sourceCode ? 'Add source code' : 'Add link'} className={addTextStyle}>
          {adding ? 'Adding…' : 'Add'}
        </button>
      </fieldset>
      {dataset && <p className="mt-2 text-sm text-cdrd-muted">Include the server or VM name and the dataset path. This saves a location reference, not the dataset itself.</p>}
    </form>
  );
}

export default function DocumentUpload({ publicationId, saving, hasUnsavedChanges, onBusyChange }) {
  const navigate = useNavigate();
  const { showToast, confirmAction } = useToast();
  const [files, setFiles] = useState([]);
  const [progress, setProgress] = useState(0);
  const [uploadingName, setUploadingName] = useState('');
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [loadingFiles, setLoadingFiles] = useState(true);
  const [retryLoad, setRetryLoad] = useState(0);
  const [action, setAction] = useState(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [videoTitle, setVideoTitle] = useState('');
  const [supportingFile, setSupportingFile] = useState(null);
  const [supportingTitle, setSupportingTitle] = useState('');
  const busy = action !== null;
  const mainPaper = files.find(file => file.isMainPaper);
  // Supporting files do not replace the main paper required for assessment.
  const hasDocument = !!mainPaper;

  useEffect(() => {
    let active = true;
    api.get(`/publications/${publicationId}/attachments`)
      .then(({ data }) => {
        if (active) setFiles(previous => [...data, ...previous.filter(file => !data.some(item => item.id === file.id))]);
      })
      .catch(err => {
        if (!active) return;
        const message = err.response?.data?.message
          || 'Unable to load attachments. Check that the server is running.';
        setLoadError(message);
        showToast(message, 'error');
      })
      .finally(() => {
        if (active) setLoadingFiles(false);
      });
    return () => { active = false; };
  }, [publicationId, retryLoad, showToast]);

  async function submitPublication() {
    const ok = await confirmAction({
      message: 'Submit this publication for assessment?',
      confirmLabel: 'Submit',
      danger: false
    });
    if (!ok) {
      showToast('Submission cancelled.', 'info');
      return;
    }

    setError('');
    setAction('submit');
    onBusyChange(true);

    try {
      await api.post(`/publications/${publicationId}/submit`);
      navigate('/my-publications', {
        replace: true,
        state: { message: 'Publication submitted successfully for review!' }
      });
    } catch (err) {
      const message = err.response?.data?.message || 'Submission failed';
      setError(message);
      showToast(message, 'error');
    } finally {
      setAction(null);
      onBusyChange(false);
    }
  }

  async function deletePublication() {
    const ok = await confirmAction({
      message: 'Delete this draft? This will permanently remove the draft and any uploaded files. This cannot be undone.',
      confirmLabel: 'Delete draft',
      danger: true
    });
    if (!ok) {
      showToast('Draft deletion cancelled.', 'info');
      return;
    }

    setError('');
    setAction('delete');
    onBusyChange(true);

    try {
      await api.delete(`/publications/${publicationId}`);
      navigate('/my-publications', {
        replace: true,
        state: { message: 'Draft deleted.' }
      });
    } catch (err) {
      const message = err.response?.data?.message || 'Unable to delete the draft.';
      setError(message);
      showToast(message, 'error');
      setAction(null);
      onBusyChange(false);
    }
  }

  async function uploadFile(file, kind, title) {
    if (!file || busy || saving) return false;
    setError('');

    if (!/\.(pdf|doc|docx|txt|odt|xlsx|csv|pptx|jpe?g|png|webp)$/i.test(file.name) || file.size > 25 * 1024 * 1024) {
      const message = 'Select a PDF, Word, TXT, ODT, XLSX, CSV, PPTX, JPG, PNG, or WebP file up to 25 MB.';
      setError(message);
      showToast(message, 'error');
      return false;
    }

    const form = new FormData();
    form.append('file', file);
    form.append('kind', kind);
    if (title) form.append('title', title);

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
            if (event.total)
              setProgress(Math.round(event.loaded * 100 / event.total));
          }
        }
      );

      setFiles(previous => [...previous.filter(item => !data.isMainPaper || !item.isMainPaper), data]);
      showToast(data.isMainPaper ? 'Main paper saved.' : `"${data.title || data.fileName}" uploaded.`, 'success');
      return true;
    } catch (err) {
      const message = err.response?.data?.message || 'Upload failed.';
      setError(message);
      showToast(message, 'error');
      return false;
    } finally {
      setAction(null);
      onBusyChange(false);
    }
  }

  async function upload(event, kind) {
    const input = event.target;
    const file = input.files[0];
    if (!file) return;
    if (kind === 'MAIN' && mainPaper) {
      const ok = await confirmAction({ message: 'Replace the current main paper? Supporting documents will stay unchanged.', confirmLabel: 'Replace', danger: false });
      if (!ok) { input.value = ''; return; }
    }
    await uploadFile(file, kind);
    input.value = '';
  }

  async function addSupportingDocument(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (await uploadFile(supportingFile, 'SUPPORTING', supportingTitle)) {
      setSupportingFile(null);
      setSupportingTitle('');
      form.reset();
    }
  }

  async function addVideo(event) {
    event.preventDefault();
    if (busy || saving) return;
    setError('');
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
      showToast('YouTube link added.', 'success');
    } catch (err) {
      const message = err.response?.data?.message || 'Unable to add the YouTube link.';
      setError(message);
      showToast(message, 'error');
    } finally {
      setAction(null);
      onBusyChange(false);
    }
  }

  async function changeVisibility(file, visibility) {
    if (busy || saving) return;
    setError('');
    setAction(`visibility:${file.id}`);
    onBusyChange(true);
    try {
      const { data } = await api.patch(`/publications/${publicationId}/attachments/${file.id}/visibility`, { visibility });
      setFiles(previous => previous.map(item => item.id === data.id ? data : item));
      showToast('Attachment visibility saved.', 'success');
    } catch (err) {
      const message = err.response?.data?.message || 'Unable to change visibility.';
      setError(message);
      showToast(message, 'error');
    } finally {
      setAction(null);
      onBusyChange(false);
    }
  }

  async function addResourceLink(input) {
    if (busy || saving) return false;
    setError('');
    setAction(input.kind);
    onBusyChange(true);
    try {
      const dataset = input.kind === 'DATASET';
      const { data } = await api.post(
        `/publications/${publicationId}/attachments/${dataset ? 'datasets' : 'links'}`,
        dataset ? { path: input.url, title: input.title } : input
      );
      setFiles(previous => [...previous, data]);
      showToast(dataset ? 'Dataset location added.' : input.kind === 'GITHUB' ? 'Source code link added.' : 'Additional link added.', 'success');
      return true;
    } catch (err) {
      const message = err.response?.data?.message || (input.kind === 'DATASET' ? 'Unable to add the dataset location.' : 'Unable to add the link.');
      setError(message);
      showToast(message, 'error');
      return false;
    } finally {
      setAction(null);
      onBusyChange(false);
    }
  }

  return (
    <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
      <h2 className="mb-4 text-lg font-bold text-cdrd-navy">Attachments</h2>

      <div>
        <UploadPicker id="publication-document" title="Main paper (one PDF or Word document)" label={mainPaper ? 'Replace main paper' : 'Upload main paper'}
          accept=".pdf,.doc,.docx" count={mainPaper ? 1 : 0} ready={!loadingFiles && !loadError}
          disabled={busy || saving || loadingFiles || !!loadError} onChange={event => upload(event, 'MAIN')} />
      </div>
      <p className="mt-2 text-sm text-cdrd-muted">One main paper is required. Uploading a replacement changes only the main paper.</p>

      <form onSubmit={addSupportingDocument} className="mt-5 border-t border-slate-200 pt-4">
        <h3 className="mb-3 text-sm font-semibold text-cdrd-navy">Supporting documents and images (optional)</h3>
        <fieldset disabled={busy || saving || loadingFiles || !!loadError} className={entryRowStyle}>
          <label className="grid min-w-0 flex-1 gap-2 text-sm font-medium">
            Document or image
            <input type="file" required accept=".pdf,.doc,.docx,.txt,.odt,.xlsx,.csv,.pptx,.jpg,.jpeg,.png,.webp"
              onChange={event => setSupportingFile(event.target.files[0] || null)}
              className="min-w-0 rounded-lg border p-2 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1 file:font-semibold file:text-cdrd-navy" />
          </label>
          <label className="grid min-w-0 flex-1 gap-2 text-sm font-medium">
            Title
            <input required maxLength={191} value={supportingTitle} onChange={event => setSupportingTitle(event.target.value)}
              placeholder="e.g. Experiment results" className="min-w-0 rounded-lg border p-3" />
          </label>
          <button type="submit" aria-label="Add supporting file" className={addTextStyle}>Add</button>
        </fieldset>
        <p className="mt-2 text-sm text-cdrd-muted">PDF, Word, TXT, ODT, XLSX, CSV, PPTX, JPG, PNG or WebP. Up to 25 MB each. TXT and CSV must use UTF-8. The title is shown alongside the original filename.</p>
      </form>

      <form onSubmit={addVideo} className="mt-4">
        <fieldset disabled={busy || saving} className={entryRowStyle}>
          <label className="grid min-w-0 flex-1 gap-2 text-sm font-medium">
            YouTube video URL (optional)
            <input type="url" required maxLength={2048} value={videoUrl}
              onChange={event => setVideoUrl(event.target.value)}
              placeholder="https://www.youtube.com/watch?v=…"
              className="rounded-lg border p-3" />
          </label>
          <label className="grid min-w-0 gap-2 text-sm font-medium">
            Video title (optional)
            <input value={videoTitle} maxLength={191}
              onChange={event => setVideoTitle(event.target.value)}
              className="min-w-0 rounded-lg border p-3" />
          </label>
          <button type="submit" aria-label="Add YouTube link" className={addTextStyle}>
            {action === 'video' ? 'Adding…' : 'Add'}
          </button>
        </fieldset>
      </form>

      <ResourceLinkForm kind="GITHUB" disabled={busy || saving} adding={action === 'GITHUB'} onAdd={addResourceLink} />
      <ResourceLinkForm kind="LINK" disabled={busy || saving} adding={action === 'LINK'} onAdd={addResourceLink} />
      <ResourceLinkForm kind="DATASET" disabled={busy || saving} adding={action === 'DATASET'} onAdd={addResourceLink} />

      {action === 'upload' && (
        <p role="status" className="mt-2 break-words text-sm">Uploading {uploadingName}… {progress}%</p>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
      {loadingFiles && <p role="status" className="mt-2 text-sm text-cdrd-muted">Loading attachments…</p>}
      {loadError && (
        <div className="mt-2">
          <p role="alert" className="text-sm text-red-600">Unable to load attachments. {loadError}</p>
          <button type="button" className="mt-1 text-sm font-semibold text-cdrd-navy underline" onClick={() => {
            setLoadError('');
            setLoadingFiles(true);
            setRetryLoad(count => count + 1);
          }}>Try again</button>
        </div>
      )}

      {files.length > 0 && (
        <div className="mt-5">
          <h3 className="text-sm font-semibold text-cdrd-navy">Saved attachments</h3>
          <p className="mt-1 text-sm text-cdrd-muted">Set visibility for each supporting item below. Changes save automatically.</p>
          <ul className="mt-2 space-y-2">
            {[...files].sort((a, b) => Number(b.isMainPaper) - Number(a.isMainPaper)).map(file => (
              <li key={file.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 p-3">
                <AttachmentInfo file={file} />
                <div className="flex flex-wrap items-end gap-4">
                  {isSupportingAttachment(file) && <VisibilitySelect value={file.visibility || 'ALL'}
                    label={`Visibility for ${file.title || file.fileName}`} disabled={busy || saving || loadingFiles || !!loadError}
                    onChange={event => changeVisibility(file, event.target.value)} />}
                  <AttachmentActions file={file} />
                </div>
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
      {hasUnsavedChanges && <p className="mt-2 text-sm">Save your changes and reopen the draft before submitting.</p>}
    </section>
  );
}
