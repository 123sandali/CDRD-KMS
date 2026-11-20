import { prisma } from '../../config/database.js';
import bcrypt from 'bcryptjs';

export async function getUsers({ search, page, limit }) {
  const where = search
    ? {
        OR: [
          { name: { contains: search } },
          { username: { contains: search } }
        ]
      }
    : {};

  const [users, total] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        username: true,
        isActive: true,
        mustChangePassword: true,
        designation: {
          select: { id: true, name: true }
        },
        wing: {
          select: { id: true, name: true }
        },
        roles: {
          select: {
            role: {
              select: { id: true, name: true }
            }
          }
        }
      },
      orderBy: { id: 'desc' },
      skip: (page - 1) * limit,
      take: limit
    }),

    prisma.user.count({ where })
  ]);

  return {
    users,
    total,
    page,
    totalPages: Math.ceil(total / limit)
  };
}
// Apply the designation role on save and preserve any existing Super Admin grant.
export async function updateUser(id, data, adminId) {
  try {
    return await prisma.$transaction(async tx => {
      const user = await tx.user.findUnique({
        where: { id },
        include: {
          roles: {
            include: { role: true }
          }
        }
      });

      if (!user) fail('User not found', 404);

      const roleId = await resolveDesignationRole(tx, data);
      // Super Admin is a separate privilege that this form cannot grant or remove.
      const roleIds = [roleId, ...user.roles
        .filter(({ role }) => role.name === 'Super Admin')
        .map(({ roleId }) => roleId)];

      await tx.user.update({
        where: { id },
        data: {
          name: data.name,
          designationId: data.designationId,
          wingId: data.wingId,
          roles: {
            deleteMany: {},
            create: roleIds.map(roleId => ({ roleId }))
          }
        }
      });

      await tx.auditEvent.create({
        data: {
          userId: adminId,
          action: 'USER_UPDATED',
          details: {
            updatedUserId: id,
            name: data.name,
            designationId: data.designationId,
            wingId: data.wingId,
            roleIds
          }
        }
      });

      return { message: 'User updated successfully.' };
    }, {
      isolationLevel: 'Serializable'
    });
  } catch (error) {
    if (error.code === 'P2034') {
      fail('Another update occurred. Reload the user and try again.', 409);
    }

    throw error;
  }
}
// Create the account with its designation role and require a password change at first login.
export async function createUser(data, adminId) {
  const { password, ...fields } = data;
  const passwordHash = await bcrypt.hash(password, 12);

  try {
    return await prisma.$transaction(async tx => {
      const roleId = await resolveDesignationRole(tx, fields);

      const user = await tx.user.create({
        data: {
          ...fields,
          passwordHash,
          mustChangePassword: true,
          roles: {
            create: { roleId }
          }
        },
        select: {
          id: true,
          name: true,
          username: true
        }
      });

      await tx.auditEvent.create({
        data: {
          userId: adminId,
          action: 'USER_CREATED',
          details: {
            createdUserId: user.id,
            designationId: fields.designationId,
            wingId: fields.wingId,
            roleIds: [roleId]
          }
        }
      });

      return user;
    });
  } catch (error) {
    if (error.code === 'P2002') {
      throw Object.assign(
        new Error('That username is already in use.'),
        { status: 409 }
      );
    }

    throw error;
  }
}
export async function getUserOptions() {
  const [designations, wings, roles] = await prisma.$transaction([
    prisma.designation.findMany({
      select: { id: true, name: true },
      orderBy: { name: 'asc' }
    }),
    prisma.wing.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
      orderBy: { name: 'asc' }
    }),
    prisma.role.findMany({ select: { name: true } })
  ]);

  const roleNames = new Set(roles.map(({ name }) => name));
  return {
    designations: designations.filter(({ name }) =>
      name !== 'Super Admin' && roleNames.has(name)
    ),
    wings
  };
}

const fail = (message, status = 400) => {
  throw Object.assign(new Error(message), { status });
};

// The seed gives each designation a role with the same name.
async function resolveDesignationRole(tx, { designationId, wingId }) {
  const designation = await tx.designation.findUnique({ where: { id: designationId } });
  if (!designation || designation.name === 'Super Admin') {
    fail('Select a valid designation.');
  }

  const role = await tx.role.findUnique({ where: { name: designation.name } });
  if (!role || role.name !== designation.name) {
    fail('This designation does not have a matching role.');
  }

  if (wingId && !await tx.wing.findFirst({ where: { id: wingId, isActive: true } })) {
    fail('Select an active wing.');
  }

  return role.id;
}

export async function getUser(id) {
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      username: true,
      designationId: true,
      wingId: true
    }
  });

  if (!user) fail('User not found', 404);

  return user;
}
// Protect the current account and keep at least one active Super Admin.
export async function setUserActive(id, isActive, adminId) {
  try {
    return await prisma.$transaction(async tx => {
      const user = await tx.user.findUnique({
        where: { id },
        include: {
          roles: {
            include: { role: true }
          }
        }
      });

      if (!user) fail('User not found', 404);

      if (!isActive && id === adminId) {
        fail('You cannot disable your own account.');
      }

      const isSuperAdmin = user.roles.some(
        ({ role }) => role.name === 'Super Admin'
      );

      if (!isActive && isSuperAdmin) {
        const otherAdmins = await tx.user.count({
          where: {
            id: { not: id },
            isActive: true,
            roles: {
              some: {
                role: { name: 'Super Admin' }
              }
            }
          }
        });

        if (otherAdmins === 0) {
          fail('At least one active Super Admin must remain.');
        }
      }

      if (user.isActive !== isActive) {
        await tx.user.update({
          where: { id },
          // Invalidate old sessions so re-enabling the account requires a fresh login.
          data: { isActive, sessionVersion: { increment: 1 } }
        });

        await tx.auditEvent.create({
          data: {
            userId: adminId,
            action: isActive ? 'USER_ENABLED' : 'USER_DISABLED',
            details: { updatedUserId: id }
          }
        });
      }

      return { id, isActive };
    }, {
      isolationLevel: 'Serializable'
    });
  } catch (error) {
    if (error.code === 'P2034') {
      fail('Another update occurred. Refresh the user list and try again.', 409);
    }

    throw error;
  }
}
// Set a temporary password for another user and require them to replace it at sign-in.
export async function resetPassword(id, password, adminId) {
  if (id === adminId) {
    fail('Use Change Password to change your own password.');
  }

  const passwordHash = await bcrypt.hash(password, 12);

  return prisma.$transaction(async tx => {
    const user = await tx.user.findUnique({
      where: { id },
      select: { id: true }
    });

    if (!user) fail('User not found', 404);

    await tx.user.update({
      where: { id },
      data: {
        passwordHash,
        mustChangePassword: true
      }
    });

    await tx.auditEvent.create({
      data: {
        userId: adminId,
        action: 'USER_PASSWORD_RESET',
        details: { updatedUserId: id }
      }
    });

    return { message: 'Password reset. The user must change it at next login.' };
  });
}
