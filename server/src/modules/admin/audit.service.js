import { prisma } from '../../config/database.js';
import { Prisma } from '@prisma/client';

// Match current titles and titles retained in deletion events without loading all IDs.
async function searchPublicationEvents({ publicationTitle, action, userId, user, page, limit }) {
  const from = Prisma.sql`
    FROM AuditEvent a
    LEFT JOIN Publication p ON p.id = CAST(JSON_UNQUOTE(JSON_EXTRACT(a.details, '$.publicationId')) AS UNSIGNED)
    LEFT JOIN User u ON u.id = a.userId
    WHERE (LOCATE(LOWER(${publicationTitle}), LOWER(p.title)) > 0
      OR LOCATE(LOWER(${publicationTitle}), LOWER(JSON_UNQUOTE(JSON_EXTRACT(a.details, '$.title')))) > 0)
    ${action ? Prisma.sql`AND LOCATE(${action}, a.action) > 0` : Prisma.empty}
    ${userId ? Prisma.sql`AND a.userId = ${userId}` : Prisma.empty}
    ${user ? Prisma.sql`AND (LOCATE(${user}, u.name) > 0 OR LOCATE(${user}, u.username) > 0)` : Prisma.empty}
  `;
  const [rows, counts] = await prisma.$transaction([
    prisma.$queryRaw(Prisma.sql`
      SELECT a.id, a.action, a.details, a.createdAt, u.id AS actorId, u.name AS actorName, u.username AS actorUsername
      ${from} ORDER BY a.createdAt DESC, a.id DESC LIMIT ${limit} OFFSET ${(page - 1) * limit}
    `),
    prisma.$queryRaw(Prisma.sql`SELECT COUNT(*) AS total ${from}`)
  ]);
  return [rows.map(({ actorId, actorName, actorUsername, ...event }) => ({
    ...event, user: actorId == null ? null : { id: actorId, name: actorName, username: actorUsername }
  })), Number(counts[0].total)];
}

export async function getEvents({ publicationTitle, action, userId, user, page, limit }) {
  const where = {
    ...(action && { action: { contains: action } }),
    ...(userId && { userId }),
    ...(user && { user: { is: { OR: [
      { name: { contains: user } }, { username: { contains: user } }
    ] } } })
  };

  const [events, total] = publicationTitle
    ? await searchPublicationEvents({ publicationTitle, action, userId, user, page, limit })
    : await prisma.$transaction([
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
