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
      <h1 className="cdrd-page-title">Profile</h1>
      <section aria-labelledby="account-heading" className="mt-6 cdrd-card">
        <h2 id="account-heading" className="text-lg font-semibold text-cdrd-navy">Account details</h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          {fields.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-sm text-cdrd-secondary-text">{label}</dt>
              <dd className="break-words font-medium text-cdrd-navy">{value || 'Not assigned'}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-5 text-sm text-cdrd-secondary-text">Contact your administrator to update your account details.</p>
        <Link to="/change-password" className="mt-5 cdrd-button">
          Change password
        </Link>
      </section>
    </div>
  );
}
