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
import { useAuthStore } from '@/modules/auth/store/authStore';
import { CHATBOT_STATUS_KEY } from '@/modules/user/chatbot/services/chatbot.service';
import { ChatbotSettings } from '@/modules/superadmin/components/ChatbotSettings';
import {
  chatbotChanges,
  chatbotDraft,
  chatbotPatchSchema,
  isChatbotConfigKey,
  type ChatbotConfig,
} from '@/modules/superadmin/types/chatbot-config.types';
import { chatbotConfigService } from '@/modules/superadmin/services/chatbot-config.service';

const config: ChatbotConfig = {
  enabled: true,
  provider: 'openrouter',
  model: 'owner/model',
  includeCatalog: true,
  maxTokens: 500,
  hasApiKey: true,
  configured: true,
  available: true,
};
let client: QueryClient;
beforeEach(() => {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  useAuthStore.setState({
    user: { id: 1, email: 'owner@example.com', role: 'superadmin' },
    loading: false,
  });
  vi.spyOn(api, 'get').mockResolvedValue({ data: config });
});
afterEach(() => {
  cleanup();
  client.clear();
  useAuthStore.getState().clearSession();
  vi.restoreAllMocks();
});
async function view() {
  render(
    <QueryClientProvider client={client}>
      <ChatbotSettings />
    </QueryClientProvider>,
  );
  await screen.findByRole('form', { name: 'Configuración del chatbot' });
}
async function authorize() {
  fireEvent.click(
    screen.getByRole('button', { name: 'Guardar configuración del chatbot' }),
  );
  await screen.findByRole('dialog');
  fireEvent.change(
    screen.getByPlaceholderText('Ingresa tu contraseña para autorizar'),
    { target: { value: 'current-owner-password' } },
  );
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar y guardar' }));
}
describe('Chatbot settings', () => {
  it('loads the safe configuration and keeps the replacement token empty', async () => {
    await view();
    expect(screen.queryByLabelText('Instrucciones del asistente')).toBeNull();
    expect(screen.queryByRole('textbox', { name: /Instrucciones/ })).toBeNull();
    expect(
      (screen.getByLabelText('Token nuevo del proveedor') as HTMLInputElement)
        .value,
    ).toBe('');
    expect(
      screen.getByText(/Hay un token guardado para openrouter/),
    ).toBeTruthy();
    expect(
      (screen.getByLabelText('Modelo conversacional') as HTMLInputElement)
        .value,
    ).toBe(config.model);
  });
  it('sends only changes and the confirmation password while preserving the existing key', async () => {
    const patch = vi.spyOn(api, 'patch').mockResolvedValue({
      data: { success: true, config: { ...config, maxTokens: 750 } },
    });
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    await view();
    fireEvent.change(screen.getByLabelText('Límite de tokens'), {
      target: { value: '750' },
    });
    await authorize();
    await screen.findByText('Configuración del chatbot guardada.');
    expect(patch).toHaveBeenCalledWith('/superadmin/config/chatbot', {
      superadminPassword: 'current-owner-password',
      maxTokens: 750,
    });
    expect(client.getMutationCache().getAll()).toHaveLength(0);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: CHATBOT_STATUS_KEY });
    expect(
      screen.queryByPlaceholderText('Ingresa tu contraseña para autorizar'),
    ).toBeNull();
  });
  it('replaces and clears the entered token without caching either secret', async () => {
    const patch = vi
      .spyOn(api, 'patch')
      .mockResolvedValue({ data: { success: true, config } });
    const storage = vi.spyOn(Storage.prototype, 'setItem');
    await view();
    fireEvent.change(screen.getByLabelText('Token nuevo del proveedor'), {
      target: { value: 'new-provider-token-123' },
    });
    await authorize();
    await screen.findByText('Configuración del chatbot guardada.');
    expect(patch).toHaveBeenCalledWith('/superadmin/config/chatbot', {
      superadminPassword: 'current-owner-password',
      apiKey: 'new-provider-token-123',
    });
    expect(
      (screen.getByLabelText('Token nuevo del proveedor') as HTMLInputElement)
        .value,
    ).toBe('');
    expect(
      JSON.stringify(
        client
          .getQueryCache()
          .getAll()
          .map((q) => q.state.data),
      ),
    ).not.toContain('new-provider-token-123');
    expect(client.getMutationCache().getAll()).toHaveLength(0);
    expect(storage).not.toHaveBeenCalled();
  });
  it('deletes the token explicitly and disables the assistant', async () => {
    const patch = vi.spyOn(api, 'patch').mockResolvedValue({
      data: {
        success: true,
        config: {
          ...config,
          enabled: false,
          hasApiKey: false,
          configured: false,
          available: false,
        },
      },
    });
    await view();
    fireEvent.click(
      screen.getByLabelText('Eliminar token guardado y desactivar'),
    );
    expect(
      (screen.getByLabelText('Activar chatbot') as HTMLInputElement).checked,
    ).toBe(false);
    await authorize();
    await screen.findByText('Configuración del chatbot guardada.');
    expect(patch).toHaveBeenCalledWith('/superadmin/config/chatbot', {
      enabled: false,
      removeApiKey: true,
      superadminPassword: 'current-owner-password',
    });
  });
  it('clears the old model on a provider change and requires a new key and model', async () => {
    const patch = vi.spyOn(api, 'patch');
    await view();
    fireEvent.change(screen.getByLabelText('Proveedor'), {
      target: { value: 'gemini' },
    });
    expect(
      (screen.getByLabelText('Modelo conversacional') as HTMLInputElement)
        .value,
    ).toBe('');
    fireEvent.click(
      screen.getByRole('button', { name: 'Guardar configuración del chatbot' }),
    );
    expect(screen.getByRole('alert').textContent).toContain('token nuevo');
    expect(patch).not.toHaveBeenCalled();
    patch.mockResolvedValue({
      data: {
        success: true,
        config: { ...config, provider: 'gemini', model: 'chosen-model' },
      },
    });
    fireEvent.change(screen.getByLabelText('Modelo conversacional'), {
      target: { value: 'chosen-model' },
    });
    fireEvent.change(screen.getByLabelText('Token nuevo del proveedor'), {
      target: { value: 'gemini-owner-token' },
    });
    await authorize();
    await screen.findByText('Configuración del chatbot guardada.');
    expect(patch).toHaveBeenCalledWith('/superadmin/config/chatbot', {
      provider: 'gemini',
      model: 'chosen-model',
      apiKey: 'gemini-owner-token',
      superadminPassword: 'current-owner-password',
    });
  });
  it.each([400, 401, 403, 429, 503])(
    'handles save error %s without rendering error bodies or retaining secrets in query state',
    async (status) => {
      vi.spyOn(api, 'patch').mockRejectedValue(
        Object.assign(new Error('request failed'), {
          isAxiosError: true,
          response: {
            status,
            headers: { 'retry-after': '30' },
            data: { message: 'never-render-provider-token-123' },
          },
        }),
      );
      await view();
      fireEvent.click(screen.getByLabelText('Incluir catálogo de productos'));
      await authorize();
      await waitFor(() =>
        expect(screen.getByRole('dialog').textContent).toMatch(
          /Revisa|sesión|contraseña|solicitudes|temporalmente/,
        ),
      );
      expect(screen.queryByText('never-render-provider-token-123')).toBeNull();
      expect(
        screen.queryByText('Configuración del chatbot guardada.'),
      ).toBeNull();
      expect(client.getMutationCache().getAll()).toHaveLength(0);
    },
  );
  it('does not load administrative configuration for a non-superadmin', () => {
    useAuthStore.setState({
      user: { id: 2, email: 'member@example.com', role: 'user' },
    });
    render(
      <QueryClientProvider client={client}>
        <ChatbotSettings />
      </QueryClientProvider>,
    );
    expect(api.get).not.toHaveBeenCalled();
    expect(screen.queryByRole('form')).toBeNull();
  });
  it('offers an explicit retry after a configuration load error', async () => {
    vi.mocked(api.get).mockRejectedValueOnce(
      Object.assign(new Error('offline'), {
        isAxiosError: true,
        response: { status: 503 },
      }),
    );
    render(
      <QueryClientProvider client={client}>
        <ChatbotSettings />
      </QueryClientProvider>,
    );
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(api.get).toHaveBeenCalledTimes(1);
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Reintentar configuración del chatbot',
      }),
    );
    await screen.findByRole('form', { name: 'Configuración del chatbot' });
  });
  it('keeps legacy IA credentials out of the generic configuration form', async () => {
    const { SuperadminSettingsView } =
      await import('@/modules/superadmin/components/SuperadminSettingsView');
    vi.mocked(api.get).mockImplementation(async (url) => ({
      data:
        url === '/superadmin/config/chatbot'
          ? config
          : url.endsWith('/status')
            ? { inMaintenance: false, message: '' }
            : [
                {
                  id: 1,
                  key: 'OPENROUTER_API_KEY',
                  category: 'INTEGRATIONS',
                  isSecret: true,
                  value: 'old-mask',
                },
                {
                  id: 2,
                  key: 'CHATBOT_API_KEY',
                  category: 'INTEGRATIONS',
                  isSecret: true,
                  value: 'old-mask',
                },
                {
                  id: 3,
                  key: 'CULQI_SECRET_KEY',
                  category: 'INTEGRATIONS',
                  isSecret: true,
                  value: 'masked-payment-key',
                },
              ],
    }));
    render(
      <QueryClientProvider client={client}>
        <SuperadminSettingsView />
      </QueryClientProvider>,
    );
    expect(await screen.findByText('CULQI_SECRET_KEY')).toBeTruthy();
    expect(screen.queryByText('OPENROUTER_API_KEY')).toBeNull();
    expect(screen.queryByText('CHATBOT_API_KEY')).toBeNull();
  });
  it('rejects a missing password before sending the request', async () => {
    const patch = vi.spyOn(api, 'patch');
    await view();
    fireEvent.click(screen.getByLabelText('Activar chatbot'));
    fireEvent.click(
      screen.getByRole('button', { name: 'Guardar configuración del chatbot' }),
    );
    await screen.findByRole('dialog');
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar y guardar' }),
    );
    expect(
      await screen.findByText(/Debes ingresar tu contraseña de superadmin/),
    ).toBeTruthy();
    expect(patch).not.toHaveBeenCalled();
  });
});
describe('Configuration payload validation', () => {
  it.each([63, 4097, 64.5, NaN])('rejects token limit %s', (maxTokens) => {
    expect(() =>
      chatbotChanges(config, { ...chatbotDraft(config), maxTokens }, '', false),
    ).toThrow();
  });
  it.each([64, 4096])('accepts boundary limit %s as a number', (maxTokens) => {
    expect(
      chatbotChanges(config, { ...chatbotDraft(config), maxTokens }, '', false),
    ).toEqual({ maxTokens });
  });
  it('omits blank keys, rejects masks and does not use the generic IA keys', () => {
    expect(
      chatbotPatchSchema.safeParse({
        superadminPassword: 'password',
        systemPrompt: 'No debe enviarse',
      }).success,
    ).toBe(false);
    const backendConfig = {
      ...config,
      enabled: false,
      systemPrompt: 'Desde backend',
    };
    expect(
      chatbotChanges(config, chatbotDraft(backendConfig), '', true),
    ).not.toHaveProperty('systemPrompt');
    expect(
      chatbotChanges(
        config,
        { ...chatbotDraft(config), enabled: false },
        '',
        false,
      ),
    ).toEqual({ enabled: false });
    expect(() =>
      chatbotChanges(config, chatbotDraft(config), '************', false),
    ).toThrow();
    expect(
      chatbotPatchSchema.safeParse({
        superadminPassword: 'password',
        apiKey: null,
      }).success,
    ).toBe(false);
    expect(isChatbotConfigKey('CHATBOT_API_KEY')).toBe(true);
    expect(isChatbotConfigKey('OPENROUTER_API_KEY')).toBe(true);
    expect(isChatbotConfigKey('CULQI_SECRET_KEY')).toBe(false);
  });
  it('validates and strips unexpected secrets from backend configuration responses', async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: {
        ...config,
        systemPrompt: 'Solo se administra en backend',
        apiKey: 'should-never-be-returned',
      },
    });
    expect(await chatbotConfigService.get()).toEqual(config);
  });
});
