import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../api/axios';

export default function CreateUser() {
  const navigate = useNavigate();
  const [options, setOptions] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    username: '',
    password: '',
    designationId: '',
    wingId: '',
    roleIds: []
  });

  useEffect(() => {
    let active = true;

    api.get('/admin/users/options')
      .then(({ data }) => {
        if (active) setOptions(data);
      })
      .catch(() => {
        if (active) setError('Unable to load form options. Return to the user list and try again.');
      });

    return () => { active = false; };
  }, []);

  function changeField(event) {
    const { name, value } = event.target;
    setForm(current => ({ ...current, [name]: value }));
  }

  function changeRole(roleId, checked) {
    setForm(current => ({
      ...current,
      roleIds: checked
        ? [...current.roleIds, roleId]
        : current.roleIds.filter(id => id !== roleId)
    }));
  }

  async function saveUser(event) {
    event.preventDefault();

    if (form.roleIds.length === 0) {
      setError('Select at least one role.');
      return;
    }

    setSaving(true);
    setError('');

    try {
      await api.post('/admin/users', {
        ...form,
        designationId: Number(form.designationId),
        wingId: form.wingId ? Number(form.wingId) : null
      });

      navigate('/admin', {
        replace: true,
        state: { message: 'User created. They must change their temporary password at first login.' }
      });
    } catch (err) {
      setError(
        err.response?.status === 409
          ? 'That username is already in use.'
          : 'Unable to create the account. Check the fields and try again.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Link to="/admin" className="font-semibold text-cdrd-orange">
        ← User Management
      </Link>

      <h1 className="my-6 text-3xl font-bold text-cdrd-navy">
        Create User
      </h1>

      {error && <p role="alert" className="mb-4 text-red-600">{error}</p>}
      {!options && !error && <p role="status">Loading form...</p>}

      {options && (
        <form onSubmit={saveUser} className="rounded-xl border bg-white p-6">
          <fieldset disabled={saving} className="space-y-5">
            <legend className="sr-only">New account details</legend>

            {[
              ['name', 'Full name', 'text', 2, 100],
              ['username', 'Username', 'text', 3, 50],
              ['password', 'Temporary password', 'password', 12, 72]
            ].map(([name, label, type, minLength, maxLength]) => (
              <div key={name}>
                <label htmlFor={name} className="block font-medium">
                  {label}
                </label>
                <input
                  id={name}
                  name={name}
                  type={type}
                  value={form[name]}
                  onChange={changeField}
                  required
                  minLength={minLength}
                  maxLength={maxLength}
                  autoComplete={name === 'password' ? 'new-password' : 'off'}
                  pattern={name === 'username' ? '[A-Za-z0-9._-]+' : undefined}
                  className="mt-2 w-full rounded-lg border p-3"
                />
              </div>
            ))}

            <p className="text-sm text-cdrd-muted">
              Usernames are saved in lowercase. Temporary passwords require at least
              12 characters and must be changed at first login.
            </p>

            {[
              ['designationId', 'Designation', options.designations],
              ['wingId', 'Wing', options.wings]
            ].map(([name, label, items]) => (
              <div key={name}>
                <label htmlFor={name} className="block font-medium">
                  {label}
                </label>
                <select
                  id={name}
                  name={name}
                  value={form[name]}
                  onChange={changeField}
                  required={name === 'designationId'}
                  className="mt-2 w-full rounded-lg border bg-white p-3"
                >
                  <option value="">
                    {name === 'wingId' ? 'Not assigned' : 'Select designation'}
                  </option>
                  {items.map(item => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
                </select>
              </div>
            ))}

            <fieldset className="space-y-2">
              <legend className="mb-2 font-medium">System roles</legend>
              <p className="text-sm text-cdrd-muted">
                Roles control access. Select Super Admin only for system administrators.
              </p>
              {options.roles.map(role => (
                <label key={role.id} className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={form.roleIds.includes(role.id)}
                    onChange={event => changeRole(role.id, event.target.checked)}
                  />
                  {role.name}
                </label>
              ))}
            </fieldset>

            <button
              type="submit"
              className="rounded-lg bg-cdrd-orange px-5 py-3 font-semibold text-white disabled:opacity-50"
            >
              {saving ? 'Creating...' : 'Create User'}
            </button>
          </fieldset>
        </form>
      )}
    </div>
  );
}