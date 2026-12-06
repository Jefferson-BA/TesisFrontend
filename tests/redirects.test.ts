import { describe, expect, it } from 'vitest';
import { loginDestination, loginURL } from '@/lib/redirects';

describe('Safe login redirects', () => {
  it('preserves the selected order after login', () => {
    expect(
      loginDestination('/user/pagar-reserva?reservationId=7', 'user'),
    ).toBe('/user/pagar-reserva?reservationId=7');
    expect(loginURL('/checkout?orderId=8')).toBe(
      '/login?next=%2Fcheckout%3ForderId%3D8',
    );
  });
  it.each([
    'https://attacker.example',
    '//attacker.example',
    '/\\attacker.example',
    '/api/session',
    '/login',
    '/register/',
    '/%2f%2fattacker.example',
  ])('rejects external, API and authentication destinations: %s', (path) => {
    expect(loginDestination(path, 'admin')).toBe('/admin/dashboard');
  });
  it('enforces the role on return destinations', () => {
    expect(loginDestination('/admin/pedidos', 'user')).toBe('/');
    expect(loginDestination('/superadmin/users', 'admin')).toBe(
      '/admin/dashboard',
    );
    expect(loginDestination('/admin/pedidos?orderId=1', 'superadmin')).toBe(
      '/admin/pedidos?orderId=1',
    );
  });
});
