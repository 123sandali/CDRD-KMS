import { prisma } from '../../config/database.js';
import { getLibraryAccessWhere } from './publication.policy.js';
import { attachmentSelect, documentTypes } from '../attachments/attachment.types.js';
import { canSeeAttachment } from '../attachments/attachment.policy.js';
import { removeStoredFile } from '../attachments/storage.service.js';

const fail = (message, status = 400) => {
  const error = new Error(message);
  error.status = status;
  throw error;
};

export async function create(data, userId) {
  const { authors, ...publication } = data;

  return prisma.$transaction(async tx => {
    const draft = await tx.publication.create({
      data: {
        ...publication,
        ownerId: userId,
        authors: { create: authors.map(name => ({ name })) }
      },
      include: { authors: true }
    });
    await tx.auditEvent.create({
      data: { userId, action: 'PUBLICATION_CREATED', details: { publicationId: draft.id } }
    });
    return draft;
  });
}

export async function getById(id, user) {
  const publication = await prisma.publication.findFirst({
    where: { id, ownerId: user.id },
    include: {
      authors: true,
      wing: true,
      category: true,
      type: true
    }
  });

  if (!publication) fail('Publication not found', 404);

  return publication;
}

export async function update(id, data, userId) {
  const publication = await prisma.publication.findUnique({ where: { id } });

  if (!publication || publication.ownerId !== userId)
    fail('Publication not found', 404);

  if (!['DRAFT', 'CHANGES_REQUESTED'].includes(publication.status))
    fail('This publication cannot be edited', 403);

  const { authors, ...fields } = data;

  return prisma.$transaction(async tx => {
    // Lock the editable row before changing authors so submission cannot split the save.
    const updated = await tx.publication.updateMany({
      where: {
        id,
        ownerId: userId,
        status: { in: ['DRAFT', 'CHANGES_REQUESTED'] }
      },
      data: { ...fields, updatedAt: new Date() }
    });
    if (updated.count !== 1)
      fail('The publication changed and can no longer be edited.', 409);

    if (authors) {
      await tx.publicationAuthor.deleteMany({ where: { publicationId: id } });
      await tx.publicationAuthor.createMany({
        data: authors.map(name => ({ publicationId: id, name }))
      });
    }
    await tx.auditEvent.create({
      data: { userId, action: 'PUBLICATION_UPDATED', details: { publicationId: id } }
    });
    return tx.publication.findUnique({ where: { id }, include: { authors: true } });
  }).catch(error => {
    if (error.code === 'P2025') {
      fail('The publication changed and can no longer be edited.', 409);
    }
    throw error;
  });
}

export async function remove(id, userId) {
  const { storageKeys } = await prisma.$transaction(async tx => {
    // Serialize deletion with submission before checking status or removing attachments.
    const [locked] = await tx.$queryRaw`
      SELECT id FROM Publication
      WHERE id = ${id} AND ownerId = ${userId}
      FOR UPDATE
    `;
    if (!locked) fail('Publication not found', 404);

    const publication = await tx.publication.findFirst({
      where: { id, ownerId: userId },
      include: {
        attachments: { select: { storageKey: true } }
      }
    });

    if (!publication) fail('Publication not found', 404);

    if (publication.status !== 'DRAFT')
      fail('Only drafts can be deleted', 403);

    const keys = publication.attachments
      .map(a => a.storageKey)
      .filter(Boolean);

    await tx.attachment.deleteMany({ where: { publicationId: id } });
    await tx.statusEvent.deleteMany({ where: { publicationId: id } });
    await tx.assessment.deleteMany({ where: { publicationId: id } });
    await tx.accessRule.deleteMany({ where: { publicationId: id } });
    await tx.publicationAuthor.deleteMany({ where: { publicationId: id } });

    await tx.auditEvent.create({
      data: {
        userId,
        action: 'PUBLICATION_DELETED',
        details: { publicationId: id, title: publication.title }
      }
    });

    await tx.publication.delete({ where: { id } });

    return { storageKeys: keys };
  });

  await Promise.all(
    storageKeys.map(key =>
      removeStoredFile(key).catch(err => {
        if (err.code !== 'ENOENT') console.error('Failed to delete stored file', key, err);
      })
    )
  );

  return { deleted: true };
}

