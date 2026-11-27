// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { SettingsAdmin } from '@/modules/admin/configuracion/components/SettingsAdmin';
import { useThemeStore } from '@/modules/user/shared/store/themeStore';
afterEach(cleanup);
it('guarda el tema de ajustes en la misma fuente usada al navegar', () => {
  useThemeStore.getState().setTheme('dark');
  render(<SettingsAdmin />);
  fireEvent.click(screen.getByRole('switch', { name: 'Cambiar tema' }));
  expect(useThemeStore.getState().theme).toBe('light');
  expect(localStorage.getItem('theme')).toBe('light');
  expect(
    JSON.parse(localStorage.getItem('deparraspitz-theme') || '{}').state.theme,
  ).toBe('light');
  expect(document.documentElement.classList.contains('dark')).toBe(false);
});
