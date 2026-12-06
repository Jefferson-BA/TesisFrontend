import { useId, useState, type MouseEvent } from 'react';
import { Popover } from 'radix-ui';
import { Bell, CheckCheck, Check, Loader2, RefreshCw, X } from 'lucide-react';
import { QueryProvider } from '@/components/shared/QueryProvider';
import { useAuthStore } from '@/modules/auth/store/authStore';
import { cn } from '@/lib/utils';
import { useNotifications } from '../hooks/useNotifications';
import { notificationHref } from '../utils/notification-links';
import { notificationError } from '../utils/notification-error';
import type { Notification } from '../types/notification.types';

const dateFormat = new Intl.DateTimeFormat('es-PE', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'America/Lima',
});
function AuthenticatedBell({ userId }: { userId: string | number }) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const descriptionId = useId();
  const { count, list, read, readAll, items, unreadCount } = useNotifications(
    userId,
    open,
  );
  const busy = read.isPending || readAll.isPending;
  const error = read.error || readAll.error || list.error;
  const setPanel = (value: boolean) => {
    setOpen(value);
    if (value) {
      read.reset();
      readAll.reset();
    }
  };
  const follow = async (
    event: MouseEvent<HTMLAnchorElement>,
    item: Notification,
  ) => {
    if (busy) {
      event.preventDefault();
      return;
    }
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    )
      return;
    event.preventDefault();
    try {
      if (!item.readAt) await read.mutateAsync(item.id);
      if (String(useAuthStore.getState().user?.id) !== String(userId)) return;
      setOpen(false);
      window.location.assign(notificationHref(item));
    } catch {
      /* The mutation displays the error and preserves the panel. */
    }
  };
  return (
    <Popover.Root open={open} onOpenChange={setPanel} modal>
      <Popover.Trigger asChild>
        <button
          type="button"
          className="cart-nav-icon-glass relative shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
          aria-label={`Notificaciones${unreadCount === undefined ? '' : `, ${unreadCount} sin leer`}`}
        >
          <Bell size={18} aria-hidden="true" />
          {!!unreadCount && (
            <span aria-hidden="true" className="cart-badge-glass">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
          <span role="status" className="sr-only">
            {unreadCount === undefined
              ? count.isError
                ? 'No se pudo consultar el contador de notificaciones'
                : 'Consultando notificaciones'
              : `${unreadCount} notificaciones sin leer`}
          </span>
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={12}
          collisionPadding={12}
          aria-labelledby={titleId}
          aria-describedby={descriptionId}
          className="z-[100] w-[min(26rem,calc(100vw-1.5rem))] max-h-[min(75dvh,38rem)] overflow-y-auto overscroll-contain rounded-2xl border border-border bg-card text-foreground shadow-2xl outline-none"
        >
          <header className="sticky top-0 z-10 border-b border-border bg-card p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 id={titleId} className="font-display text-lg font-semibold">
                Notificaciones
              </h2>
              <Popover.Close asChild>
                <button
                  type="button"
                  aria-label="Cerrar notificaciones"
                  className="rounded-lg p-2 hover:bg-muted focus-visible:outline-2"
                >
                  <X size={17} />
                </button>
              </Popover.Close>
            </div>
            <p id={descriptionId} className="sr-only">
              Avisos de tu cuenta y reservas. Pulsa Escape para cerrar.
            </p>
            <div className="flex flex-wrap justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  read.reset();
                  readAll.reset();
                  void list.refetch();
                  void count.refetch();
                }}
                disabled={list.isFetching || count.isFetching}
                className="inline-flex items-center gap-1.5 rounded-md p-1 text-muted-foreground hover:text-ember disabled:opacity-50"
              >
                <RefreshCw size={13} />
                Actualizar
              </button>
              <button
                type="button"
                onClick={() => readAll.mutate()}
                disabled={busy || !unreadCount}
                className="inline-flex items-center gap-1.5 rounded-md p-1 text-ember disabled:opacity-50"
              >
                <CheckCheck size={14} />
                Marcar todas como leídas
              </button>
            </div>
          </header>
          <div className="p-3">
            {error && (
              <div
                role="alert"
                className="mb-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm"
              >
                {notificationError(error)}
                <button
                  type="button"
                  className="block mt-2 underline"
                  onClick={() => {
                    read.reset();
                    readAll.reset();
                    void list.refetch();
                    void count.refetch();
                  }}
                >
                  Reintentar
                </button>
              </div>
            )}
            {count.isError && !error && (
              <p role="alert" className="mb-2 text-xs text-muted-foreground">
                No se pudo actualizar el contador. Intenta actualizar las
                notificaciones.
              </p>
            )}
            {list.isPending ? (
              <p
                role="status"
                className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground"
              >
                <Loader2 className="animate-spin" size={18} />
                Cargando notificaciones...
              </p>
            ) : !list.isError && items.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                Todavía no tienes notificaciones.
              </p>
            ) : (
              <ul className="space-y-2" aria-label="Avisos de tu cuenta">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className={cn(
                      'rounded-xl border p-3',
                      item.readAt
                        ? 'border-border bg-muted/20'
                        : 'border-ember/25 bg-ember/5',
                    )}
                  >
                    <div className="flex items-start gap-2">
                      <span
                        className={cn(
                          'mt-1.5 size-2 shrink-0 rounded-full',
                          item.readAt ? 'bg-muted-foreground/30' : 'bg-ember',
                        )}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <h3
                          className={cn(
                            'text-sm break-words',
                            !item.readAt && 'font-semibold',
                          )}
                        >
                          {item.title}
                        </h3>
                        <p className="mt-1 break-words text-xs leading-relaxed text-muted-foreground">
                          {item.message}
                        </p>
                        <time
                          dateTime={item.createdAt}
                          className="mt-2 block text-[11px] text-muted-foreground"
                        >
                          {dateFormat.format(new Date(item.createdAt))}
                        </time>
                        <span className="sr-only">
                          {item.readAt ? 'Leída' : 'No leída'}
                        </span>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <a
                            href={notificationHref(item)}
                            onClick={(event) => {
                              void follow(event, item);
                            }}
                            aria-disabled={busy || undefined}
                            className="font-medium text-ember underline underline-offset-4"
                          >
                            {item.reservationId !== null &&
                            item.type.startsWith('reservation_')
                              ? `Ver reserva #${item.reservationId}`
                              : 'Ver mi perfil'}
                          </a>
                          {!item.readAt && (
                            <button
                              type="button"
                              onClick={() => read.mutate(item.id)}
                              disabled={busy}
                              aria-label={`Marcar como leída: ${item.title}`}
                              className="inline-flex items-center gap-1 rounded-md p-1 hover:bg-muted disabled:opacity-50"
                            >
                              <Check size={13} />
                              Marcar leída
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {list.hasNextPage && (
              <button
                type="button"
                onClick={() => void list.fetchNextPage()}
                disabled={list.isFetching || busy}
                className="mt-3 w-full rounded-xl border border-border p-3 text-sm hover:bg-muted disabled:opacity-50"
              >
                {list.isFetchingNextPage ? 'Cargando más...' : 'Cargar más'}
              </button>
            )}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
export function NotificationBell() {
  const user = useAuthStore((state) => state.user);
  if (!user) return null;
  return (
    <QueryProvider>
      <AuthenticatedBell key={user.id} userId={user.id} />
    </QueryProvider>
  );
}
