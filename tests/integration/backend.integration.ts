import { getBasketQuote } from '@/modules/catalog/services/basket-quote.service';
import axios from 'axios';
import { beforeAll, describe, expect, it } from 'vitest';
import { api } from '@/api/axios';
import { authService } from '@/modules/auth/services/auth.service';
import { getProducts } from '@/modules/catalog/services/product.service';
import {
  createOrder,
  getAdminOrders,
  getOrders,
  getOrder,
  getPaymentStatus,
} from '@/modules/orders/services/order.service';
import { paymentService } from '@/modules/payments/services/payment.service';
import { getActivePromotions } from '@/modules/promotions/services/promotion.service';
import { buildReservationPayload } from '@/modules/reservations/schemas/reservation.schema';
import {
  archiveReservation,
  createReservation,
  getReservations,
  getUserReservations,
  updateReservationStatus,
} from '@/modules/reservations/services/reservation.service';

const origin = process.env.CONTRACT_FRONTEND_URL;
const backend = process.env.CONTRACT_BACKEND_URL;
if (!origin || !backend) throw new Error('Ejecuta npm run test:integration');
let customerCookie: string;
let adminCookie: string;

async function login(email: string, password: string) {
  const response = await fetch(`${origin}/api/session`, {
    method: 'POST',
    headers: { Origin: origin!, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  expect(response.status).toBe(200);
  const data = await response.json();
  expect(data).not.toHaveProperty('access_token');
  const header = response.headers
    .getSetCookie()
    .find((cookie) => cookie.startsWith('deparraspitz-session='));
  expect(header).toContain('HttpOnly');
  return header!.split(';')[0];
}
function session(cookie: string) {
  api.defaults.headers.common.Cookie = cookie;
  axios.defaults.headers.common.Cookie = cookie;
}
beforeAll(async () => {
  api.defaults.baseURL = `${origin}/api/backend`;
  api.defaults.headers.common.Origin = origin;
  axios.defaults.baseURL = origin;
  axios.defaults.headers.common.Origin = origin;
  await authService.signup({
    name: 'Cliente de contrato',
    email: 'member@contract.test',
    password: 'contract-member-password',
    phone: '999888777',
    acceptedTerms: true,
    acceptedPrivacy: true,
  });
  customerCookie = await login(
    'member@contract.test',
    'contract-member-password',
  );
  adminCookie = await login('admin@contract.test', 'contract-admin-password');
  session(customerCookie);
});

describe('Astro and Nest over HTTP', () => {
  it('publica únicamente los campos de contacto que consume el frontend', async () => {
    const { data } = await api.get('/settings/public');
    expect(data).toEqual({ phone: '', email: '', address: '' });
    expect(Object.keys(data).sort()).toEqual(['address', 'email', 'phone']);
  });
  it('loads the actual paginated catalog and active promotion contracts through the proxy', async () => {
    expect(await getProducts()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'Menu de prueba', price: 50 }),
      ]),
    );
    expect(await getActivePromotions()).toEqual([]);
  });
  it('calcula la cotización con el controlador y los precios reales de Nest', async () => {
    const quote = await getBasketQuote([
      { productId: '11111111-1111-4111-8111-111111111111', quantity: 2 },
    ]);
    expect(quote).toMatchObject({
      subtotal: 100,
      tax: 18,
      delivery: 5,
      total: 123,
      meetsMinimum: true,
    });
    await expect(
      api.post('/products/quote', {
        items: [
          { productId: '11111111-1111-4111-8111-111111111111', quantity: 2 },
        ],
        total: 1,
      }),
    ).rejects.toMatchObject({ response: { status: 400 } });
    await expect(
      getBasketQuote([
        { productId: '11111111-1111-4111-8111-111111111111', quantity: 0 },
      ]),
    ).rejects.toMatchObject({ response: { status: 400 } });
  });
  it('keeps session, reservation, admin approval, order, payment and archive contracts aligned', async () => {
    session(customerCookie);
    expect((await authService.getProfile()).user?.email).toBe(
      'member@contract.test',
    );
    const payload = buildReservationPayload(
      {
        name: 'Contacto del evento',
        email: 'event@contract.test',
        phone: '999888777',
        city: 'Lima',
        address: 'Av. Principal 123',
        date: '2099-12-10',
        time: '15:30',
        guests: '2',
        eventType: 'Reunion',
        notes: 'Sin picante',
        paymentMethod: 'card',
        acceptedTerms: true,
        acceptedPrivacy: true,
      },
      [
        {
          id: '11111111-1111-4111-8111-111111111111',
          name: 'Menu de prueba',
          price: 50,
          quantity: 2,
        },
      ],
    );
    const reservation = await createReservation(payload);
    expect(reservation.status).toBe('pending_review');
    session(adminCookie);
    expect((await getReservations('active', 1, 10)).data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: reservation.id })]),
    );
    expect(
      (await updateReservationStatus(reservation.id, 'approved')).status,
    ).toBe('approved');
    session(customerCookie);
    const order = await createOrder({ reservationId: Number(reservation.id) });
    expect(order.totalAmount).toBe(123);
    expect(
      (
        await paymentService.processPayment({
          orderId: String(order.id),
          amount: order.totalAmount,
          tokenId: 'contract-test-token',
          email: 'member@contract.test',
        })
      ).success,
    ).toBe(true);
    expect(await getPaymentStatus(order.id)).toMatchObject({
      orderStatus: 'paid',
      paymentStatus: 'succeeded',
    });
    session(adminCookie);
    expect(await getAdminOrders()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: order.id, status: 'paid' }),
      ]),
    );
    await archiveReservation(reservation.id);
    expect((await getReservations()).data).toEqual([]);
    session(customerCookie);
    expect(await getUserReservations()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: reservation.id, status: 'fully_paid' }),
      ]),
    );
  });
  it('permite recuperar compras directas únicamente a su propietario', async () => {
    session(customerCookie);
    const order = await createOrder({
      shippingAddress: 'Av. Principal 123',
      city: 'Lima',
      paymentMethod: 'card',
      items: [
        { productId: '11111111-1111-4111-8111-111111111111', quantity: 1 },
      ],
    });
    expect(await getOrder(order.id)).toMatchObject({
      id: order.id,
      status: 'pending',
      totalAmount: 64,
    });
    expect(await getOrders()).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: order.id })]),
    );
    session(adminCookie);
    await expect(getOrder(order.id)).rejects.toMatchObject({
      response: { status: 404 },
    });
    session(customerCookie);
  });
  it('enforces the backend roles and DTOs when requests arrive from Astro', async () => {
    session(customerCookie);
    await expect(getAdminOrders()).rejects.toMatchObject({
      response: { status: 403 },
    });
    session(adminCookie);
    await expect(
      api.patch('/reservations/1', { status: 'approved', totalAmount: 1 }),
    ).rejects.toMatchObject({ response: { status: 400 } });
    session(customerCookie);
    await expect(
      api.post('/orders/1/pay', { tokenId: 'token', amount: '123' }),
    ).rejects.toMatchObject({ response: { status: 400 } });
  });
  it('accepts the configured frontend CORS origin and excludes unrelated origins', async () => {
    const preflight = await fetch(`${backend}/chatbot/ask`, {
      method: 'OPTIONS',
      headers: { Origin: origin!, 'Access-Control-Request-Method': 'POST' },
    });
    expect(preflight.headers.get('access-control-allow-origin')).toBe(origin);
    const denied = await fetch(`${backend}/products`, {
      headers: { Origin: 'https://unrelated.example' },
    });
    expect(denied.headers.get('access-control-allow-origin')).toBeNull();
  });
  it('clears the Astro session cookie on logout', async () => {
    const response = await fetch(`${origin}/api/session`, {
      method: 'DELETE',
      headers: { Origin: origin!, Cookie: customerCookie },
    });
    expect(response.status).toBe(200);
    expect(response.headers.get('set-cookie')).toContain(
      'deparraspitz-session=',
    );
    expect(await response.json()).toEqual({ user: null });
    const replay = await fetch(`${origin}/api/session`, {
      headers: { Cookie: customerCookie },
    });
    expect(replay.status).toBe(401);
  });
  it('gives separate chatbot quotas to visitors behind the same Astro server', async () => {
    async function ask(cookie?: string) {
      return fetch(`${origin}/api/backend/chatbot/ask`, {
        method: 'POST',
        headers: {
          Origin: origin!,
          'Content-Type': 'application/json',
          ...(cookie ? { Cookie: cookie } : {}),
        },
        body: JSON.stringify({ message: 'Hola' }),
      });
    }
    const first = await ask();
    expect(first.status).toBe(201);
    const visitor = first.headers
      .getSetCookie()
      .find((cookie) => cookie.startsWith('chatbot-visitor='))!
      .split(';')[0];
    for (let i = 0; i < 9; i++) expect((await ask(visitor)).status).toBe(201);
    expect((await ask(visitor)).status).toBe(429);
    expect((await ask()).status).toBe(201);
  });
  it('preserves the login attempt limit and Retry-After through Astro', async () => {
    for (let attempt = 0; attempt < 20; attempt++) {
      const response = await fetch(`${origin}/api/session`, {
        method: 'POST',
        headers: { Origin: origin!, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'limited@contract.test',
          password: 'invalid-test-password',
        }),
      });
      expect(response.status).toBe(401);
    }
    const limited = await fetch(`${origin}/api/session`, {
      method: 'POST',
      headers: { Origin: origin!, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'limited@contract.test',
        password: 'invalid-test-password',
      }),
    });
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get('Retry-After'))).toBeGreaterThan(0);
  });
});
