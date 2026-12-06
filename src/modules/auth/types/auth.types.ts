import { z } from 'zod';

export const roleSchema = z.enum(['user', 'admin', 'superadmin']);
export type AppRole = z.infer<typeof roleSchema>;
export const sessionUserSchema = z.object({
  id: z.union([z.number().int().positive(), z.string().min(1)]),
  email: z.string().email(),
  name: z.string().optional(),
  role: z
    .string()
    .transform((value) => value.toLowerCase())
    .pipe(roleSchema),
  // Missing fields from older responses are never interpreted as acceptance.
  acceptedTerms: z.boolean().optional(),
  acceptedPrivacy: z.boolean().optional(),
  termsAcceptedAt: z.iso.datetime({ offset: true }).nullable().optional(),
  privacyAcceptedAt: z.iso.datetime({ offset: true }).nullable().optional(),
  profileComplete: z.boolean().optional(),
  missingProfileFields: z
    .array(z.enum(['name', 'email', 'phone', 'address']))
    .optional(),
  phone: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
});
export type SessionUser = z.infer<typeof sessionUserSchema>;
export interface SessionResponse {
  user: SessionUser | null;
}

export function hasCompleteConsent(user: SessionUser): boolean {
  return user.acceptedTerms === true && user.acceptedPrivacy === true;
}
