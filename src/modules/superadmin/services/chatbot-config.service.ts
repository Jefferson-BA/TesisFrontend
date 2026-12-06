import { api } from '@/api/axios';
import { z } from 'zod';
import {
  chatbotConfigSchema,
  chatbotPatchSchema,
  type ChatbotPatch,
} from '../types/chatbot-config.types';
export const chatbotConfigService = {
  get: async (signal?: AbortSignal) =>
    chatbotConfigSchema.parse(
      (await api.get('/superadmin/config/chatbot', { signal })).data,
    ),
  update: async (input: ChatbotPatch) => {
    const payload = chatbotPatchSchema.parse(input);
    return z
      .object({ success: z.literal(true), config: chatbotConfigSchema })
      .parse((await api.patch('/superadmin/config/chatbot', payload)).data);
  },
};
