import { prisma } from '../../config/database.js';

// Admins can set access rules before release or update them afterward.
const manageableStatuses = ['APPROVED', 'PUBLISHED'];

export async function getPublications({ search, page, limit }) {
  const where = {
    status: { in: manageableStatuses },
    ...(search && { title: { contains: search } })
  };

  const [publications, total] = await prisma.$transaction([
    prisma.publication.findMany({
      where,
      select: {
        id: true,
        title: true,
        status: true,
        wing: { select: { name: true } },
        accessRule: {
          select: { visibility: true, allowDownload: true, isShown: true }
        }
      },
      orderBy: { id: 'desc' },
      skip: (page - 1) * limit,
      take: limit
    }),
    prisma.publication.count({ where })
  ]);

  return { publications, total, page, totalPages: Math.ceil(total / limit) };
}

// Keep one access rule per publication and record each change in the audit log.
export async function saveAccessRule(publicationId, data, adminId) {
  return prisma.$transaction(async tx => {
    const publication = await tx.publication.findFirst({
      where: {
        id: publicationId,
        status: { in: manageableStatuses }
      },
      select: { id: true }
    });

    if (!publication) {
      throw Object.assign(new Error('Publication is unavailable for access management.'), {
        status: 404
      });
    }

    const rule = await tx.accessRule.upsert({
      where: { publicationId },
      create: { publicationId, ...data },
      update: data,
      select: { publicationId: true, visibility: true, allowDownload: true, isShown: true }
    });

    await tx.auditEvent.create({
      data: {
        userId: adminId,
        action: 'PUBLICATION_ACCESS_UPDATED',
        details: rule
      }
    });

    return rule;
  });
}