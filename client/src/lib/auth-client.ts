import { createAuthClient } from 'better-auth/react';

const baseURL =
  typeof window !== 'undefined'
    ? window.location.origin
    : (import.meta.env.VITE_API_URL || 'http://localhost:5173');

export const authClient = createAuthClient({
  baseURL,
  basePath: '/api/auth',
});

