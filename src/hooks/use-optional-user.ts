'use client';

import { useUser } from '@clerk/nextjs';

/**
 * Clerk's hooks throw when no <ClerkProvider> is mounted, which happens on a
 * fresh clone with no keys. This returns a signed-out shape in that case so
 * components can render instead of crashing.
 */
const AUTH_CONFIGURED = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

type OptionalUser = {
  user: { id: string; firstName: string | null; fullName: string | null } | null;
  isSignedIn: boolean;
  isLoaded: boolean;
};

export function useOptionalUser(): OptionalUser {
  // AUTH_CONFIGURED is fixed at build time, so hook order never changes.
  if (!AUTH_CONFIGURED) {
    return { user: null, isSignedIn: false, isLoaded: true };
  }
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { user, isSignedIn, isLoaded } = useUser();
  return {
    user: user ? { id: user.id, firstName: user.firstName, fullName: user.fullName } : null,
    isSignedIn: Boolean(isSignedIn),
    isLoaded,
  };
}
