import { useEffect, useState } from 'react';
import api from '../../api/axios';
import AdminNavigation from './AdminNavigation';

export default function PortalSettings() {
  const [required, setRequired] = useState(null);
  const [saved, setSaved] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    api.get('/admin/settings', { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        setRequired(data.requireReleaseAuthorization);
        setSaved(data.requireReleaseAuthorization);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError('Unable to load settings. Refresh the page to try again.');
        }
      });

    return () => controller.abort();
  }, []);

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');

    try {
      const { data } = await api.put('/admin/settings', {
        requireReleaseAuthorization: required
      });

      setRequired(data.requireReleaseAuthorization);
      setSaved(data.requireReleaseAuthorization);
      setMessage('Release setting saved.');
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to save the setting.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <AdminNavigation />

      <h1 className="text-3xl font-bold text-cdrd-navy">Portal Settings</h1>

      <section className="mt-6 max-w-2xl rounded-xl border bg-white p-6">
        <h2 className="text-lg font-semibold text-cdrd-navy">Publication Release</h2>

        {required === null && !error && <p role="status">Loading settings…</p>}

        {required !== null && (
          <form onSubmit={save} className="mt-4 space-y-4">
            <label className="flex items-center gap-3 font-medium">
              <input
                type="checkbox"
                checked={required}
                disabled={saving}
                onChange={event => {
                  setRequired(event.target.checked);
                  setMessage('');
                  setError('');
                }}
              />
              Require a separate release after approval
            </label>

            <p className="text-sm text-cdrd-muted">
              If turned off, future approvals publish immediately.
              Items already awaiting release stay in the release queue.
            </p>

            <button
              type="submit"
              disabled={saving || required === saved}
              className="rounded-lg bg-cdrd-navy px-4 py-2 font-semibold text-white disabled:opacity-40"
            >
              {saving ? 'Saving…' : 'Save settings'}
            </button>
          </form>
        )}

        {message && <p role="status" className="mt-4 text-green-700">{message}</p>}
        {error && <p role="alert" className="mt-4 text-red-600">{error}</p>}
      </section>
    </div>
  );
}