import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const organizationId = '11111111-1111-4111-8111-111111111111';
const userId = '22222222-2222-4222-8222-222222222222';
const roleId = '33333333-3333-4333-8333-333333333333';

const permissions = [
  'customers.read',
  'customers.write',
  'visits.read',
  'visits.write',
  'tasks.read',
  'tasks.write',
  'users.read',
  'users.write',
  'settings.manage',
];

async function main(): Promise<void> {
  await prisma.organization.upsert({
    where: { id: organizationId },
    update: {},
    create: { id: organizationId, slug: 'demo', name: 'Demo Organization' },
  });

  await prisma.user.upsert({
    where: { id: userId },
    update: {},
    create: {
      id: userId,
      organizationId,
      email: 'demo@example.com',
      displayName: 'Demo User',
    },
  });

  await prisma.role.upsert({
    where: { id: roleId },
    update: {},
    create: {
      id: roleId,
      organizationId,
      name: 'Admin',
      description: 'Development administrator',
      createdBy: userId,
    },
  });

  for (const code of permissions) {
    const permission = await prisma.permission.upsert({
      where: { code },
      update: {},
      create: { code },
    });

    await prisma.rolePermission.upsert({
      where: {
        organizationId_roleId_permissionId: {
          organizationId,
          roleId,
          permissionId: permission.id,
        },
      },
      update: {},
      create: {
        organizationId,
        roleId,
        permissionId: permission.id,
        createdBy: userId,
      },
    });
  }

  await prisma.userRole.upsert({
    where: {
      organizationId_userId_roleId: { organizationId, userId, roleId },
    },
    update: {},
    create: { organizationId, userId, roleId, createdBy: userId },
  });
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error: unknown) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
