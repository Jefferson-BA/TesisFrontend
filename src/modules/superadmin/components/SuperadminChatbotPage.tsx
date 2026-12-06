import { QueryProvider } from '@/components/shared/QueryProvider';
import { ChatbotSettings } from './ChatbotSettings';

export function SuperadminChatbotPage() {
  return (
    <QueryProvider>
      <ChatbotSettings />
    </QueryProvider>
  );
}
