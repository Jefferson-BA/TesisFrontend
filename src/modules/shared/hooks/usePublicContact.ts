import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/axios';
import { z } from 'zod';
const schema = z.object({
  phone: z.string(),
  email: z.string(),
  address: z.string(),
});
export function usePublicContact() {
  return useQuery({
    queryKey: ['public-contact'],
    queryFn: async () =>
      schema.parse((await api.get<unknown>('/settings/public')).data),
    staleTime: 60_000,
  });
}
