// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/api/axios';
import ChatbotWidget from '@/modules/user/chatbot/components/ChatbotWidget';
vi.mock('@/components/shared/QueryProvider', () => ({
  QueryProvider: ({ children }: { children: import('react').ReactNode }) =>
    children,
}));
let client: QueryClient;
beforeEach(() => {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  client.clear();
  vi.restoreAllMocks();
});
function view() {
  render(
    <QueryClientProvider client={client}>
      <ChatbotWidget />
    </QueryClientProvider>,
  );
}
describe('Public chatbot availability', () => {
  it('does not mount the conversation when disabled', async () => {
    const get = vi
      .spyOn(api, 'get')
      .mockResolvedValue({ data: { available: false } });
    view();
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(
        '/chatbot/status',
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      ),
    );
    expect(
      screen.queryByRole('button', { name: 'Abrir asistente' }),
    ).toBeNull();
    expect(sessionStorage.getItem('chatbot_history')).toBeNull();
  });
  it('hides the widget on a status error without retry loops', async () => {
    const get = vi.spyOn(api, 'get').mockRejectedValue(new Error('offline'));
    view();
    await waitFor(() =>
      expect(client.getQueryState(['chatbot-status'])?.status).toBe('error'),
    );
    expect(get).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByRole('button', { name: 'Abrir asistente' }),
    ).toBeNull();
  });
  it('retains the ask contract when available', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: { available: true } });
    const post = vi
      .spyOn(api, 'post')
      .mockResolvedValue({ data: { reply: 'Respuesta del asistente' } });
    view();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Abrir asistente' }),
    );
    const input = screen.getByPlaceholderText(/Escribe/);
    fireEvent.change(input, { target: { value: 'Consulta del visitante' } });
    fireEvent.submit(input.closest('form')!);
    expect(await screen.findByText('Respuesta del asistente')).toBeTruthy();
    expect(post).toHaveBeenCalledWith('/chatbot/ask', {
      message: 'Consulta del visitante',
    });
  });
  it('refreshes status and hides a chat that was disabled after opening', async () => {
    vi.spyOn(api, 'get')
      .mockResolvedValueOnce({ data: { available: true } })
      .mockResolvedValue({ data: { available: false } });
    vi.spyOn(api, 'post').mockRejectedValue(
      Object.assign(new Error('unavailable'), {
        isAxiosError: true,
        response: { status: 503 },
      }),
    );
    view();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Abrir asistente' }),
    );
    const input = screen.getByPlaceholderText(/Escribe/);
    fireEvent.change(input, { target: { value: 'Consulta' } });
    fireEvent.submit(input.closest('form')!);
    await waitFor(() =>
      expect(client.getQueryData(['chatbot-status'])).toEqual({
        available: false,
      }),
    );
    expect(
      screen.queryByRole('button', { name: 'Abrir asistente' }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Cerrar asistente' }),
    ).toBeNull();
  });
  it('shows Retry-After guidance on a quota error and never automatically resends the message', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: { available: true } });
    const post = vi
      .spyOn(api, 'post')
      .mockRejectedValue(
        Object.assign(new Error('limited'), {
          isAxiosError: true,
          response: {
            status: 429,
            headers: { 'retry-after': '20' },
            data: { message: 'private-provider-error' },
          },
        }),
      );
    view();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Abrir asistente' }),
    );
    const input = screen.getByPlaceholderText(/Escribe/);
    fireEvent.change(input, { target: { value: 'Consulta' } });
    fireEvent.submit(input.closest('form')!);
    expect(
      await screen.findByText(
        'Demasiadas solicitudes. Espera 20 segundos antes de reintentar.',
      ),
    ).toBeTruthy();
    expect(post).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('private-provider-error')).toBeNull();
  });
});
