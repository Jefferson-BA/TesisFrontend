// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginForm } from '@/modules/auth/components/LoginForm';
import { useAuthStore } from '@/modules/auth/store/authStore';
import type { SessionUser } from '@/modules/auth/types/auth.types';

const mocks = vi.hoisted(() => ({
  login: vi.fn(),
  accept: vi.fn(),
  navigate: vi.fn(),
}));
vi.mock('@/modules/auth/services/auth.service', () => ({
  authService: { login: mocks.login, acceptConsent: mocks.accept },
}));
vi.mock('@/modules/auth/utils/continue-after-login', () => ({
  continueAfterLogin: mocks.navigate,
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const base: SessionUser = {
  id: 1,
  email: 'client@example.com',
  name: 'Client',
  role: 'user',
  acceptedTerms: false,
  acceptedPrivacy: false,
  termsAcceptedAt: null,
  privacyAcceptedAt: null,
};
const complete: SessionUser = {
  ...base,
  acceptedTerms: true,
  acceptedPrivacy: true,
  termsAcceptedAt: '2026-12-06T12:00:00.000Z',
  privacyAcceptedAt: '2026-12-06T12:00:00.000Z',
};
let load: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.clearAllMocks();
  useAuthStore.setState({ user: null, loading: false, error: null });
  load = vi.spyOn(useAuthStore.getState(), 'loadSession').mockResolvedValue();
});
afterEach(() => {
  cleanup();
  load.mockRestore();
  useAuthStore.getState().clearSession();
});
async function login(user: SessionUser) {
  mocks.login.mockResolvedValue({ user });
  render(<LoginForm />);
  expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
  fireEvent.change(screen.getByLabelText('Correo electrónico'), {
    target: { value: base.email },
  });
  fireEvent.change(screen.getByLabelText('Contraseña'), {
    target: { value: 'password123' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Ingresar al sistema' }));
  await waitFor(() => expect(mocks.login).toHaveBeenCalled());
  await waitFor(() => expect(useAuthStore.getState().user).toEqual(user));
}
describe('Consent after authentication', () => {
  it('authenticates with credentials and continues without checkboxes for existing acceptance', async () => {
    await login(complete);
    expect(mocks.login.mock.calls[0][0]).toEqual({
      email: base.email,
      password: 'password123',
    });
    expect(mocks.navigate).toHaveBeenCalledWith(complete);
    expect(mocks.accept).not.toHaveBeenCalled();
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
  });
  it.each([
    [false, false, 2],
    [true, false, 1],
    [false, true, 1],
  ])(
    'requires only pending acceptance (%s, %s)',
    async (acceptedTerms, acceptedPrivacy, count) => {
      await login({
        ...base,
        acceptedTerms: !!acceptedTerms,
        acceptedPrivacy: !!acceptedPrivacy,
      });
      await screen.findByRole('form', { name: 'Aceptación pendiente' });
      expect(mocks.navigate).not.toHaveBeenCalled();
      expect(screen.getAllByRole('checkbox')).toHaveLength(count as number);
      expect(
        !!screen.queryByRole('checkbox', { name: /He leído y acepto/ }),
      ).toBe(!acceptedTerms);
      expect(!!screen.queryByRole('checkbox', { name: /Acepto la/ })).toBe(
        !acceptedPrivacy,
      );
      fireEvent.click(
        screen.getByRole('button', { name: 'Aceptar y continuar' }),
      );
      expect(await screen.findByRole('alert')).toBeTruthy();
      expect(mocks.accept).not.toHaveBeenCalled();
      mocks.accept.mockResolvedValue({ user: complete });
      screen
        .getAllByRole('checkbox')
        .forEach((checkbox) => fireEvent.click(checkbox));
      fireEvent.click(
        screen.getByRole('button', { name: 'Aceptar y continuar' }),
      );
      await waitFor(() =>
        expect(mocks.navigate).toHaveBeenCalledWith(complete),
      );
      expect(useAuthStore.getState().user).toEqual(complete);
    },
  );
  it('restores a partially accepted session after reload without entering credentials again', async () => {
    load.mockImplementation(async () => {
      useAuthStore.getState().setUser({
        ...complete,
        acceptedPrivacy: false,
        privacyAcceptedAt: null,
      });
    });
    render(<LoginForm />);
    await screen.findByRole('form', { name: 'Aceptación pendiente' });
    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
    expect(
      screen.queryByRole('checkbox', { name: /He leído y acepto/ }),
    ).toBeNull();
    expect(mocks.login).not.toHaveBeenCalled();
  });
  it('keeps pending consent and allows retry when saving fails', async () => {
    await login(base);
    await screen.findByRole('form', { name: 'Aceptación pendiente' });
    mocks.accept
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ user: complete });
    screen
      .getAllByRole('checkbox')
      .forEach((checkbox) => fireEvent.click(checkbox));
    fireEvent.click(
      screen.getByRole('button', { name: 'Aceptar y continuar' }),
    );
    expect((await screen.findByRole('alert')).textContent).toContain(
      'No se pudo guardar',
    );
    expect(useAuthStore.getState().user).toEqual(base);
    expect(mocks.navigate).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole('button', { name: 'Aceptar y continuar' }),
    );
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith(complete));
  });
});
