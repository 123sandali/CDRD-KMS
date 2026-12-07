export const documentTypes = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
];

export const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];

// Safe fields for attachment lists. Disk keys stay on the server.
export const attachmentSelect = {
  id: true,
  fileName: true,
  title: true,
  isMainPaper: true,
  mimeType: true,
  size: true,
  youtubeVideoId: true,
  externalUrl: true,
  datasetPath: true
};
