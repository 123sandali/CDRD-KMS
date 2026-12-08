import { prisma } from '../../config/database.js';
import { attachmentSelect } from '../attachments/attachment.types.js';
import { readStoredFile } from '../attachments/storage.service.js';

const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };

// An empty search must not become a recent-publications list.
export async function suggest(search) {
  if (search.length < 2) return [];
  return prisma.publication.findMany({
    where: { title: { contains: search } },
    select: { id: true, title: true, year: true, wing: { select: { name: true } } },
    orderBy: [{ title: 'asc' }, { id: 'desc' }], take: 8
  });
}

export async function getPublication(id) {
  const publication = await prisma.publication.findUnique({
    where: { id },
    select: {
      id: true, title: true, year: true, status: true,
      wing: { select: { name: true } }, category: { select: { name: true } }, type: { select: { name: true } },
      authors: { select: { name: true }, orderBy: { id: 'asc' } },
      attachments: { where: { isMainPaper: false, isSuperseded: false }, select: attachmentSelect, orderBy: { id: 'asc' } }
    }
  });
  if (!publication) fail('Publication not found.', 404);
  return publication;
}

export async function saveVisibility(publicationId, items, adminId) {
  return prisma.$transaction(async tx => {
    // Coordinate with author edits, replacements and deletion through the publication lock.
    const [publication] = await tx.$queryRaw`SELECT id FROM Publication WHERE id = ${publicationId} FOR UPDATE`;
    if (!publication) fail('Publication not found.', 404);
    const files = await tx.attachment.findMany({ where: { publicationId, id: { in: items.map(item => item.id) }, isSuperseded: false } });
    if (files.length !== items.length || files.some(file => file.isMainPaper))
      fail('Choose only current supporting attachments from this publication.');
    for (const item of items) {
      const file = files.find(file => file.id === item.id);
      if (file.visibility !== item.expectedVisibility)
        fail('Visibility changed elsewhere. Reload the publication before saving.', 409);
      const updated = await tx.attachment.updateMany({
        where: { id: item.id, publicationId, visibility: item.expectedVisibility, isSuperseded: false, isMainPaper: false },
        data: { visibility: item.visibility }
      });
      if (updated.count !== 1) fail('The attachment changed. Reload the publication before saving.', 409);
      await tx.auditEvent.create({ data: { userId: adminId, action: 'ATTACHMENT_VISIBILITY_UPDATED',
        details: { publicationId, attachmentId: file.id, previousVisibility: file.visibility, visibility: item.visibility } } });
    }
    return tx.attachment.findMany({ where: { publicationId, isMainPaper: false, isSuperseded: false },
      select: attachmentSelect, orderBy: { id: 'asc' } });
  });
}

// The admin route is separately protected; regular reader access stays unchanged.
export async function getContent(publicationId, attachmentId) {
  const file = await prisma.attachment.findFirst({ where: { id: attachmentId, publicationId, isMainPaper: false, isSuperseded: false } });
  if (!file?.storageKey) fail('Attachment not found.', 404);
  try { return { file, content: await readStoredFile(file.storageKey) }; }
  catch (error) {
    if (error.code === 'ENOENT') fail('Attachment file not found.', 404);
    throw error;
  }
}
