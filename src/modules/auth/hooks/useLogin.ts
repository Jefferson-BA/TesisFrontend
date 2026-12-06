import { continueAfterLogin } from '../utils/continue-after-login';
import { hasCompleteConsent } from '../types/auth.types';
import { clearPrivateClientState } from '@/lib/client-state';
import { useMutation } from '@tanstack/react-query';
import type { LoginFormData } from '../schemas/auth.schema';
import { authService } from '../services/auth.service';
import { useAuthStore } from '../store/authStore';

export const useLogin = () =>
  useMutation({
    mutationFn: (data: LoginFormData) => authService.login(data),
    onSuccess: ({ user }) => {
      if (!user) return;
      clearPrivateClientState(true);
      useAuthStore.getState().setUser(user);
      if (hasCompleteConsent(user)) continueAfterLogin(user);
    },
  });
