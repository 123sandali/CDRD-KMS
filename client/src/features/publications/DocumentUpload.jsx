import { useEffect, useState } from 'react';
import api from '../../api/axios';
import { useNavigate } from 'react-router-dom';

export default function DocumentUpload({ publicationId, saving, hasUnsavedChanges, onBusyChange }) {
  const [files, setFiles] = useState([]);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [action, setAction] = useState(null);
  const busy = action !== null;

  useEffect(() => {
    let active = true;
    api.get(`/publications/${publicationId}/attachments`)
      .then(({ data }) => {
        if (active) setFiles(previous => [...data, ...previous.filter(file => !data.some(item => item.id === file.id))]);
      })
      .catch(() => {
        if (active) setError('Unable to load attachments.');
      });
    return () => { active = false; };
  }, [publicationId]);

  const navigate = useNavigate();

  async function submitPublication() {
    if (!window.confirm('Submit this publication for assessment?')) return;

    setError('');
    setAction('submit');
    onBusyChange(true);

    try {
        await api.post(`/publications/${publicationId}/submit`);
        navigate('/my-publications', { replace: true },{
                state: { message: 'Publication submitted successfully for review!' }
        });
    } catch (err) {
        setError(err.response?.data?.message || 'Submission failed');
    } finally {
        setAction(null);
        onBusyChange(false);
    }
    }

  async function upload(e) {
    const file = e.target.files[0];
    if (!file) return;

    setError('');

    if (!/\.(pdf|doc|docx)$/i.test(file.name) || file.size > 25 * 1024 * 1024) {
      setError('Select a PDF, DOC or DOCX file under 25 MB.');
      e.target.value = '';
      return;
    }

    const form = new FormData();
    form.append('file', file);

    setAction('upload');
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

      setFiles(previous => [...previous, data]);
    } catch (err) {
      setError(err.response?.data?.message || 'Upload failed.');
    } finally {
      setAction(null);
      onBusyChange(false);
      e.target.value = '';
    }
  }

  return (
    <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
      <h2 className="mb-4 text-lg font-bold text-cdrd-navy">
        Document Attachments
      </h2>

      <input
        type="file"
        accept=".pdf,.doc,.docx"
        onChange={upload}
        disabled={busy || saving}
        className="w-full rounded-lg border p-3"
      />

      {action === 'upload' && <p className="mt-2 text-sm">Uploading: {progress}%</p>}
      {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}

      <div className="mt-4 space-y-2">
        {files.map(file => (
          <div key={file.id} className="flex items-center justify-between rounded-lg bg-slate-50 p-3">
            <span className="truncate text-sm">{file.fileName}</span>
            <a
              href={api.getUri({
                url: `/attachments/${file.id}/content`,
                params: file.mimeType === 'application/pdf' ? undefined : { download: true }
              })}
              target="_blank"
              rel="noopener"
              className="ml-3 text-sm font-semibold text-cdrd-orange"
            >
            {file.mimeType === 'application/pdf' ? 'Open PDF' : 'Download'}
            </a>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={submitPublication}
        disabled={busy || saving || hasUnsavedChanges || files.length === 0}
        className="mt-6 rounded-lg bg-cdrd-orange px-6 py-3 font-semibold text-white disabled:opacity-50"
        >
        {action === 'submit' ? 'Submitting...' : 'Submit for Review'}
      </button>
      {files.length === 0 && <p className="mt-2 text-sm">Upload a document before submitting for review.</p>}
      {hasUnsavedChanges && <p className="mt-2 text-sm">Save your changes and reopen the draft before submitting.</p>}
    </section>
  );
}
