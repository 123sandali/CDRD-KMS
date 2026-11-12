import { Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';

export default function Profile() {
  const { user } = useAuth();
  const fields = [
    ['Full name', user.name],
    ['Username', user.username],
    ['Designation', user.designation?.name],
    ['Wing', user.wing?.name],
    ['Roles', user.roles?.join(', ')]
  ];

  return (
    <div className="max-w-3xl">
      <h1 className="text-3xl font-bold text-cdrd-navy">Profile</h1>
      <section aria-labelledby="account-heading" className="mt-6 rounded-xl border bg-white p-6">
        <h2 id="account-heading" className="text-lg font-semibold text-cdrd-navy">Account details</h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          {fields.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-sm text-cdrd-muted">{label}</dt>
              <dd className="break-words font-medium text-cdrd-navy">{value || 'Not assigned'}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-5 text-sm text-cdrd-muted">Contact your administrator to update your account details.</p>
        <Link to="/change-password" className="mt-5 inline-block rounded-lg bg-cdrd-navy px-4 py-2 font-semibold text-white">
          Change password
        </Link>
      </section>
    </div>
  );
}
