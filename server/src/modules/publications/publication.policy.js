// Keep the library query and canReadPublished in sync. File access uses the latter.
export function getLibraryAccessWhere(user) {
  if (!user.permissions.includes('publication:read')) {
    return { id: -1 };
  }

  // A publication without a custom rule is visible to staff with read access.
  const visibilityRules = [
    { accessRule: { is: null } },
    { accessRule: { is: { visibility: 'ALL_STAFF', isShown: true } } }
  ];

  if (user.wingId != null) {
    visibilityRules.push({
      wingId: user.wingId,
      accessRule: {
        is: { visibility: 'WING_ONLY', isShown: true }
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
    publication.accessRule?.isShown === false ||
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