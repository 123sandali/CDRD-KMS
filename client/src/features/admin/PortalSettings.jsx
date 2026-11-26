import { useEffect, useState } from 'react';
import api from '../../api/axios';
import AdminNavigation from './AdminNavigation';
import { useToast } from '../../context/ToastContext';

export default function PortalSettings() {
  const { showToast } = useToast();
  const [required, setRequired] = useState(null);
  const [saved, setSaved] = useState(null);
  const [saving, setSaving] = useState(false);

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
          showToast('Unable to load settings. Refresh the page to try again.', 'error');
        }
      });

    return () => controller.abort();
  }, [showToast]);

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/admin/settings', {
        requireReleaseAuthorization: required
      });
      setRequired(data.requireReleaseAuthorization);
      setSaved(data.requireReleaseAuthorization);
      showToast('Release setting saved.', 'success');
    } catch (err) {
      showToast(err.response?.data?.message || 'Unable to save the setting.', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <AdminNavigation />
      <h1 className="cdrd-page-title">Portal Settings</h1>

      <section className="mt-6 max-w-2xl cdrd-card">
        <h2 className="text-lg font-semibold text-cdrd-navy">Publication Release</h2>

        {required === null && <p role="status">Loading settings…</p>}

        {required !== null && (
          <form onSubmit={save} className="mt-4 space-y-4">
            <label className="flex items-center gap-3 font-medium">
              <input
                type="checkbox"
                checked={required}
                disabled={saving}
                onChange={event => setRequired(event.target.checked)}
              />
              Require a separate release after approval
            </label>

            <p className="text-sm text-cdrd-secondary-text">
              If turned off, future approvals publish immediately.
              Items already awaiting release stay in the release queue.
            </p>

            <button type="submit" disabled={saving || required === saved} className="cdrd-button">
              {saving ? 'Saving…' : 'Save settings'}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}