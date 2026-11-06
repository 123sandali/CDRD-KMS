import { prisma } from '../../config/database.js';

const fail = (message, status = 400) => {
  const error = new Error(message);
  error.status = status;
  throw error;
};

export async function create(data, userId) {
  const { authors, ...publication } = data;

  return prisma.publication.create({
    data: {
      ...publication,
      ownerId: userId,
      authors: {
        create: authors.map(name => ({ name }))
      }
    },
    include: { authors: true }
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

  return prisma.publication.update({
    where: { id },
    data: {
      ...fields,
      ...(authors && {
        authors: {
          deleteMany: {},
          create: authors.map(name => ({ name }))
        }
      })
    },
    include: { authors: true }
  });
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
        type: { select: { name: true } }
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