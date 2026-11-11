import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../../api/axios';

export default function EditUser() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loaded, setLoaded] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([api.get(`/admin/users/${id}`), api.get('/admin/users/options')])
      .then(([{ data: user }, { data: options }]) => {
        if (!active) return;
        setForm({ name: user.name, designationId: String(user.designationId),
          wingId: user.wingId ? String(user.wingId) : '',
          roleIds: user.roles.map(item => item.roleId) });
        setLoaded({ id, username: user.username, options });
        setError('');
      })
      .catch(() => { if (active) setError('Unable to load this account. Return to User Management and try again.'); });
    return () => { active = false; };
  }, [id]);

  function changeField(event) {
    const { name, value } = event.target;
    setForm(current => ({ ...current, [name]: value }));
  }

  async function saveUser(event) {
    event.preventDefault();
    if (!form.roleIds.length) return setError('Select at least one role.');
    setSaving(true);
    setError('');
    try {
      await api.put(`/admin/users/${id}`, { ...form,
        designationId: Number(form.designationId), wingId: form.wingId ? Number(form.wingId) : null });
      navigate('/admin', { replace: true, state: { message: 'User updated successfully.' } });
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to update this account. Check the fields and try again.');
    } finally {
      setSaving(false);
    }
  }

  const ready = loaded?.id === id && form;
  return (
    <div className="mx-auto max-w-2xl">
      <Link to="/admin" className="font-semibold text-cdrd-orange">← User Management</Link>
      <h1 className="my-6 text-3xl font-bold text-cdrd-navy">Edit User</h1>
      {error && <p role="alert" className="mb-4 text-red-600">{error}</p>}
      {!ready && !error && <p role="status">Loading account...</p>}
      {ready && <form onSubmit={saveUser} className="rounded-xl border bg-white p-6">
        <fieldset disabled={saving} className="space-y-5">
          <legend className="sr-only">Edit account details</legend>
          <p className="text-sm text-cdrd-muted">Username: <strong>{loaded.username}</strong></p>
          <div>
            <label htmlFor="edit-name" className="block font-medium">Full name</label>
            <input id="edit-name" name="name" value={form.name} onChange={changeField}
              required minLength={2} maxLength={100} className="mt-2 w-full rounded-lg border p-3" />
          </div>
          {[
            ['designationId', 'Designation', loaded.options.designations],
            ['wingId', 'Wing', loaded.options.wings]
          ].map(([name, label, items]) => <div key={name}>
            <label htmlFor={`edit-${name}`} className="block font-medium">{label}</label>
            <select id={`edit-${name}`} name={name} value={form[name]} onChange={changeField}
              required={name === 'designationId'} className="mt-2 w-full rounded-lg border bg-white p-3">
              <option value="">{name === 'wingId' ? 'Not assigned' : 'Select designation'}</option>
              {name === 'wingId' && form.wingId && !items.some(item => String(item.id) === form.wingId) &&
                <option value={form.wingId} disabled>Current wing inactive — select an active wing</option>}
              {items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </div>)}
          <fieldset className="space-y-2">
            <legend className="mb-2 font-medium">System roles</legend>
            <p className="text-sm text-cdrd-muted">Roles control access independently of designation.</p>
            {loaded.options.roles.map(role => <label key={role.id} className="flex items-center gap-3">
              <input type="checkbox" checked={form.roleIds.includes(role.id)} onChange={event => {
                const checked = event.target.checked;
                setForm(current => ({ ...current, roleIds: checked
                  ? [...current.roleIds, role.id] : current.roleIds.filter(value => value !== role.id) }));
              }} />
              {role.name}
            </label>)}
          </fieldset>
          <button type="submit" className="rounded-lg bg-cdrd-orange px-5 py-3 font-semibold text-white disabled:opacity-50">
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </fieldset>
      </form>}
    </div>
  );
}
