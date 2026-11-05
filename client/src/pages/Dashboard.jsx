import { useAuth } from '../context/useAuth.js';

export default function Dashboard() {
  const { user } = useAuth();

  return (
    <div>
      <h1 className="text-3xl font-bold text-cdrd-navy">
        Welcome, {user.name}
      </h1>

      <p className="mt-3 text-cdrd-muted">
        Explore approved research publications and manage your submissions.
      </p>

      <div className="mt-8 rounded-xl bg-cdrd-navy p-10 text-white">
        <h2 className="text-2xl font-semibold">
          Preserve Research. Share Knowledge.
        </h2>
        <p className="mt-3">
          A centralized platform for institutional knowledge sharing.
        </p>
      </div>
    </div>
  );
}