export async function getMyPublications(userId, { status, page, limit }) {
  const where = {
    ownerId: userId,
    ...(status && { status })
  };

  const skip = (page - 1) * limit;

  const [publications, total] = await prisma.$transaction([
    prisma.publication.findMany({
      where,
      include: {
        wing: { select: { name: true } },
        category: { select: { name: true } },
        type: { select: { name: true } },
        accessRule: { select: { isShown: true } }
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit
    }),
    prisma.publication.count({ where })
  ]);

  return {
    publications,
    total,
    page,
    totalPages: Math.ceil(total / limit)
  };
}
export async function getStatusCounts(userId) {
  const counts = await prisma.publication.groupBy({
    by: ['status'],
    where: { ownerId: userId },
    _count: { id: true }
  });

  return Object.fromEntries(
    counts.map(item => [item.status, item._count.id])
  );
}
// Move a draft or revision into review once it has a current document.
export async function submit(id, userId) {
  return prisma.$transaction(async tx => {
    // Use the same lock as uploads so replacing a paper cannot race submission.
    await tx.$queryRaw`SELECT id FROM Publication WHERE id = ${id} AND ownerId = ${userId} FOR UPDATE`;
    const publication = await tx.publication.findFirst({
      where: { id, ownerId: userId },
      include: { attachments: { where: { isSuperseded: false, isMainPaper: true, mimeType: { in: documentTypes } } } }
    });

    if (!publication) fail('Publication not found', 404);

    if (!['DRAFT', 'CHANGES_REQUESTED'].includes(publication.status))
      fail('Publication cannot be submitted in its current status', 403);

    // Supporting PDFs and Word documents do not replace the required main paper.
    if (publication.attachments.length !== 1)
      fail('Upload one main paper (PDF or Word) before submitting');

    // Only the first request can move this draft into review.
    const result = await tx.publication.updateMany({
    where: {
        id,
        ownerId: userId,
        status: { in: ['DRAFT', 'CHANGES_REQUESTED'] }
    },
    data: {
        status: 'PENDING_REVIEW',
        submittedAt: new Date()
    }
    });

    if (result.count !== 1)
      fail('Publication has already been submitted', 409);

    await tx.statusEvent.create({
      data: {
        publicationId: id,
        fromStatus: publication.status,
        toStatus: 'PENDING_REVIEW',
        changedById: userId
      }
    });

    await tx.auditEvent.create({
      data: {
        userId,
        action: 'PUBLICATION_SUBMITTED',
        details: { publicationId: id, previousStatus: publication.status }
      }
    });
    return tx.publication.findUnique({ where: { id } });
  });
}

// The author timeline shows status changes. Assessment comments come from getFeedback.
export async function getHistory(id, userId) {
  const publication = await prisma.publication.findFirst({
    where: { id, ownerId: userId }
  });

  if (!publication) fail('Publication not found', 404);

  return prisma.statusEvent.findMany({
    where: { publicationId: id },
    orderBy: { createdAt: 'desc' }
  });
}

export async function getFeedback(id, userId) {
  const publication = await prisma.publication.findFirst({
    where: {
      id,
      ownerId: userId
    },
    select: {
      id: true,
      title: true,
      status: true,
      accessRule: { select: { isShown: true } },
      assessments: {
        select: {
          id: true,
          decision: true,
          comment: true,
          createdAt: true,
          assessor: {
            select: {
              name: true
            }
          }
        },
        orderBy: [
          { createdAt: 'desc' },
          { id: 'desc' }
        ]
      }
    }
  });

  if (!publication) {
    fail('Publication not found', 404);
  }

  return publication;
}
export async function getApproved() {
  return prisma.publication.findMany({
    where: { status: 'APPROVED' },
    select: {
      id: true,
      title: true,
      year: true,
      owner: { select: { name: true } },
      wing: { select: { name: true } }
    },
    orderBy: [
      { updatedAt: 'asc' },
      { id: 'asc' }
    ],
    take: 50
  });
}

// Approval enters the release queue when manual release is required.
export async function publish(id, userId) {
  return prisma.$transaction(async tx => {
    const result = await tx.publication.updateMany({
      where: {
        id,
        status: 'APPROVED'
      },
      data: {
        status: 'PUBLISHED',
        publishedAt: new Date()
      }
    });

    if (result.count !== 1) {
      fail('Publication is unavailable or no longer awaiting release', 409);
    }

    await tx.statusEvent.create({
      data: {
        publicationId: id,
        fromStatus: 'APPROVED',
        toStatus: 'PUBLISHED',
        changedById: userId
      }
    });

    await tx.auditEvent.create({
      data: {
        userId,
        action: 'PUBLICATION_PUBLISHED',
        details: { publicationId: id }
      }
    });

    return { status: 'PUBLISHED' };
  });
}
export async function getLibrary({
  search,
  author,
  wingId,
  categoryId,
  typeId,
  year,
  page,
  limit
},user) {
  const where = {
  AND: [
    getLibraryAccessWhere(user),

    {
      ...(wingId && { wingId }),
      ...(categoryId && { categoryId }),
      ...(typeId && { typeId }),
      ...(year && { year }),

      ...(author && {
        authors: {
          some: { name: { contains: author } }
        }
      }),

      ...(search && {
        OR: [
          { title: { contains: search } },
          { abstract: { contains: search } }
        ]
      })
    }
  ]
};

  const [publications, total] = await prisma.$transaction([
    prisma.publication.findMany({
      where,
      select: {
        id: true,
        title: true,
        abstract: true,
        year: true,
        publishedAt: true,
        wing: { select: { name: true } },
        category: { select: { name: true } },
        type: { select: { name: true } },
        authors: {
          select: { name: true },
          orderBy: { id: 'asc' }
        }
      },
      orderBy: [
        { publishedAt: 'desc' },
        { id: 'desc' }
      ],
      skip: (page - 1) * limit,
      take: limit
    }),

    prisma.publication.count({ where })
  ]);

  return {
    publications,
    total,
    page,
    totalPages: Math.ceil(total / limit)
  };
}

// Use the library visibility filter for direct links as well as search results.
export async function getLibraryDetails(id, user) {
  const publication = await prisma.publication.findFirst({
    where: {
      AND: [
        { id },
        getLibraryAccessWhere(user)
      ]
    },
    select: {
      id: true,
      ownerId: true,
      status: true,
      title: true,
      abstract: true,
      year: true,
      publishedAt: true,
      wing: { select: { name: true } },
      category: { select: { name: true } },
      type: { select: { name: true } },
      authors: {
        select: { name: true },
        orderBy: { id: 'asc' }
      },
      accessRule: {
        select: { allowDownload: true }
      },
      attachments: {
        where: { isSuperseded: false },
        select: attachmentSelect,
        orderBy: { id: 'asc' }
      }
    }
  });

  if (!publication) {
    fail('Publication not found', 404);
  }

  const { accessRule, ownerId, status, ...details } = publication;

  return {
    ...details,
    attachments: details.attachments.filter(file => canSeeAttachment(user, { ownerId, status }, file)),
    canDownload:
      user.permissions.includes('publication:download') &&
      accessRule?.allowDownload !== false
  };
}
