import { prisma } from '../../config/database.js';

export async function getEvents({ action, userId, page, limit }) {
  const where = {
    ...(action && { action: { contains: action } }),
    ...(userId && { userId })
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

  return {
    events,
    total,
    page,
    totalPages: Math.ceil(total / limit)
  };
}