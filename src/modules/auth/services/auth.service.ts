import { api } from '@/api/axios';
import axios from 'axios';
import type { LoginFormData, RegisterFormData } from '../schemas/auth.schema';
import {
  sessionUserSchema,
  hasCompleteConsent,
  type SessionResponse,
} from '../types/auth.types';
import { z } from 'zod';

export type SignupPayload = Omit<RegisterFormData, 'confirmPassword'>;
export const authService = {
  login: async (data: LoginFormData): Promise<SessionResponse> => {
    const response = await axios.post<SessionResponse>('/api/session', data, {
      timeout: 35000,
    });
    if (!response.data.user)
      throw new Error('El servidor no devolvi? una sesión válida');
    return response.data;
  },
  acceptConsent: async () => {
    const response = await api.post('/auth/consent', {
      acceptedTerms: true,
      acceptedPrivacy: true,
    });
    const result = z.object({ user: sessionUserSchema }).parse(response.data);
    if (!hasCompleteConsent(result.user))
      throw new Error('El servidor no confirmó la aceptación');
    return result;
  },
  signup: async (data: SignupPayload) => {
    const response = await api.post<{ message: string }>('/auth/signup', data);
    return response.data;
  },
  getProfile: async (): Promise<SessionResponse> => {
    const { data } = await axios.get<SessionResponse>('/api/session', {
      timeout: 35000,
    });
    return data;
  },
};
