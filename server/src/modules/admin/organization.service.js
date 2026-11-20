import { prisma } from '../../config/database.js';

const models = {
  wings: 'wing',
  categories: 'category'
};

export async function getItems(kind) {
  return prisma[models[kind]].findMany({
    select: {
      id: true,
      name: true,
      isActive: true
    },
    orderBy: { name: 'asc' }
  });
}

// Deactivate old options to preserve references on existing records.
export async function saveItem(kind, id, data, adminId) {
  const model = models[kind];

  try {
    return await prisma.$transaction(async tx => {
      if (id) {
        const existing = await tx[model].findUnique({
          where: { id }
        });

        if (!existing) {
          throw Object.assign(
            new Error('Item not found'),
            { status: 404 }
          );
        }
      }

      const item = id
        ? await tx[model].update({
            where: { id },
            data,
            select: { id: true, name: true, isActive: true }
          })
        : await tx[model].create({
            data,
            select: { id: true, name: true, isActive: true }
          });

      await tx.auditEvent.create({
        data: {
          userId: adminId,
          action: id ? 'ORGANIZATION_ITEM_UPDATED' : 'ORGANIZATION_ITEM_CREATED',
          details: {
            kind,
            itemId: item.id,
            name: item.name,
            isActive: item.isActive
          }
        }
      });

      return item;
    });
  } catch (error) {
    if (error.code === 'P2002') {
      throw Object.assign(
        new Error('An item with that name already exists.'),
        { status: 409 }
      );
    }

    throw error;
  }
}