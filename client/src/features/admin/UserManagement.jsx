import { useEffect, useRef, useState } from 'react';
import api from '../../api/axios';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/useAuth';
import AdminNavigation from './AdminNavigation';

export default function UserManagement() {
  const { user: currentUser } = useAuth();
  const [updatingId, setUpdatingId] = useState(null);
  const [statusError, setStatusError] = useState('');
  const location = useLocation();
  const [search, setSearch] = useState('');
  const [request, setRequest] = useState({ search: '', page: 1 });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [resetUser, setResetUser] = useState(null);
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resetMessage, setResetMessage] = useState('');
  const passwordInput = useRef(null);

  useEffect(() => {
    if (resetUser) {
      passwordInput.current?.focus({ preventScroll: true });
      passwordInput.current?.scrollIntoView({ block: 'center' });
    }
  }, [resetUser]);

  useEffect(() => {
    let active = true;
    api.get('/admin/users', {
      params: { page: request.page, limit: 20, ...(request.search && { search: request.search }) }
    })
      .then(({ data }) => { if (active) setResult(data); })
      .catch(err => {
        if (active) setError(err.response?.status === 403
          ? 'Super Admin access is required.' : 'Unable to load users. Please try again.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [request]);

  function load(nextRequest) {
    setLoading(true);
    setError('');
    setRequest(nextRequest);
  }
  async function changeStatus(user) {
    const isActive = !user.isActive;
    const action = isActive ? 'enable' : 'disable';

    if (!window.confirm(`Do you want to ${action} ${user.name}'s account?`)) {
      return;
    }

    setUpdatingId(user.id);
    setStatusError('');

    try {
      const { data } = await api.patch(`/admin/users/${user.id}/status`, {
        isActive
      });

      setResult(current => ({
        ...current,
        users: current.users.map(item =>
          item.id === data.id
            ? { ...item, isActive: data.isActive }
            : item
        )
      }));
    } catch (err) {
      setStatusError(
        err.response?.data?.message || 'Unable to update account status.'
      );
    } finally {
      setUpdatingId(null);
    }
  }
  async function resetUserPassword(event) {
    event.preventDefault();

    if (!window.confirm(`Reset the password for ${resetUser.name}?`)) {
      return;
    }

    setResetting(true);
    setResetError('');
    setResetMessage('');

    try {
      const { data } = await api.post(
        `/admin/users/${resetUser.id}/reset-password`,
        { password: temporaryPassword }
      );

      setResult(current => ({
        ...current,
        users: current.users.map(user =>
          user.id === resetUser.id
            ? { ...user, mustChangePassword: true }
            : user
        )
      }));

      setTemporaryPassword('');
      setResetUser(null);
      setResetMessage(data.message);
    } catch (err) {
      setResetError(
        err.response?.data?.message ||
        'Unable to reset the password. Check its length and try again.'
      );
    } finally {
      setResetting(false);
    }
  }

  return (
    <div>
      <AdminNavigation />
      <h1 className="cdrd-page-title">User Management</h1>
      <p className="mt-2 text-cdrd-secondary-text">View personnel accounts, roles, and account status.</p>
      <Link
          to="/admin/users/new"
          className="mt-4 cdrd-button cdrd-button--accent"
      >
          + Create User
      </Link>

      {location.state?.message && (
          <p role="status" className="mt-4 text-green-700">
            {location.state.message}
          </p>
      )}
      <form onSubmit={event => {
        event.preventDefault();
        load({ search: search.trim(), page: 1 });
      }} className="mt-6 flex flex-wrap items-end gap-3">
        <div className="flex-1">
          <label htmlFor="user-search" className="block text-sm font-medium">Name or username</label>
          <input  id="user-search" value={search} onChange={event => setSearch(event.target.value)}
            maxLength={100} className="mt-2 cdrd-control" />
        </div>
        <button type="submit" className="cdrd-button">Search</button>
      </form>
      {statusError && (
        <p role="alert" className="mt-4 text-red-600">
          {statusError}
        </p>
      )}
      {resetMessage && (
  <p role="status" className="mt-4 text-green-700">
    {resetMessage}
  </p>
)}

  {resetUser && (
      <form
        onSubmit={resetUserPassword}
        className="mt-6 cdrd-card"
      >
        <h2 className="font-bold text-cdrd-navy">
          Reset Password — {resetUser.name}
        </h2>

        <label htmlFor="temporary-password" className="mt-4 block font-medium">
          Temporary password
        </label>
        <input
          ref={passwordInput}
          id="temporary-password"
          type="password"
          value={temporaryPassword}
          onChange={event => setTemporaryPassword(event.target.value)}
          required
          minLength={12}
          maxLength={72}
          autoComplete="new-password"
          disabled={resetting}
          className="mt-2 cdrd-control"
        />

        <p className="mt-2 text-sm text-cdrd-secondary-text">
          Use at least 12 characters. The user must change this password at next login.
        </p>

        {resetError && (
          <p role="alert" className="mt-3 text-red-600">{resetError}</p>
        )}

        <div className="mt-4 flex gap-4">
          <button
            type="submit"
            disabled={resetting}
            className="cdrd-button cdrd-button--accent"
          >
            {resetting ? 'Resetting...' : 'Reset Password'}
          </button>

          <button
            type="button"
            disabled={resetting}
            onClick={() => {
              setResetUser(null);
              setTemporaryPassword('');
              setResetError('');
            }}
            className="cdrd-button cdrd-button--secondary"
          >
            Cancel
          </button>
        </div>
      </form>
    )}
      <section aria-label="User accounts" aria-busy={loading} className="mt-6 cdrd-card">
        {loading && <p role="status">Loading users...</p>}
        {!loading && error && <p role="alert" className="text-red-600">{error}</p>}
        {!loading && !error && result && <>
          <p role="status" className="mb-4 text-sm text-cdrd-secondary-text">{result.total} user{result.total === 1 ? '' : 's'} found</p>
          {result.users.length === 0 ? <p className="py-8 text-center text-cdrd-secondary-text">No users match your search.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Personnel accounts and assigned roles</caption>
                <thead className="bg-cdrd-selected text-cdrd-navy"><tr>
                  {['Name', 'Username', 'Designation', 'Wing', 'Roles', 'Status', 'Actions'].map(label =>
                    <th key={label} scope="col" className="p-3">{label}</th>)}
                </tr></thead>
                <tbody>{result.users.map(user => (
                  <tr key={user.id} className="border-b border-cdrd-line last:border-0">
                    <td className="p-3 font-semibold text-cdrd-navy">{user.name}</td>
                    <td className="p-3">{user.username}</td>
                    <td className="p-3">{user.designation.name}</td>
                    <td className="p-3">{user.wing?.name || 'Not assigned'}</td>
                    <td className="p-3">{user.roles.map(({ role }) => role.name).join(', ') || 'No roles'}</td>
                    <td className="p-3">
                      <span className={`cdrd-status ${user.isActive ? 'cdrd-status--success' : 'cdrd-status--error'}`}>
                        {user.isActive ? 'Active' : 'Disabled'}
                      </span>
                      {user.mustChangePassword && <p className="mt-1 text-xs text-cdrd-secondary-text">Password change required</p>}
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-4">
                        <Link
                          to={`/admin/users/${user.id}/edit`}
                          className="font-semibold text-cdrd-orange hover:underline"
                        >
                          Edit
                        </Link>

                        {user.id !== currentUser.id && (
                          <button
                            type="button"
                            onClick={() => changeStatus(user)}
                            disabled={updatingId !== null}
                            className="font-semibold text-cdrd-navy disabled:opacity-40"
                          >
                            {updatingId === user.id
                              ? 'Saving...'
                              : user.isActive ? 'Disable' : 'Enable'}
                          </button>
                        )}
                        {user.id !== currentUser.id && (
                          <button
                            type="button"
                            disabled={resetting}
                            onClick={() => {
                              setResetUser(user);
                              setTemporaryPassword('');
                              setResetError('');
                              setResetMessage('');
                            }}
                            className="font-semibold text-cdrd-navy disabled:opacity-40"
                          >
                            Reset Password
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              </table>
            </div>
          )}
          {result.totalPages > 1 && <nav aria-label="User list pages" className="mt-6 flex items-center justify-center gap-4">
            <button disabled={request.page === 1} onClick={() => load({ ...request, page: request.page - 1 })}
              className="cdrd-button cdrd-button--secondary">Previous</button>
            <span>Page {request.page} of {result.totalPages}</span>
            <button disabled={request.page >= result.totalPages} onClick={() => load({ ...request, page: request.page + 1 })}
              className="cdrd-button cdrd-button--secondary">Next</button>
          </nav>}
        </>}
      </section>
    </div>
  );
}
