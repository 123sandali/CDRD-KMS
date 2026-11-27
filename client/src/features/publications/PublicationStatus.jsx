const statuses = {
  DRAFT: ['Draft', ''],
  PENDING_REVIEW: ['Pending Review', 'cdrd-status--pending'],
  CHANGES_REQUESTED: ['Changes Requested', 'bg-violet-100 text-violet-900'],
  APPROVED: ['Approved', 'cdrd-status--success'],
  REJECTED: ['Rejected', 'cdrd-status--error'],
  PUBLISHED: ['Published', 'bg-teal-100 text-teal-900']
};

export default function PublicationStatus({ status, isShown = true, className = '' }) {
  // Hiding changes the current appearance, not the recorded publication workflow.
  const [label, color] = status === 'PUBLISHED' && isShown === false
    ? ['Temporarily hidden', 'bg-amber-100 text-amber-900']
    : statuses[status] || ['Unknown status', ''];
  return <span className={`cdrd-status ${color} ${className}`}>{label}</span>;
}
