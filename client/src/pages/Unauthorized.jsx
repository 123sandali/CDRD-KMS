import { Link } from 'react-router-dom';

export default function Unauthorized() {
  return (
    <main className="p-10 text-center">
      <h1 className="text-2xl font-bold text-cdrd-navy">
        Access Denied
      </h1>
      <p className="my-4">You don't have permission to access this page.</p>
      <Link to="/dashboard" className="text-cdrd-orange">
        Return to Dashboard
      </Link>
    </main>
  );
}