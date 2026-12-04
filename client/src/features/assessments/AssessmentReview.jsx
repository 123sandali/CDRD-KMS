import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import PublicationStatus from '../publications/PublicationStatus';
import AttachmentActions from '../publications/AttachmentActions';
import { useAuth } from '../../context/useAuth';
import { useToast } from '../../context/useToast';

export default function AssessmentReview() {
  const { id } = useParams();
  // Reset the review when navigating to another submission.
  return <SubmissionReview key={id} id={id} />;
}

function SubmissionReview({ id }) {
    const { user } = useAuth();
    const { showToast, confirmAction } = useToast();
    const [claiming, setClaiming] = useState(false);
    const [claimError, setClaimError] = useState('');
    const [publication, setPublication] = useState(null);
    const [error, setError] = useState('');
    const navigate = useNavigate();
    const [decision, setDecision] = useState('APPROVE');
    const [comment, setComment] = useState('');
    const [savingDecision, setSavingDecision] = useState(false);
    const [decisionError, setDecisionError] = useState('');

  useEffect(() => {
    let active = true;

    api.get(`/assessments/${id}`)
      .then(({ data }) => {
        if (active) setPublication(data);
      })
      .catch(err => {
        if (!active) return;
        const message = err.response?.status === 404
          ? 'This submission is unavailable or outside your assessment scope.'
          : 'Unable to load the submission. Please return to the queue and try again.';
        setError(message);
        showToast(message, 'error');
      });

    return () => { active = false; };
  }, [id, showToast]);

  async function claimSubmission() {
    setClaiming(true);
    setClaimError('');

    try {
      const { data } = await api.post(`/assessments/${id}/claim`);
      setPublication(current => ({
        ...current,
        assignedAssessorId: data.assignedAssessorId
      }));
      showToast('Submission claimed. You can now record your decision.', 'success');
    } catch (err) {
      const message = err.response?.data?.message || 'Unable to claim this submission.';
      setClaimError(message);
      showToast(message, 'error');
    } finally {
      setClaiming(false);
    }
  }

  async function submitDecision(event) {
    event.preventDefault();

    const ok = await confirmAction({
      message: 'Save this assessment decision? This cannot be undone.',
      confirmLabel: 'Save decision',
      danger: decision !== 'APPROVE'
    });
    if (!ok) {
      showToast('Decision cancelled.', 'info');
      return;
    }

    setSavingDecision(true);
    setDecisionError('');

    try {
      await api.post(`/assessments/${id}/decision`, {
        decision,
        comment
      });

      navigate('/assessments', {
        replace: true,
        state: { message: 'Assessment decision saved.' }
      });
    } catch (err) {
      const message = err.response?.data?.message
        || 'Unable to save the decision. Check your comments and try again.';
      setDecisionError(message);
      showToast(message, 'error');
    } finally {
      setSavingDecision(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <Link to="/assessments" className="font-semibold text-cdrd-orange">
        ← Assessment Queue
      </Link>

      <h1 className="my-6 text-3xl font-bold text-cdrd-navy">
        Publication Assessment
      </h1>

      {error && <p role="alert" className="text-red-600">{error}</p>}

      {!publication && !error && <p role="status">Loading submission...</p>}

      {publication && !error && (
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <PublicationStatus status={publication.status} />

            <section className="mt-4 rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="font-bold text-cdrd-navy">Assessment Assignment</h2>

              {publication.assignedAssessorId === user.id ? (
                <p role="status" className="mt-3 text-green-700">
                  This submission is assigned to you.
                </p>
              ) : publication.assignedAssessorId ? (
                <p className="mt-3 text-cdrd-muted">
                  This submission is assigned to another assessor.
                </p>
              ) : (
                <div className="mt-3">
                  <p className="mb-4 text-cdrd-muted">
                    Claim this submission before recording your assessment.
                  </p>

                  {user.permissions.includes('publication:claim') && (
                    <button
                      onClick={claimSubmission}
                      disabled={claiming}
                      className="rounded-lg bg-cdrd-navy px-4 py-2 font-semibold text-white disabled:opacity-50"
                    >
                      {claiming ? 'Claiming...' : 'Claim Submission'}
                    </button>
                  )}
                </div>
              )}

              {claimError && <p role="alert" className="mt-3 text-red-600">{claimError}</p>}
            </section>

            <h2 className="mt-4 text-2xl font-bold text-cdrd-navy">
              {publication.title}
            </h2>

            <p className="mt-3 text-sm text-cdrd-muted">
              {publication.wing.name} · {publication.category.name}
              {' · '}{publication.type.name} · {publication.year}
            </p>

            <p className="mt-3 text-sm text-cdrd-muted">
              Submitted by {publication.owner.name}
            </p>

            <h3 className="mt-6 font-semibold text-cdrd-navy">Authors</h3>
            <p className="mt-2">
              {publication.authors.map(author => author.name).join(', ') || 'No authors listed'}
            </p>

            <h3 className="mt-6 font-semibold text-cdrd-navy">Abstract / Summary</h3>
            <p className="mt-2 whitespace-pre-wrap leading-relaxed">
              {publication.abstract}
            </p>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-bold text-cdrd-navy">Attachments</h2>

            {publication.attachments.length === 0 && (
              <p className="mt-4 text-cdrd-muted">No attachments available.</p>
            )}

            {publication.attachments.map(file => (
              <div
                key={file.id}
                className="flex flex-wrap items-center justify-between gap-3 border-b py-4 last:border-0"
              >
                <div>
                  <p className="font-medium text-cdrd-navy">{file.fileName}</p>
                  <p className="mt-1 text-sm text-cdrd-muted">
                    {file.externalUrl
                      ? (file.mimeType === 'application/vnd.cdrd.github' ? 'Source code (GitHub)' : 'External link')
                      : file.youtubeVideoId
                      ? 'YouTube video'
                      : ((file.size / 1024 / 1024).toFixed(2) + ' MB')}
                  </p>
                </div>

                <AttachmentActions
                  file={file}
                  canDownload={user.permissions.includes('publication:download')}
                  previewPath={`/assessments/${id}/preview/${file.id}`}
                />
              </div>
            ))}
          </section>

          {publication.assignedAssessorId === user.id && (
            <form
              onSubmit={submitDecision}
              className="rounded-xl border border-slate-200 bg-white p-6"
            >
              <h2 className="text-lg font-bold text-cdrd-navy">Assessment Decision</h2>

              <label htmlFor="decision" className="mt-4 block font-medium">
                Decision
              </label>
              <select
                id="decision"
                value={decision}
                onChange={event => setDecision(event.target.value)}
                disabled={savingDecision}
                className="mt-2 w-full rounded-lg border bg-white p-3"
              >
                <option value="APPROVE">Approve</option>
                <option value="REQUEST_CHANGES">Request Changes</option>
                <option value="REJECT">Reject</option>
              </select>

              <label htmlFor="comment" className="mt-4 block font-medium">
                Comments {decision === 'APPROVE' ? '(optional)' : '(required)'}
              </label>
              <textarea
                id="comment"
                value={comment}
                onChange={event => setComment(event.target.value)}
                required={decision !== 'APPROVE'}
                maxLength={5000}
                disabled={savingDecision}
                rows={5}
                className="mt-2 w-full rounded-lg border p-3"
              />

              {decisionError && (
                <p role="alert" className="mt-3 text-red-600">{decisionError}</p>
              )}

              <button
                type="submit"
                disabled={savingDecision || (decision !== 'APPROVE' && !comment.trim())}
                className="mt-4 rounded-lg bg-cdrd-orange px-5 py-3 font-semibold text-white disabled:opacity-50"
              >
                {savingDecision ? 'Saving...' : 'Save Decision'}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
