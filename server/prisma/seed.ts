import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { PrismaClient, Role } from '@prisma/client';
import { hashPassword } from 'better-auth/crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const prisma = new PrismaClient();

interface SeedAccountInput {
  name: string;
  email: string;
  password: string;
  role: Role;
  headline: string;
  skills: string[];
  preferredRoles: string[];
  preferredLocations: string[];
}

/** Upserts a Better Auth user, credential password account, and default profile. */
async function upsertSeedUser(input: SeedAccountInput) {
  const hashedPassword = await hashPassword(input.password);
  const existing = await prisma.user.findUnique({ where: { email: input.email } });

  if (existing) {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: existing.id },
        data: {
          name: input.name,
          role: input.role,
          isActive: true,
          emailVerified: true,
        },
      });

      const updatedAccount = await tx.account.updateMany({
        where: { userId: existing.id, providerId: 'credential' },
        data: { password: hashedPassword },
      });

      if (updatedAccount.count === 0) {
        await tx.account.create({
          data: {
            accountId: existing.id,
            providerId: 'credential',
            userId: existing.id,
            password: hashedPassword,
          },
        });
      }

      await tx.profile.upsert({
        where: { userId: existing.id },
        update: {},
        create: {
          userId: existing.id,
          headline: input.headline,
          skills: input.skills,
          preferredRoles: input.preferredRoles,
          preferredLocations: input.preferredLocations,
        },
      });
    });

    console.log(`Updated ${input.role} account: ${input.email}`);
    return;
  }

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: input.name,
        email: input.email,
        emailVerified: true,
        role: input.role,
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
        headline: input.headline,
        skills: input.skills,
        preferredRoles: input.preferredRoles,
        preferredLocations: input.preferredLocations,
      },
    });
  });

  console.log(`Created ${input.role} account: ${input.email}`);
}

async function main() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@careerpilot.local';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@1234';
  const userEmail = process.env.SEED_USER_EMAIL || 'demo@careerpilot.local';
  const userPassword = process.env.SEED_USER_PASSWORD || 'User@1234';

  await upsertSeedUser({
    name: 'Platform Admin',
    email: adminEmail,
    password: adminPassword,
    role: Role.ADMIN,
    headline: 'CareerPilot Platform Administrator',
    skills: ['Operations', 'Talent Platforms'],
    preferredRoles: [],
    preferredLocations: [],
  });

  await upsertSeedUser({
    name: 'Demo Job Seeker',
    email: userEmail,
    password: userPassword,
    role: Role.USER,
    headline: 'Full Stack Developer (React, Node.js, TypeScript)',
    skills: ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Prisma'],
    preferredRoles: ['Full Stack Developer', 'Frontend Developer', 'Backend Engineer'],
    preferredLocations: ['Remote', 'Bengaluru', 'Pune'],
  });
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
