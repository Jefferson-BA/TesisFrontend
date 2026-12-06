export const notificationKeys = {
  all: ['notifications'] as const,
  user: (id: string | number) => ['notifications', String(id)] as const,
  list: (id: string | number) =>
    [...notificationKeys.user(id), 'list'] as const,
  count: (id: string | number) =>
    [...notificationKeys.user(id), 'count'] as const,
};
