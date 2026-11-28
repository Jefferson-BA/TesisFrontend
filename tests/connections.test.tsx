// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Contacto } from '@/modules/user/Inicio/components/Contacto';
import { WhatsAppButton } from '@/modules/user/menu/components/WhatsAppButton';
import { api } from '@/api/axios';
import { whatsappLink } from '@/lib/contact';
vi.mock('@/components/shared/QueryProvider', () => ({
  QueryProvider: ({ children }: { children: import('react').ReactNode }) =>
    children,
}));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
function view(children: import('react').ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(<QueryClientProvider client={client}>{children}</QueryClientProvider>);
}
it('normaliza teléfonos peruanos y no genera enlaces vacíos', () => {
  expect(whatsappLink('987 654 321')).toBe('https://wa.me/51987654321');
  expect(whatsappLink('+51 987654321', 'Hola')).toBe(
    'https://wa.me/51987654321?text=Hola',
  );
  expect(whatsappLink('')).toBeUndefined();
  expect(whatsappLink('sin número')).toBeUndefined();
});
it('consulta el contacto del backend y abre los documentos legales existentes', async () => {
  vi.spyOn(api, 'get').mockResolvedValue({
    data: {
      phone: '+51 987654321',
      email: 'ventas@example.com',
      address: 'Dirección configurada',
    },
  });
  view(<Contacto />);
  expect(
    await screen.findAllByRole('link', { name: 'ventas@example.com' }),
  ).toHaveLength(2);
  fireEvent.click(
    screen.getByRole('button', { name: 'Política de Privacidad' }),
  );
  expect(screen.getByRole('dialog')).toBeTruthy();
  expect(document.querySelector('a[href="#"]')).toBeNull();
});
it('el botón WhatsApp usa la configuración real y añade el código de país', async () => {
  vi.spyOn(api, 'get').mockResolvedValue({
    data: { phone: '987654321', email: '', address: '' },
  });
  view(<WhatsAppButton />);
  const link = await screen.findByRole('link');
  expect(link.getAttribute('href')).toBe('https://wa.me/51987654321');
});
