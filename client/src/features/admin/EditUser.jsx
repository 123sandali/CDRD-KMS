import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../../api/axios';
import { useToast } from '../../context/ToastContext';

export default function EditUser() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [loaded, setLoaded] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([api.get(`/admin/users/${id}`), api.get('/admin/users/options')])
      .then(([{ data: user }, { data: options }]) => {
        if (!active) return;
        setForm({
          name: user.name,
          designationId: String(user.designationId),
          wingId: user.wingId ? String(user.wingId) : ''
        });
        setLoaded({ id, username: user.username, options });
        setError('');
      })
      .catch(() => {
        if (!active) return;
        const message = 'Unable to load this account. Return to User Management and try again.';
        setError(message);
        showToast(message, 'error');
      });
    return () => { active = false; };
  }, [id, showToast]);

  function changeField(event) {
    const { name, value } = event.target;
    setForm(current => ({ ...current, [name]: value }));
  }

  async function saveUser(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.put(`/admin/users/${id}`, {
        ...form,
        designationId: Number(form.designationId),
        wingId: form.wingId ? Number(form.wingId) : null
      });
      navigate('/admin', { replace: true, state: { message: 'User updated successfully.' } });
    } catch (err) {
      const message = err.response?.data?.message
        || 'Unable to update this account. Check the fields and try again.';
      setError(message);
      showToast(message, 'error');
    } finally {
      setSaving(false);
    }
  }

  const ready = loaded?.id === id && form;
  return (
    <div className="mx-auto max-w-2xl">
      <Link to="/admin" className="font-semibold text-cdrd-orange">← User Management</Link>
      <h1 className="my-6 cdrd-page-title">Edit User</h1>
      {error && <p role="alert" className="mb-4 text-red-600">{error}</p>}
      {!ready && !error && <p role="status">Loading account...</p>}
      {ready && (
        <form onSubmit={saveUser} className="cdrd-card">
          <fieldset disabled={saving} className="space-y-5">
            <legend className="sr-only">Edit account details</legend>
            <p className="text-sm text-cdrd-secondary-text">Username: <strong>{loaded.username}</strong></p>
            <div>
              <label htmlFor="edit-name" className="block font-medium">Full name</label>
              <input id="edit-name" name="name" value={form.name} onChange={changeField}
                required minLength={2} maxLength={100} className="mt-2 cdrd-control" />
            </div>
            {[
              ['designationId', 'Designation', loaded.options.designations],
              ['wingId', 'Wing', loaded.options.wings]
            ].map(([name, label, items]) => (
              <div key={name}>
                <label htmlFor={`edit-${name}`} className="block font-medium">{label}</label>
                <select id={`edit-${name}`} name={name} value={form[name]} onChange={changeField}
                  required={name === 'designationId'} className="mt-2 cdrd-control">
                  <option value="">{name === 'wingId' ? 'Not assigned' : 'Select designation'}</option>
                  {name === 'wingId' && form.wingId && !items.some(item => String(item.id) === form.wingId) &&
                    <option value={form.wingId} disabled>Current wing inactive — select an active wing</option>}
                  {name === 'designationId' && form.designationId && !items.some(item => String(item.id) === form.designationId) &&
                    <option value={form.designationId} disabled>Current designation has no matching role</option>}
                  {items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
                {name === 'designationId' && (
                  <p className="mt-2 text-sm text-cdrd-secondary-text">
                    Access is assigned automatically based on the designation.
                  </p>
                )}
              </div>
            ))}
            <button type="submit" className="cdrd-button cdrd-button--accent">
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </fieldset>
        </form>
      )}
    </div>
  );
}