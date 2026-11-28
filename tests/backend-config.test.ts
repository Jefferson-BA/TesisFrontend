import { afterEach, describe, expect, it, vi } from 'vitest';
import { backendURL } from '@/server/backend';

afterEach(() => vi.unstubAllEnvs());
describe('Backend connection configuration', () => {
  it('uses the private backend URL and preserves API filters', () => {
    vi.stubEnv('API_URL', 'http://localhost:3000');
    vi.stubEnv('PUBLIC_API_URL', 'https://public.example.com');
    expect(String(backendURL('/orders', '?reservationId=7'))).toBe(
      'http://localhost:3000/orders?reservationId=7',
    );
  });
  it('accepts a backend prefix without duplicating slashes', () => {
    vi.stubEnv('API_URL', 'https://backend.example.com/service/');
    expect(String(backendURL('/products'))).toBe(
      'https://backend.example.com/service/products',
    );
  });
  it('keeps the public URL fallback for existing deployment configurations', () => {
    vi.stubEnv('API_URL', '');
    vi.stubEnv('PUBLIC_API_URL', 'https://backend.example.com');
    expect(String(backendURL('auth/login'))).toBe(
      'https://backend.example.com/auth/login',
    );
  });
  it('rejects a non-HTTP backend URL', () => {
    vi.stubEnv('API_URL', 'file:///backend');
    expect(() => backendURL('orders')).toThrow('API_URL');
  });
});
