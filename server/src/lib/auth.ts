import { betterAuth } from 'better-auth';
import { APIError } from 'better-auth/api';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { sendPasswordResetEmail, sendWelcomeEmail } from '../emails/mailer.js';

const clientUrl = env.CLIENT_URL.replace(/\/$/, '');
const googleRedirectUri =
  env.GOOGLE_REDIRECT_URI.trim() || `${clientUrl}/api/auth/callback/google`;

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: 'postgresql',
  }),
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: env.TRUSTED_ORIGINS,
  onAPIError: {
    errorURL: `${clientUrl}/login`,
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    sendResetPassword: async ({ user, url }) => {
      await sendPasswordResetEmail({
        userId: user.id,
        name: user.name,
        email: user.email,
        resetUrl: url,
      });
    },
  },
  ...(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
    ? {
        socialProviders: {
          google: {
            clientId: env.GOOGLE_CLIENT_ID,
            clientSecret: env.GOOGLE_CLIENT_SECRET,
            redirectURI: googleRedirectUri,
            prompt: 'select_account',
          },
        },
      }
    : {}),
  account: {
    encryptOAuthTokens: true,
    accountLinking: {
      enabled: true,
      trustedProviders: ['google'],
      requireLocalEmailVerified: false,
      allowDifferentEmails: false,
      updateUserInfoOnLink: true,
    },
  },
  user: {
    additionalFields: {
      role: {
        type: 'string',
        required: false,
        defaultValue: 'USER',
        input: false,
      },
      isActive: {
        type: 'boolean',
        required: false,
        defaultValue: true,
        input: false,
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await prisma.profile.upsert({
            where: { userId: user.id },
            update: {},
            create: {
              userId: user.id,
            },
          });

          void sendWelcomeEmail({
            id: user.id,
            name: user.name,
            email: user.email,
          }).catch((err) => {
            console.error('Welcome email failed:', err);
          });
        },
      },
    },
    session: {
      create: {
        before: async (session) => {
          const dbUser = await prisma.user.findUnique({
            where: { id: session.userId },
            select: { isActive: true },
          });
          if (dbUser && dbUser.isActive === false) {
            throw new APIError('FORBIDDEN', {
              code: 'ACCOUNT_DEACTIVATED',
              message: 'Your account has been deactivated by an administrator',
            });
          }
        },
      },
    },
  },
});
