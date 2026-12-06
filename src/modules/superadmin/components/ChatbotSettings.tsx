import { useState, type SubmitEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuthStore } from '@/modules/auth/store/authStore';
import { chatbotError } from '@/lib/chatbot-errors';
import { CHATBOT_STATUS_KEY } from '@/modules/user/chatbot/services/chatbot.service';
import { chatbotConfigService } from '../services/chatbot-config.service';
import {
  chatbotChanges,
  chatbotDraft,
  type ChatbotConfig,
} from '../types/chatbot-config.types';
import { SuperadminPasswordModal } from './SuperadminPasswordModal';

function ChatbotEditor({
  initial,
  userId,
}: {
  initial: ChatbotConfig;
  userId: string | number;
}) {
  const client = useQueryClient();
  const [baseline, setBaseline] = useState(initial);
  const [draft, setDraft] = useState(() => chatbotDraft(initial));
  const [apiKey, setApiKey] = useState('');
  const [removeKey, setRemoveKey] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const changedProvider = draft.provider !== baseline.provider;
  const prepare = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setNotice('');
    try {
      chatbotChanges(baseline, draft, apiKey, removeKey);
      setConfirm(true);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Revisa la configuración.',
      );
    }
  };
  const save = async ({
    superadminPassword,
  }: {
    superadminPassword: string;
  }) => {
    setSaving(true);
    try {
      // Direct request: mutation caches must never retain tokens or passwords.
      const result = await chatbotConfigService.update({
        ...chatbotChanges(baseline, draft, apiKey, removeKey),
        superadminPassword,
      });
      const current = useAuthStore.getState().user;
      if (
        String(current?.id) !== String(userId) ||
        current?.role !== 'superadmin'
      )
        return;
      setBaseline(result.config);
      setDraft(chatbotDraft(result.config));
      setApiKey('');
      setRemoveKey(false);
      setConfirm(false);
      setNotice('Configuración del chatbot guardada.');
      client.setQueryData(
        ['superadmin-chatbot', String(userId)],
        result.config,
      );
      void client.invalidateQueries({ queryKey: CHATBOT_STATUS_KEY });
    } finally {
      setSaving(false);
    }
  };
  return (
    <>
      <p className="mb-4 text-sm text-muted-foreground" role="status">
        Estado guardado:{' '}
        {baseline.available
          ? 'habilitado para visitantes'
          : 'no disponible para visitantes'}
        .{' '}
        {baseline.hasApiKey
          ? `Hay un token guardado para ${baseline.provider}.`
          : 'No hay un token guardado.'}{' '}
        {baseline.configured
          ? 'La configuración está completa; esto no verifica saldo ni permisos del proveedor.'
          : 'La configuración aún no está completa.'}
      </p>
      <form
        onSubmit={prepare}
        aria-label="Configuración del chatbot"
        className="space-y-4"
      >
        <fieldset disabled={saving || confirm} className="space-y-4">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={draft.enabled}
              disabled={removeKey}
              onChange={(e) =>
                setDraft({ ...draft, enabled: e.target.checked })
              }
            />
            Activar chatbot
          </label>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-1 text-sm">
              Proveedor
              <select
                aria-label="Proveedor"
                value={draft.provider}
                onChange={(e) => {
                  setDraft({
                    ...draft,
                    provider: e.target.value as typeof draft.provider,
                    model: '',
                  });
                  setApiKey('');
                  setRemoveKey(false);
                  setError('');
                }}
                className="block w-full rounded-md border border-input bg-background p-2"
              >
                <option value="openrouter">OpenRouter</option>
                <option value="openai">OpenAI</option>
                <option value="gemini">Gemini</option>
              </select>
            </label>
            <label className="space-y-1 text-sm">
              Modelo conversacional
              <Input
                aria-label="Modelo conversacional"
                value={draft.model}
                maxLength={200}
                placeholder="ID exacto del modelo de tu proveedor"
                onChange={(e) => setDraft({ ...draft, model: e.target.value })}
                autoComplete="off"
              />
            </label>
          </div>
          {changedProvider && (
            <p className="text-sm text-amber-600 dark:text-amber-400">
              Introduce un token nuevo y el modelo correspondiente a este
              proveedor.
            </p>
          )}
          <label className="block space-y-1 text-sm">
            Token nuevo del proveedor
            <Input
              aria-label="Token nuevo del proveedor"
              type="password"
              value={apiKey}
              disabled={removeKey}
              maxLength={512}
              onChange={(e) => setApiKey(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              placeholder={
                baseline.hasApiKey && !changedProvider
                  ? 'Dejar vacío para conservar el token guardado'
                  : 'Introduce el token del proveedor'
              }
            />
          </label>
          {baseline.hasApiKey && !changedProvider && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={removeKey}
                onChange={(e) => {
                  setRemoveKey(e.target.checked);
                  if (e.target.checked) {
                    setApiKey('');
                    setDraft({ ...draft, enabled: false });
                  }
                }}
              />
              Eliminar token guardado y desactivar
            </label>
          )}
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={draft.includeCatalog}
                onChange={(e) =>
                  setDraft({ ...draft, includeCatalog: e.target.checked })
                }
              />
              Incluir catálogo de productos
            </label>
            <label className="space-y-1 text-sm">
              Límite de tokens
              <Input
                aria-label="Límite de tokens"
                type="number"
                min={64}
                max={4096}
                step={1}
                value={Number.isNaN(draft.maxTokens) ? '' : draft.maxTokens}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    maxTokens:
                      e.target.value === '' ? NaN : Number(e.target.value),
                  })
                }
                className="w-36"
              />
            </label>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          {notice && (
            <p
              role="status"
              className="text-sm text-emerald-600 dark:text-emerald-400"
            >
              {notice}
            </p>
          )}
          <Button type="submit">Guardar configuración del chatbot</Button>
        </fieldset>
      </form>
      {confirm && (
        <SuperadminPasswordModal
          open
          onOpenChange={setConfirm}
          title="Confirmar configuración del chatbot"
          description="Introduce tu contraseña actual para guardar los cambios."
          requireReason={false}
          variant="amber"
          actionLabel="Confirmar y guardar"
          isLoading={saving}
          formatError={chatbotError}
          onConfirm={save}
        />
      )}
    </>
  );
}
function AuthenticatedChatbotSettings({ userId }: { userId: string | number }) {
  const query = useQuery({
    queryKey: ['superadmin-chatbot', String(userId)],
    queryFn: ({ signal }) => chatbotConfigService.get(signal),
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    gcTime: 0,
  });
  return (
    <Card className="bg-card border-border">
      <CardHeader>
        <CardTitle>Chatbot e inteligencia artificial</CardTitle>
        <CardDescription>
          Configura el asistente que verán los visitantes.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {query.isPending ? (
          <p role="status">Cargando configuración del chatbot...</p>
        ) : query.isError ? (
          <div role="alert">
            {chatbotError(query.error)}{' '}
            <Button variant="outline" onClick={() => void query.refetch()}>
              Reintentar configuración del chatbot
            </Button>
          </div>
        ) : (
          <ChatbotEditor initial={query.data} userId={userId} />
        )}
      </CardContent>
    </Card>
  );
}
export function ChatbotSettings() {
  const user = useAuthStore((state) => state.user);
  return user?.role === 'superadmin' ? (
    <AuthenticatedChatbotSettings key={user.id} userId={user.id} />
  ) : null;
}
