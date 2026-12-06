import { useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { chatbotError } from '@/lib/chatbot-errors';
import { useEffect, useRef, useState } from 'react';
import type { ChatMessage } from '../interfaces/chatbot.interface';
import { askChatbot, CHATBOT_STATUS_KEY } from '../services/chatbot.service';

export const useChatbot = () => {
  const client = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Cargar historial al inicio
  useEffect(() => {
    const savedMessages = sessionStorage.getItem('chatbot_history');
    if (savedMessages) {
      setMessages(JSON.parse(savedMessages));
    } else {
      setMessages([
        {
          role: 'ai',
          content:
            '¡Hola! Soy tu asistente virtual. ¿En qué te puedo ayudar hoy?',
        },
      ]);
    }
  }, []);

  // Guardar historial al actualizar mensajes y hacer scroll
  useEffect(() => {
    if (messages.length > 0) {
      sessionStorage.setItem('chatbot_history', JSON.stringify(messages));
    }
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isLoading || !inputValue.trim() || inputValue.length > 500) return;

    const userMsg = inputValue.trim();
    setMessages((prev) => [...prev, { role: 'user', content: userMsg }]);
    setInputValue('');
    setIsLoading(true);

    try {
      const reply = await askChatbot(userMsg);
      setMessages((prev) => [...prev, { role: 'ai', content: reply }]);
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 503)
        void client.invalidateQueries({ queryKey: CHATBOT_STATUS_KEY });
      setMessages((prev) => [
        ...prev,
        {
          role: 'ai',
          content: chatbotError(error, 'public'),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleChat = () => setIsOpen(!isOpen);

  return {
    isOpen,
    messages,
    inputValue,
    isLoading,
    messagesEndRef,
    setInputValue,
    handleSend,
    toggleChat,
  };
};
