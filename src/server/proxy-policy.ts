// Browser-facing routes only. Nest remains responsible for JWT, roles and ownership.
const id = '[a-zA-Z0-9_-]+';
const rules: [string, string, boolean?][] = [
  ['GET', 'products(?:/' + id + ')?', true],
  ['POST', 'products/quote', true],
  ['GET', 'categories(?:/' + id + ')?', true],
  ['GET', 'promotions/active', true],
  ['GET', 'settings/public', true],
  ['GET', 'superadmin/config/maintenance-mode/status', true],
  ['POST', 'auth/signup', true],
  ['POST', 'auth/consent'],
  ['GET', 'notifications(?:/unread-count)?'],
  ['PATCH', 'notifications/(?:read-all|[a-fA-F0-9-]+/read)'],
  ['GET', 'chatbot/status', true],
  ['POST', 'chatbot/ask', true],
  [
    'POST',
    '(?:products|categories|promotions|users|orders|reservations|roles)',
  ],
  ['GET', '(?:orders|reservations)(?:/(?:admin|[0-9]+))?'],
  ['GET', 'orders/[0-9]+/payment-status'],
  ['POST', 'orders/[0-9]+/pay'],
  ['PATCH', 'orders/[0-9]+/status'],
  ['PATCH', 'reservations/[0-9]+(?:/approve)?'],
  ['DELETE', 'reservations/[0-9]+'],
  ['GET', '(?:users|roles|promotions)(?:/' + id + ')?'],
  ['PATCH', '(?:products|categories|promotions|users|roles)/' + id],
  ['DELETE', '(?:products|categories|promotions|users|roles)/' + id],
  ['GET', 'admin/dashboard/stats'],
  ['GET', 'superadmin/users(?:/[0-9]+)?'],
  ['PATCH', 'superadmin/users/[0-9]+/(?:role|status|profile)'],
  ['GET', 'superadmin/config(?:/' + id + ')?'],
  ['PATCH', 'superadmin/config/' + id],
  ['POST', 'superadmin/config/maintenance-mode/toggle'],
  ['GET', 'superadmin/audit/(?:actions|logs(?:/[0-9]+)?)'],
  ['GET', 'superadmin/finance/reports'],
  ['POST', 'superadmin/finance/orders/[0-9]+/(?:force-cancel|refund)'],
  ['PATCH', 'superadmin/finance/orders/[0-9]+/adjust-amount'],
  ['GET', 'cart'],
  ['DELETE', 'cart'],
  ['POST', 'cart/item'],
  ['PATCH', 'cart/item/' + id],
  ['DELETE', 'cart/item/' + id],
];
const compiled = rules.map(([method, pattern, anonymous]) => ({
  method,
  path: new RegExp('^' + pattern + '$'),
  anonymous: !!anonymous,
}));
export function proxyPolicy(
  path: string,
  method: string,
): { anonymous: boolean } | undefined {
  if (path.split('/').some((segment) => !/^[a-zA-Z0-9_-]+$/.test(segment)))
    return;
  const verb = method === 'HEAD' ? 'GET' : method;
  return compiled.find((rule) => rule.method === verb && rule.path.test(path));
}
