import { expect, it } from 'vitest';
import { formatEventDate } from '@/lib/dates';
it('conserva el día del evento sin desplazarlo al día anterior en Lima', () => {
  expect(formatEventDate('2026-12-20')).toBe('20/12/2026');
  expect(formatEventDate('2026-12-20T00:00:00.000Z')).toBe('20/12/2026');
});
it('tolera una fecha ausente o inválida sin romper la pantalla', () => {
  expect(formatEventDate('')).toBe('');
  expect(formatEventDate('fecha-invalida')).toBe('fecha-invalida');
});
