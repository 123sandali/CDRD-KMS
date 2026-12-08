export const attachmentVisibilityOptions = [
  ['ALL', 'All users'],
  ['HIDE_INTERNS', 'Hide from interns'],
  ['HIDE_INTERNS_AND_RO', 'Hide from interns and research officers'],
  ['ADMIN_ONLY', 'Admins only']
];

export const isSupportingAttachment = file => !file.isMainPaper;

export const attachmentVisibilityLabel = value =>
  attachmentVisibilityOptions.find(([key]) => key === value)?.[1] || value;
