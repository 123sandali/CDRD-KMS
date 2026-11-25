import { prisma } from '../../config/database.js';

export async function getEvents({ action, userId, user, page, limit }) {
  const where = {
    ...(action && { action: { contains: action } }),
    ...(userId && { userId }),
    ...(user && { user: { is: { OR: [
      { name: { contains: user } }, { username: { contains: user } }
    ] } } })
  };

  const [events, total] = await prisma.$transaction([
    prisma.auditEvent.findMany({
      where,
      select: {
        id: true,
        action: true,
        details: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            name: true,
            username: true
          }
        }
      },
      orderBy: [
        { createdAt: 'desc' },
        { id: 'desc' }
      ],
      skip: (page - 1) * limit,
      take: limit
    }),

    prisma.auditEvent.count({ where })
  ]);

  // Resolve names for this page only, including older events that stored just IDs.
  const publicationIds = events.map(event => event.details?.publicationId).filter(Number.isInteger);
  const accountIds = events.flatMap(event => [
    event.details?.updatedUserId, event.details?.createdUserId
  ]).filter(Number.isInteger);
  const [publications, accounts] = await Promise.all([
    prisma.publication.findMany({ where: { id: { in: publicationIds } }, select: { id: true, title: true } }),
    prisma.user.findMany({ where: { id: { in: accountIds } }, select: { id: true, name: true, username: true } })
  ]);

  return {
    events: events.map(event => ({
      ...event,
      publication: publications.find(item => item.id === event.details?.publicationId) ?? null,
      account: accounts.find(item => item.id === (event.details?.updatedUserId ?? event.details?.createdUserId)) ?? null
    })),
    total,
    page,
    totalPages: Math.ceil(total / limit)
  };
}