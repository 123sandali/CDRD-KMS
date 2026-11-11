export function getLibraryAccessWhere(user) {
  if (!user.permissions.includes('publication:read')) {
    return { id: -1 };
  }

  const visibilityRules = [
    { accessRule: { is: null } },
    { accessRule: { is: { visibility: 'ALL_STAFF' } } }
  ];

  if (user.wingId != null) {
    visibilityRules.push({
      wingId: user.wingId,
      accessRule: {
        is: { visibility: 'WING_ONLY' }
      }
    });
  }

  return {
    status: 'PUBLISHED',
    OR: visibilityRules
  };
}

export function canReadPublished(user, publication) {
  if (
    publication.status !== 'PUBLISHED' ||
    !user.permissions.includes('publication:read')
  ) {
    return false;
  }

  const visibility =
    publication.accessRule?.visibility ?? 'ALL_STAFF';

  if (visibility === 'ALL_STAFF') return true;

  return visibility === 'WING_ONLY' &&
    user.wingId != null &&
    user.wingId === publication.wingId;
}

export function canDownloadPublished(user, publication) {
  return canReadPublished(user, publication) &&
    user.permissions.includes('publication:download') &&
    publication.accessRule?.allowDownload !== false;
}