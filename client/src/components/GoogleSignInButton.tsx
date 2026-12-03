import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { authClient } from '@/lib/auth-client';

interface GoogleSignInButtonProps {
  errorPath: '/login' | '/register';
  disabled?: boolean;
  onError: (message: string) => void;
  onClearError?: () => void;
}

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  access_denied: 'Google sign-in was cancelled. You can try again or use your email.',
  state_mismatch: 'Your Google sign-in session expired or could not be verified. Please try again.',
  state_not_found: 'Your Google sign-in session expired. Please try again.',
  invalid_callback_request: 'Invalid Google sign-in callback. Please try again.',
  account_not_linked: 'An account with this email exists and could not be linked automatically.',
  unable_to_link_account: 'Unable to link your Google account. Please try again.',
  unable_to_create_user: 'Unable to create your account via Google. Please try again.',
  unable_to_get_user_info: 'Unable to retrieve your Google profile information. Please try again.',
  email_not_found: 'Google did not provide an email address for this account.',
  email_not_verified: 'Please verify your email address with Google before signing in.',
  ACCOUNT_DEACTIVATED: 'Your account has been deactivated by an administrator.',
  PROVIDER_NOT_FOUND:
    'Google Sign-In is not configured on the server yet. Please set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.',
};

/** Maps OAuth callback query error codes into clear user-facing messages. */
export function getOAuthErrorMessage(
  errorCode: string | null,
  errorDescription?: string | null
): string | null {
  if (!errorCode) return null;
  if (OAUTH_ERROR_MESSAGES[errorCode]) {
    return OAUTH_ERROR_MESSAGES[errorCode];
  }
  const normalized = errorCode.toLowerCase();
  if (OAUTH_ERROR_MESSAGES[normalized]) {
    return OAUTH_ERROR_MESSAGES[normalized];
  }
  if (errorDescription?.trim()) {
    return errorDescription.trim();
  }
  return 'Google authentication failed. Please try again.';
}

function GoogleLogo() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.13H1.03v3.14C3.05 21.18 7.21 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.03 14.02A7.18 7.18 0 0 1 4.65 12c0-.7.13-1.38.38-2.02V6.84H1.03A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.03 5.16l4-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.82 1.03 6.84l4 3.14c.98-2.94 3.73-5.23 6.97-5.23Z"
      />
    </svg>
  );
}

/** One-click Google OAuth button wired into Better Auth's social sign-in flow. */
export function GoogleSignInButton({
  errorPath,
  disabled = false,
  onError,
  onClearError,
}: GoogleSignInButtonProps) {
  const [isRedirecting, setIsRedirecting] = useState(false);

  async function handleGoogleSignIn() {
    onClearError?.();
    setIsRedirecting(true);

    try {
      const origin = window.location.origin;
      const { data, error } = await authClient.signIn.social({
        provider: 'google',
        callbackURL: `${origin}/dashboard`,
        errorCallbackURL: `${origin}${errorPath}`,
      });

      if (error) {
        const mapped =
          (error.code ? OAUTH_ERROR_MESSAGES[error.code] : undefined) ||
          error.message ||
          'Unable to start Google sign-in. Please try again.';
        onError(mapped);
        setIsRedirecting(false);
        return;
      }

      if (!data?.url) {
        onError('Unable to start Google sign-in. Please try again.');
        setIsRedirecting(false);
      }
    } catch {
      onError('Network error while connecting to Google sign-in. Please try again.');
      setIsRedirecting(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleGoogleSignIn}
      disabled={disabled || isRedirecting}
      className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-white/15 bg-white px-6 text-sm font-medium text-slate-900 shadow-sm transition-all duration-150 hover:bg-slate-100 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C63FF]/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0F1E] disabled:pointer-events-none disabled:opacity-50 cursor-pointer select-none"
    >
      {isRedirecting ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin text-slate-700" />
          <span>Redirecting to Google...</span>
        </>
      ) : (
        <>
          <GoogleLogo />
          <span>Continue with Google</span>
        </>
      )}
    </button>
  );
}
