import { loginDestination } from '@/lib/redirects';
import type { SessionUser } from '../types/auth.types';

export function continueAfterLogin(user: SessionUser) {
  window.location.assign(
    loginDestination(
      new URLSearchParams(window.location.search).get('next'),
      user.role,
    ),
  );
}
