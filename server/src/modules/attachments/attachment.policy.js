import { canAssessPublication } from '../assessments/assessment.policy.js';

export const isSupportingAttachment = file => !file.isMainPaper;

// Audience restrictions narrow publication access; they never grant access to a publication.
export function canSeeAttachment(user, publication, file) {
  if (!isSupportingAttachment(file) || publication.ownerId === user.id) return true;
  if (publication.status === 'PENDING_REVIEW' && canAssessPublication(user, publication)) return true;
  const roles = new Set(user.roles?.map(({ role }) => role.name));
  if (roles.has('Super Admin') || user.permissions?.includes('admin:access')) return true;

  switch (file.visibility ?? 'ALL') {
    case 'ALL': return true;
    case 'HIDE_INTERNS': return !roles.has('Intern');
    case 'HIDE_INTERNS_AND_RO': return !roles.has('Intern') && !roles.has('Research Officer');
    case 'ADMIN_ONLY': return false;
    default: return false;
  }
}
