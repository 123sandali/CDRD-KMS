import { useEffect, useState } from 'react';
import api from '../../api/axios';
import AdminNavigation from './AdminNavigation';
import { useToast } from '../../context/ToastContext';

const emptyForm = { name: '', isActive: true };

function OrganizationItems({ kind, label, onSavingChange }) {
  const { showToast, confirmAction } = useToast();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    api.get(`/admin/organization/${kind}`)
      .then(({ data }) => { if (active) setItems(data); })
      .catch(err => {
        if (!active) return;
        const message = err.response?.status === 403
          ? 'Super Admin access is required.'
          : 'Unable to load items. Please try again.';
        setLoadError(message);
        showToast(message, 'error');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [kind, retry, showToast]);

  function clearForm() {
    setEditingId(null);
    setForm(emptyForm);
    setSaveError('');
  }

  async function save(event) {
    event.preventDefault();
    const name = form.name.trim();
    if (name.length < 2) {
      const message = 'Enter a name with at least two characters.';
      setSaveError(message);
      showToast(message, 'error');
      return;
    }

    const previous = items.find(item => item.id === editingId);
    if (previous?.isActive && !form.isActive) {
      const ok = await confirmAction({
        message: `Deactivate "${previous.name}"? Existing publications will retain it.`,
        confirmLabel: 'Deactivate',
        danger: true
      });
      if (!ok) {
        showToast('Deactivation cancelled.', 'info');
        return;
      }
    }

    setSaving(true);
    onSavingChange(true);
    setSaveError('');
    try {
      const url = `/admin/organization/${kind}`;
      const payload = { name, isActive: form.isActive };
      const { data } = editingId
        ? await api.put(`${url}/${editingId}`, payload)
        : await api.post(url, payload);

      setItems(current => [...current.filter(item => item.id !== data.id), data]
        .sort((a, b) => a.name.localeCompare(b.name)));
      clearForm();
      showToast(`${label} saved successfully.`, 'success');
    } catch (err) {
      const message = err.response?.status === 409
        ? 'An item with that name already exists.'
        : err.response?.data?.message || 'Unable to save. Check the name and try again.';
      setSaveError(message);
      showToast(message, 'error');
    } finally {
      setSaving(false);
      onSavingChange(false);
    }
  }

  return (
    <div className="mt-6 grid items-start gap-6 lg:grid-cols-[320px_1fr]">
      <form onSubmit={save} className="cdrd-card">
        <fieldset disabled={saving || loading || !!loadError} className="space-y-4">
          <legend className="mb-4 text-lg font-bold text-cdrd-navy">{editingId ? 'Edit' : 'Add'} {label}</legend>
          <div>
            <label htmlFor="organization-name" className="block font-medium">Name</label>
            <input id="organization-name" value={form.name}
              onChange={event => setForm(current => ({ ...current, name: event.target.value }))}
              required minLength={2} maxLength={100} className="mt-2 cdrd-control" />
          </div>
          <label className="flex items-center gap-3">
            <input type="checkbox" checked={form.isActive}
              onChange={event => setForm(current => ({ ...current, isActive: event.target.checked }))} />
            Active
          </label>
          <p className="text-sm text-cdrd-secondary-text">Inactive items are unavailable for new selections. Existing publications keep their records.</p>
          {saveError && <p role="alert" className="text-red-600">{saveError}</p>}
          <div className="flex flex-wrap gap-3">
            <button type="submit" className="cdrd-button cdrd-button--accent">{saving ? 'Saving...' : 'Save'}</button>
            {editingId && <button type="button" onClick={clearForm} className="cdrd-button cdrd-button--secondary">Cancel</button>}
          </div>
        </fieldset>
      </form>

      <section aria-label={`${label} list`} aria-busy={loading} className="cdrd-card">
        {loading && <p role="status">Loading items...</p>}
        {!loading && loadError && (
          <div role="alert">
            <p className="text-red-600">{loadError}</p>
            <button onClick={() => { setLoading(true); setLoadError(''); setRetry(value => value + 1); }} className="mt-3 cdrd-button cdrd-button--secondary">Try Again</button>
          </div>
        )}
        {!loading && !loadError && (
          <>
            <p className="mb-4 text-sm text-cdrd-secondary-text">
              {items.length} items · {items.filter(item => item.isActive).length} active
            </p>
            {items.length === 0 && <p>No items yet. Add one using the form.</p>}
            {items.map(item => (
              <article key={item.id} className="flex items-center justify-between gap-4 border-b border-cdrd-line py-4 last:border-0">
                <div>
                  <h2 className="break-words font-semibold text-cdrd-navy">{item.name}</h2>
                  <span className={`cdrd-status mt-1 ${item.isActive ? 'cdrd-status--success' : 'cdrd-status--error'}`}>
                    {item.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <button disabled={saving} onClick={() => {
                  setEditingId(item.id);
                  setForm({ name: item.name, isActive: item.isActive });
                  setSaveError('');
                  document.getElementById('organization-name')?.focus();
                }} aria-label={`Edit ${item.name}`} className="font-semibold text-cdrd-orange disabled:opacity-40">Edit</button>
              </article>
            ))}
          </>
        )}
      </section>
    </div>
  );
}

export default function OrganizationManagement() {
  const [kind, setKind] = useState('wings');
  const [savingTab, setSavingTab] = useState(false);

  return (
    <div>
      <AdminNavigation />
      <h1 className="cdrd-page-title">Wings & Categories</h1>
      <p className="mt-2 text-cdrd-secondary-text">Maintain publication wings and research categories.</p>
      <nav aria-label="Organization lists" className="mt-6 flex gap-3">
        {['wings', 'categories'].map(value => (
          <button key={value} aria-pressed={kind === value}
            onClick={() => setKind(value)} disabled={savingTab}
            className={`rounded-lg border px-4 py-2 font-semibold ${kind === value ? 'bg-cdrd-navy text-white' : 'bg-white text-cdrd-navy'}`}>
            {value === 'wings' ? 'Wings' : 'Categories'}
          </button>
        ))}
      </nav>
      <OrganizationItems key={kind} kind={kind} label={kind === 'wings' ? 'Wing' : 'Category'} onSavingChange={setSavingTab} />
    </div>
  );
}