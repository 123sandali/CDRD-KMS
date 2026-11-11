import { useEffect, useState } from 'react';
import api from '../../api/axios';
import AdminNavigation from './AdminNavigation';

const labels = {
  'publication:read': 'Read published work',
  'publication:download': 'Download attachments',
  'publication:create': 'Create drafts',
  'publication:update': 'Edit drafts',
  'publication:submit': 'Submit for assessment',
  'publication:assess': 'Assess submissions',
  'publication:claim': 'Claim submissions'
};

function PermissionForm({ role, editablePermissions, onSaved }) {
  const [selected, setSelected] = useState(
    role.permissions.filter(key => editablePermissions.includes(key))
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const fixed = role.permissions.filter(key => !editablePermissions.includes(key));
  const changed = editablePermissions.some(
    key => selected.includes(key) !== role.permissions.includes(key)
  );

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      const { data } = await api.put(`/admin/role-permissions/${role.id}`, {
        permissions: selected
      });

      setSelected(data.permissions);
      onSaved(role.id, [...fixed, ...data.permissions]);
      setFeedback({ message: 'Permissions saved.' });
    } catch (error) {
      setFeedback({
        error: true,
        message: error.response?.data?.message || 'Unable to save permissions.'
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="mt-5 rounded-xl border bg-white p-6">
      <fieldset disabled={saving || role.locked} className="space-y-3">
        <legend className="mb-3 font-semibold text-cdrd-navy">
          Publication permissions
        </legend>

        {editablePermissions.map(key => (
          <label key={key} className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={selected.includes(key)}
              onChange={event => {
                const checked = event.target.checked;
                setSelected(current => checked
                  ? [...current, key]
                  : current.filter(permission => permission !== key));
                setFeedback(null);
              }}
            />
            {labels[key] || key}
          </label>
        ))}
      </fieldset>

      {fixed.length > 0 && (
        <p className="mt-4 text-sm text-cdrd-muted">
          Other grants · {fixed.join(', ')}
        </p>
      )}

      {role.locked ? (
        <p className="mt-4 text-sm text-cdrd-muted">
          Super Admin permissions are locked.
        </p>
      ) : (
        <button
          type="submit"
          disabled={saving || !changed}
          className="mt-5 rounded-lg bg-cdrd-navy px-4 py-2 font-semibold text-white disabled:opacity-40"
        >
          {saving ? 'Saving…' : 'Save permissions'}
        </button>
      )}

      {feedback && (
        <p
          role={feedback.error ? 'alert' : 'status'}
          className={feedback.error ? 'mt-3 text-red-600' : 'mt-3 text-green-700'}
        >
          {feedback.message}
        </p>
      )}
    </form>
  );
}

export default function RolePermissions() {
  const [data, setData] = useState(null);
  const [roleId, setRoleId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    api.get('/admin/role-permissions', { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setData(data);
      })
      .catch(err => {
        if (controller.signal.aborted) return;
        setError(err.response?.status === 403
          ? 'Super Admin access is required.'
          : 'Unable to load roles. Refresh the page to try again.');
      });

    return () => controller.abort();
  }, []);

  const role = data?.roles.find(item => String(item.id) === roleId);

  function updateRole(id, permissions) {
    setData(current => ({
      ...current,
      roles: current.roles.map(item =>
        item.id === id ? { ...item, permissions } : item
      )
    }));
  }

  return (
    <div>
      <AdminNavigation />
      <h1 className="text-3xl font-bold text-cdrd-navy">Roles &amp; Permissions</h1>
      <p className="mt-2 text-cdrd-muted">
        Changes apply to all accounts assigned to the selected role.
      </p>

      {error && <p role="alert" className="mt-4 text-red-600">{error}</p>}
      {!data && !error && <p role="status" className="mt-4">Loading roles…</p>}

      {data && (
        <div className="mt-6 max-w-2xl">
          <label className="grid gap-2 font-medium">
            Role
            <select
              value={roleId}
              onChange={event => setRoleId(event.target.value)}
              className="rounded-lg border bg-white p-3"
            >
              <option value="">Select a role</option>
              {data.roles.map(item => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
          </label>

          {role && (
            <PermissionForm
              key={role.id}
              role={role}
              editablePermissions={data.editablePermissions}
              onSaved={updateRole}
            />
          )}
        </div>
      )}
    </div>
  );
}