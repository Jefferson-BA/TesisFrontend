import { z } from 'zod';
export const chatbotDraftSchema = z.object({
  enabled: z.boolean(),
  provider: z.enum(['openrouter', 'openai', 'gemini']),
  model: z
    .string()
    .trim()
    .max(200)
    .regex(/^[a-zA-Z0-9._:/@+-]*$/),
  includeCatalog: z.boolean(),
  maxTokens: z.number().int().min(64).max(4096),
});
export const chatbotConfigSchema = chatbotDraftSchema.extend({
  hasApiKey: z.boolean(),
  configured: z.boolean(),
  available: z.boolean(),
});
export const chatbotPatchSchema = chatbotDraftSchema
  .partial()
  .extend({
    superadminPassword: z.string().min(1).max(128),
    apiKey: z
      .string()
      .regex(/^[a-zA-Z0-9._-]{10,512}$/)
      .optional(),
    removeApiKey: z.boolean().optional(),
  })
  .strict()
  .refine((value) =>
    Object.keys(value).some((key) => key !== 'superadminPassword'),
  );
export type ChatbotConfig = z.infer<typeof chatbotConfigSchema>;
export type ChatbotDraft = z.infer<typeof chatbotDraftSchema>;
export type ChatbotPatch = z.infer<typeof chatbotPatchSchema>;

export function chatbotDraft(config: ChatbotConfig): ChatbotDraft {
  return chatbotDraftSchema.parse(config);
}
export function chatbotChanges(
  baseline: ChatbotConfig,
  input: ChatbotDraft,
  apiKey: string,
  removeApiKey: boolean,
): Omit<ChatbotPatch, 'superadminPassword'> {
  const checked = chatbotDraftSchema.safeParse(input);
  if (!checked.success)
    throw new Error(
      'Revisa el modelo y el límite de tokens (entero entre 64 y 4096).',
    );
  const draft = checked.data;
  const providerChanged = draft.provider !== baseline.provider;
  if (apiKey && !/^[a-zA-Z0-9._-]{10,512}$/.test(apiKey))
    throw new Error(
      'El token debe tener entre 10 y 512 caracteres, sin espacios ni máscaras.',
    );
  if (providerChanged && (!apiKey || !draft.model))
    throw new Error(
      'Al cambiar de proveedor debes introducir un token nuevo y su modelo conversacional.',
    );
  if (removeApiKey && apiKey)
    throw new Error(
      'No puedes eliminar y reemplazar el token en la misma operación.',
    );
  if (removeApiKey && draft.enabled)
    throw new Error('Desactiva el chatbot para eliminar el token.');
  if (
    draft.enabled &&
    (!draft.model ||
      (!apiKey && (!baseline.hasApiKey || providerChanged || removeApiKey)))
  )
    throw new Error('Para activar el chatbot necesitas un token y un modelo.');
  const changes: Omit<ChatbotPatch, 'superadminPassword'> = {};
  if (draft.enabled !== baseline.enabled) changes.enabled = draft.enabled;
  if (providerChanged) changes.provider = draft.provider;
  if (providerChanged || draft.model !== baseline.model)
    changes.model = draft.model;
  if (draft.includeCatalog !== baseline.includeCatalog)
    changes.includeCatalog = draft.includeCatalog;
  if (draft.maxTokens !== baseline.maxTokens)
    changes.maxTokens = draft.maxTokens;
  if (apiKey) changes.apiKey = apiKey;
  if (removeApiKey) {
    changes.removeApiKey = true;
    changes.enabled = false;
  }
  if (!Object.keys(changes).length)
    throw new Error('No hay cambios para guardar.');
  return changes;
}
export function isChatbotConfigKey(key: string): boolean {
  return /^(CHATBOT_|OPENROUTER_|GEMINI_|OPENAI_)/.test(key.toUpperCase());
}
