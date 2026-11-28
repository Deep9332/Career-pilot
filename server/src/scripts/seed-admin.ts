import { Role } from '@prisma/client';
import { hashPassword } from 'better-auth/crypto';
import { prisma } from '../config/prisma.js';

export async function ensureAdminAndCleanDemoUsers() {
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@gmail.com').toLowerCase().trim();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'admin1234';

  const hashedPassword = await hashPassword(adminPassword);

  // 1. Upsert admin@gmail.com
  const existingAdmin = await prisma.user.findUnique({
    where: { email: adminEmail },
  });

  if (existingAdmin) {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: existingAdmin.id },
        data: {
          name: 'Platform Admin',
          role: Role.ADMIN,
          isActive: true,
          emailVerified: true,
        },
      });

      const updatedAccount = await tx.account.updateMany({
        where: { userId: existingAdmin.id, providerId: 'credential' },
        data: { password: hashedPassword },
      });

      if (updatedAccount.count === 0) {
        await tx.account.create({
          data: {
            accountId: existingAdmin.id,
            providerId: 'credential',
            userId: existingAdmin.id,
            password: hashedPassword,
          },
        });
      }

      await tx.profile.upsert({
        where: { userId: existingAdmin.id },
        update: {},
        create: {
          userId: existingAdmin.id,
          headline: 'CareerPilot Platform Administrator',
          skills: ['Platform Admin', 'Talent Operations'],
        },
      });
    });

    console.log(`[Admin Seed] Updated admin credentials for ${adminEmail}`);
  } else {
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: 'Platform Admin',
          email: adminEmail,
          emailVerified: true,
          role: Role.ADMIN,
          isActive: true,
        },
      });

      await tx.account.create({
        data: {
          accountId: user.id,
          providerId: 'credential',
          userId: user.id,
          password: hashedPassword,
        },
      });

      await tx.profile.create({
        data: {
          userId: user.id,
          headline: 'CareerPilot Platform Administrator',
          skills: ['Platform Admin', 'Talent Operations'],
        },
      });
    });

    console.log(`[Admin Seed] Created new admin account: ${adminEmail}`);
  }

  // 2. Remove old demo accounts if they exist
  const oldEmails = ['admin@careerpilot.local', 'demo@careerpilot.local'];
  for (const oldEmail of oldEmails) {
    const oldUser = await prisma.user.findUnique({ where: { email: oldEmail } });
    if (oldUser) {
      await prisma.user.delete({ where: { id: oldUser.id } }).catch(() => {});
      console.log(`[Admin Seed] Cleaned up legacy demo account: ${oldEmail}`);
    }
  }
}
