// Assessors outside this list can review submissions from their own wing only.
const organizationWideRoles = new Set([
  'Super Admin',
  'Director General',
  'Deputy Director',
  'Chief Controller',
  'Staff Officer I (SO I)'
]);

export function canAssessAcrossWings(user) {
  return user.roles?.some(({ role }) =>
    organizationWideRoles.has(role.name)
  ) ?? false;
}

export function canAssessPublication(user, publication) {
  if (!user.permissions?.includes('publication:assess')) {
    return false;
  }

  if (publication.ownerId === user.id) {
    return false;
  }

  if (canAssessAcrossWings(user)) {
    return true;
  }

  return user.wingId != null &&
    user.wingId === publication.wingId;
}

// Apply the same scope as canAssessPublication before counting or paging results.
export function getAssessmentQueueWhere(user, wingId) {
  const where = {
    status: 'PENDING_REVIEW',
    ownerId: { not: user.id }
  };

  if (!user.permissions?.includes('publication:assess')) {
    return { ...where, id: -1 };
  }

  if (canAssessAcrossWings(user)) {
    return {
      ...where,
      ...(wingId != null && { wingId })
    };
  }

  const ownWingId = user.wingId;

  if (
    ownWingId == null ||
    (wingId != null && wingId !== ownWingId)
  ) {
    return { ...where, id: -1 };
  }

  return { ...where, wingId: ownWingId };
}