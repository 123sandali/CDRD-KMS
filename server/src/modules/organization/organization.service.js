import { prisma } from '../../config/database.js';

export const getWings = () =>
  prisma.wing.findMany({
    where: { isActive: true },
    select: { id: true, name: true },
    orderBy: { name: 'asc' }
  });

export const getCategories = () =>
  prisma.category.findMany({
    where: { isActive: true },
    select: { id: true, name: true },
    orderBy: { name: 'asc' }
  });

export const getTypes = () =>
  prisma.publicationType.findMany({
    where: { isActive: true },
    select: { id: true, name: true },
    orderBy: { name: 'asc' }
  });