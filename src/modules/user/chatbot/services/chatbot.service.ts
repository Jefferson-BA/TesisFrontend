import { api } from '@/api/axios';
import { z } from 'zod';
export const CHATBOT_STATUS_KEY = ['chatbot-status'] as const;
export const getChatbotStatus = async (signal?: AbortSignal) =>
  z
    .object({ available: z.boolean() })
    .parse((await api.get('/chatbot/status', { signal })).data);
export const askChatbot = async (message: string): Promise<string> => {
  const response = await api.post('/chatbot/ask', { message });
  return z.object({ reply: z.string().min(1) }).parse(response.data).reply;
};
