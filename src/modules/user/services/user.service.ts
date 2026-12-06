import { getQueryClient } from '@/lib/query-client';
import { notificationKeys } from '@/modules/notifications/queries/notification-keys';
import { extractRole } from '@/lib/auth-utils';
import { sessionUserSchema } from '@/modules/auth/types/auth.types';
import type { SessionUser } from '@/modules/auth/types/auth.types';
import { api } from '@/api/axios';

export const getUsers = async () => {
  const res = await api.get('/users');
  return res.data;
};

export const updateUser = async (
  id: string | number,
  data: {
    name?: string;
    email?: string;
    phone?: string;
    address?: string;
    password?: string;
  },
) => {
  const res = await api.patch(`/users/${id}`, data);
  return res.data;
};

export const deleteUser = async (
  id: string | number,
  superadminPassword: string,
) => {
  const res = await api.delete(`/users/${id}`, {
    data: { superadminPassword },
  });
  return res.data;
};

export const updateOwnProfile = async (data: {
  name: string;
  email: string;
  phone?: string;
  address?: string;
}) => {
  const response = await api.patch<SessionUser>('/users/profile', data);
  const updated = sessionUserSchema.parse({
    ...response.data,
    role: extractRole(response.data),
  });
  await getQueryClient().invalidateQueries({ queryKey: notificationKeys.all });
  return updated;
};
