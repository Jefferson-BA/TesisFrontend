import { QueryProvider } from '@/components/shared/QueryProvider';
import { useQuery } from '@tanstack/react-query';
import { getOrders } from '@/modules/orders/services/order.service';
import { useUser } from '../hooks/useUser';
const labels: Record<string, string> = {
  pending: 'Pendiente de pago',
  failed: 'Pago fallido',
  paid: 'Pagado',
  shipped: 'Enviado',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
};
function PurchasesContent() {
  const { user } = useUser();
  const orders = useQuery({
    queryKey: ['user-orders', user?.id],
    queryFn: () => getOrders(),
    enabled: !!user,
    refetchInterval: 15_000,
  });
  const purchases =
    orders.data?.filter(
      (order) => !order.reservationId && !order.reservation,
    ) ?? [];
  return (
    <section
      className="mt-6 rounded-2xl border border-border bg-card p-6"
      aria-label="Compras directas"
    >
      <h2 className="mb-4 text-xl font-bold">Mis compras directas</h2>
      {orders.isPending ? (
        <p role="status">Cargando compras...</p>
      ) : orders.isError ? (
        <p role="alert">
          No se pudieron cargar tus compras.{' '}
          <button className="underline" onClick={() => void orders.refetch()}>
            Reintentar compras
          </button>
        </p>
      ) : purchases.length === 0 ? (
        <p className="text-muted-foreground">
          Todavía no tienes compras directas.
        </p>
      ) : (
        <ul className="space-y-3">
          {purchases.map((order) => (
            <li key={order.id} className="rounded-xl border border-border p-4">
              <div className="flex flex-wrap justify-between gap-2">
                <strong>Orden #{order.id}</strong>
                <span>{labels[order.status] ?? order.status}</span>
                <span>S/ {Number(order.totalAmount).toFixed(2)}</span>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                {order.items
                  .map(
                    (item) =>
                      `${item.quantity} × ${item.name || item.product?.name || 'Producto'}`,
                  )
                  .join(', ')}
              </p>
              {['pending', 'failed'].includes(order.status) && (
                <a
                  className="mt-3 inline-block text-ember underline"
                  href={`/checkout?orderId=${encodeURIComponent(order.id)}`}
                >
                  Consultar o continuar pago
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
export default function UserPurchases() {
  return (
    <QueryProvider>
      <PurchasesContent />
    </QueryProvider>
  );
}
