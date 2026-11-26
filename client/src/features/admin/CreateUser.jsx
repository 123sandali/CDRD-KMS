import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { useToast } from '../../context/ToastContext';

export default function CreateUser() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [options, setOptions] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    username: '',
    password: '',
    designationId: '',
    wingId: ''
  });

  useEffect(() => {
    let active = true;

    api.get('/admin/users/options')
      .then(({ data }) => { if (active) setOptions(data); })
      .catch(() => {
        if (!active) return;
        const message = 'Unable to load form options. Return to the user list and try again.';
        setError(message);
        showToast(message, 'error');
      });

    return () => { active = false; };
  }, [showToast]);

  function changeField(event) {
    const { name, value } = event.target;
    setForm(current => ({ ...current, [name]: value }));
  }

  async function saveUser(event) {
    event.preventDefault();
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
      const message = err.response?.data?.message
        || 'Unable to create the account. Check the fields and try again.';
      setError(message);
      showToast(message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Link to="/admin" className="font-semibold text-cdrd-orange">← User Management</Link>

      <h1 className="my-6 cdrd-page-title">Create User</h1>

      {error && <p role="alert" className="mb-4 text-red-600">{error}</p>}
      {!options && !error && <p role="status">Loading form...</p>}

      {options && (
        <form onSubmit={saveUser} className="cdrd-card">
          <fieldset disabled={saving} className="space-y-5">
            <legend className="sr-only">New account details</legend>

            {[
              ['name', 'Full name', 'text', 2, 100],
              ['username', 'Username', 'text', 3, 50],
              ['password', 'Temporary password', 'password', 12, 72]
            ].map(([name, label, type, minLength, maxLength]) => (
              <div key={name}>
                <label htmlFor={name} className="block font-medium">{label}</label>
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
                  className="mt-2 cdrd-control"
                />
              </div>
            ))}

            <p className="text-sm text-cdrd-secondary-text">
              Usernames are saved in lowercase. Temporary passwords require at least
              12 characters and must be changed at first login.
            </p>

            {[
              ['designationId', 'Designation', options.designations],
              ['wingId', 'Wing', options.wings]
            ].map(([name, label, items]) => (
              <div key={name}>
                <label htmlFor={name} className="block font-medium">{label}</label>
                <select
                  id={name}
                  name={name}
                  value={form[name]}
                  onChange={changeField}
                  required={name === 'designationId'}
                  className="mt-2 cdrd-control"
                >
                  <option value="">{name === 'wingId' ? 'Not assigned' : 'Select designation'}</option>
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
              {saving ? 'Creating...' : 'Create User'}
            </button>
          </fieldset>
        </form>
      )}
    </div>
  );
}