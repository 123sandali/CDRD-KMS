import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/axios';
import { useToast } from '../../context/useToast';
import PublicationStatus from './PublicationStatus';

const decisionStatuses = {
  APPROVE: 'APPROVED',
  REQUEST_CHANGES: 'CHANGES_REQUESTED',
  REJECT: 'REJECTED'
};

function formatDate(value) {
  return new Date(value).toLocaleString('en-LK', { timeZone: 'Asia/Colombo' });
}

export default function SubmissionHistory() {
  const { id } = useParams();
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    Promise.all([
      api.get(`/publications/${id}/history`),
      api.get(`/publications/${id}/feedback`)
    ])
      .then(([history, feedback]) => {
        if (!active) return;
        setData({ id, history: history.data, publication: feedback.data });
        setError('');
      })
      .catch(() => {
        if (!active) return;
        const message = 'Unable to load submission history and feedback.';
        setError(message);
        showToast(message, 'error');
      });

    return () => { active = false; };
  }, [id, showToast]);

  const current = data?.id === id ? data : null;

  return (
    <div className="mx-auto max-w-4xl">
      <Link to="/my-publications" className="text-cdrd-orange">← My Publications</Link>

      <h1 className="my-6 text-3xl font-bold text-cdrd-navy">
        Submission History & Feedback
      </h1>

      {error && <p role="alert" className="text-red-600">{error}</p>}
      {!current && !error && <p role="status">Loading submission...</p>}

      {current && !error && (
        <div className="space-y-6">
          <section className="rounded-xl border bg-white p-6">
            <h2 className="text-xl font-bold text-cdrd-navy">
              {current.publication.title}
            </h2>

            <p className="mt-2 text-cdrd-muted">
              Current status: <PublicationStatus status={current.publication.status} isShown={current.publication.accessRule?.isShown} />
            </p>
            {current.publication.status === 'PUBLISHED' && current.publication.accessRule?.isShown === false && (
              <p className="mt-2 text-sm text-cdrd-muted">
                An administrator has temporarily hidden this publication from the Knowledge Library.
              </p>
            )}

            {current.publication.status === 'CHANGES_REQUESTED' && (
              <Link to={`/publications/${id}/edit`}
                className="mt-4 inline-block rounded-lg bg-cdrd-orange px-4 py-2 font-semibold text-white">
                Revise Publication
              </Link>
            )}
          </section>

          <section className="rounded-xl border bg-white p-6">
            <h2 className="text-lg font-bold text-cdrd-navy">Assessment Feedback</h2>

            {current.publication.assessments.length === 0 && (
              <p className="mt-4 text-cdrd-muted">No assessment decisions yet.</p>
            )}

            {current.publication.assessments.map(assessment => (
              <article key={assessment.id} className="border-b py-4 last:border-0">
                <h3 className="font-semibold text-cdrd-navy">
                  <PublicationStatus status={decisionStatuses[assessment.decision]} />
                </h3>
                <p className="mt-1 text-sm text-cdrd-muted">
                  {assessment.assessor.name}
                  {' · '}{formatDate(assessment.createdAt)}
                </p>
                <p className="mt-3 whitespace-pre-wrap">
                  {assessment.comment || 'No additional comments.'}
                </p>
              </article>
            ))}
          </section>

          <section className="rounded-xl border bg-white p-6">
            <h2 className="text-lg font-bold text-cdrd-navy">Status History</h2>

            {current.history.length === 0 && (
              <p className="mt-4 text-cdrd-muted">No status changes recorded.</p>
            )}

            {current.history.map(event => (
              <div key={event.id} className="border-b py-4 last:border-0">
                <p className="font-semibold text-cdrd-navy">
                  {event.fromStatus ? <PublicationStatus status={event.fromStatus} /> : 'New'}
                  {' → '}
                  <PublicationStatus status={event.toStatus} />
                </p>
                <p className="mt-1 text-sm text-cdrd-muted">{formatDate(event.createdAt)}</p>
              </div>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}
