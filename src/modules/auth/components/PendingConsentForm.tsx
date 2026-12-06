import { useState, type SubmitEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { LegalCheckboxes } from '@/modules/shared/legal/LegalCheckboxes';
import { getErrorMessage } from '@/lib/errors';
import { authService } from '../services/auth.service';
import { useAuthStore } from '../store/authStore';
import type { SessionUser } from '../types/auth.types';
import { continueAfterLogin } from '../utils/continue-after-login';

export function PendingConsentForm({ user }: { user: SessionUser }) {
  const [value, setValue] = useState({
    acceptedTerms: false,
    acceptedPrivacy: false,
  });
  const [error, setError] = useState('');
  const termsPending = user.acceptedTerms !== true;
  const privacyPending = user.acceptedPrivacy !== true;
  const save = useMutation({
    mutationFn: authService.acceptConsent,
    onSuccess: ({ user: updated }) => {
      // Never replace the signed-in account with a different response identity.
      if (
        String(updated.id) !== String(user.id) ||
        String(useAuthStore.getState().user?.id) !== String(user.id)
      ) {
        setError(
          'No se pudo confirmar la aceptación de esta cuenta. Intenta nuevamente.',
        );
        return;
      }
      useAuthStore.getState().setUser(updated);
      continueAfterLogin(updated);
    },
    onError: (error: unknown) =>
      setError(
        getErrorMessage(
          error,
          'No se pudo guardar la aceptación. Intenta nuevamente.',
        ),
      ),
  });
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (
      (termsPending && !value.acceptedTerms) ||
      (privacyPending && !value.acceptedPrivacy)
    ) {
      setError('Acepta los documentos pendientes para continuar.');
      return;
    }
    setError('');
    save.mutate();
  };
  return (
    <form
      onSubmit={submit}
      className="lf-body"
      aria-label="Aceptación pendiente"
    >
      <p className="text-sm text-muted-foreground">
        Tu sesión está iniciada. Revisa y acepta únicamente los documentos
        pendientes para continuar.
      </p>
      <fieldset disabled={save.isPending} className="space-y-4">
        <LegalCheckboxes
          value={value}
          onChange={(next) => {
            setValue(next);
            setError('');
          }}
          requireTerms={termsPending}
          requirePrivacy={privacyPending}
        />
        {error && (
          <p role="alert" className="lf-error">
            {error}
          </p>
        )}
        <button type="submit" disabled={save.isPending} className="lf-submit">
          {save.isPending ? 'Guardando...' : 'Aceptar y continuar'}
        </button>
      </fieldset>
    </form>
  );
}
