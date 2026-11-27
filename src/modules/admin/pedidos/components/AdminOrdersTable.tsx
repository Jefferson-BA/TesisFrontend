import { getErrorMessage } from '@/lib/errors';
import type {
  Order,
  OrderStatus,
} from '@/modules/orders/interfaces/order.interface';
import {
  getAdminOrders,
  updateOrderStatus,
} from '@/modules/orders/services/order.service';
import { FileText, Printer, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  displayDate,
  filterAdminOrders,
  money,
  orderDetails,
  orderStatusLabels,
  orderTransitions,
} from '../order-display';
import { OrderPrintModal } from './OrderPrintModal';

export default function AdminOrdersTable() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [selection, setSelection] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [printOrders, setPrintOrders] = useState<Order[]>([]);
  const [updatingId, setUpdatingId] = useState<string | number | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setOrders(await getAdminOrders());
    } catch (failure) {
      setOrders([]);
      setError(getErrorMessage(failure, 'No se pudieron cargar los pedidos'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const orderId = params.get('orderId');
    const reservationId = params.get('reservationId');
    setSelection(
      orderId
        ? `order:${orderId}`
        : reservationId
          ? `reservation:${reservationId}`
          : '',
    );
    void loadOrders();
  }, [loadOrders]);

  const visibleOrders = useMemo(
    () => filterAdminOrders(orders, selection),
    [orders, selection],
  );
  const reservations = useMemo(() => {
    const map = new Map<string, string>();
    orders.forEach((order) => {
      const details = orderDetails(order);
      if (details.reservationId)
        map.set(String(details.reservationId), details.name);
    });
    return Array.from(map.entries());
  }, [orders]);

  const selectOrder = (value: string) => {
    setSelection(value);
    const url = new URL(window.location.href);
    url.searchParams.delete('orderId');
    url.searchParams.delete('reservationId');
    if (value) {
      const [kind, id] = value.split(':');
      url.searchParams.set(kind === 'order' ? 'orderId' : 'reservationId', id);
    }
    window.history.replaceState({}, '', url);
  };
  const changeStatus = async (order: Order, status: OrderStatus) => {
    if (
      status === 'cancelled' &&
      !window.confirm(`¿Cancelar el pedido #${order.id}?`)
    )
      return;
    setUpdatingId(order.id);
    try {
      await updateOrderStatus(order.id, status);
      setOrders((previous) =>
        previous.map((item) =>
          String(item.id) === String(order.id) ? { ...item, status } : item,
        ),
      );
      toast.success('Estado del pedido actualizado');
    } catch (failure) {
      toast.error(getErrorMessage(failure, 'No se pudo actualizar el pedido'));
    } finally {
      setUpdatingId(null);
    }
  };
  const openOrder = (order: Order) => {
    selectOrder(`order:${order.id}`);
    setPrintOrders([order]);
  };

  return (
    <section className="space-y-5" aria-label="Pedidos administrativos">
      <div className="flex flex-col gap-4 border-b border-border pb-5 lg:flex-row lg:items-end">
        <div className="flex-1 space-y-2">
          <label
            htmlFor="admin-order-selection"
            className="block text-sm font-semibold"
          >
            Seleccionar pedido o reserva
          </label>
          <select
            id="admin-order-selection"
            value={selection}
            disabled={loading}
            onChange={(event) => selectOrder(event.target.value)}
            className="w-full rounded-lg border border-input bg-background p-3 text-sm text-foreground"
          >
            <option value="">Todos los pedidos</option>
            <optgroup label="Pedidos">
              {orders.map((order) => (
                <option key={order.id} value={`order:${order.id}`}>
                  Pedido #{order.id} · {orderDetails(order).name}
                  {orderDetails(order).reservationId
                    ? ` · Reserva #${orderDetails(order).reservationId}`
                    : ' · Venta directa'}
                </option>
              ))}
            </optgroup>
            <optgroup label="Pedidos de una reserva">
              {reservations.map(([id, name]) => (
                <option key={id} value={`reservation:${id}`}>
                  Reserva #{id} · {name}
                </option>
              ))}
            </optgroup>
          </select>
        </div>
        <button
          type="button"
          onClick={() => void loadOrders()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-border px-4 py-3 text-sm disabled:opacity-50"
        >
          <RefreshCw size={16} /> Actualizar
        </button>
        <button
          type="button"
          disabled={loading || visibleOrders.length === 0}
          onClick={() => setPrintOrders(visibleOrders)}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          <Printer size={16} />{' '}
          {selection.startsWith('order:')
            ? 'Imprimir pedido'
            : `Imprimir ${visibleOrders.length} pedidos`}
        </button>
      </div>
      <p className="text-sm text-muted-foreground">
        {selection ? 'Selección actual' : 'Listado completo'} ·{' '}
        {visibleOrders.length} pedidos. La impresión incluye los datos de
        contacto, evento, productos y total de cada pedido.
      </p>
      {loading ? (
        <p role="status" className="p-8 text-center">
          Cargando pedidos…
        </p>
      ) : error ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive p-4 text-destructive"
        >
          {error}
        </p>
      ) : visibleOrders.length === 0 ? (
        <div className="space-y-3 p-8 text-center">
          <p>No hay pedidos para esta selección.</p>
          {selection && (
            <button
              type="button"
              onClick={() => selectOrder('')}
              className="text-primary underline"
            >
              Ver todos los pedidos
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-muted/40">
              <tr>
                {[
                  'Pedido / reserva',
                  'Cliente',
                  'Evento',
                  'Estado',
                  'Total',
                  'Acciones',
                ].map((label) => (
                  <th key={label} className="p-3 font-semibold">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleOrders.map((order) => {
                const details = orderDetails(order);
                return (
                  <tr
                    key={order.id}
                    className="border-b border-border last:border-0"
                  >
                    <td className="p-3">
                      <strong>Pedido #{order.id}</strong>
                      <p className="text-xs text-muted-foreground">
                        {details.reservationId
                          ? `Reserva #${details.reservationId}`
                          : 'Venta directa'}
                      </p>
                    </td>
                    <td className="p-3">
                      <p>{details.name}</p>
                      <p className="break-all text-xs text-muted-foreground">
                        {details.email ||
                          details.phone ||
                          'Sin contacto registrado'}
                      </p>
                    </td>
                    <td className="p-3">
                      <p>{displayDate(details.eventDate)}</p>
                      <p className="text-xs text-muted-foreground">
                        {details.time || 'Sin hora registrada'}
                      </p>
                    </td>
                    <td className="p-3">
                      {orderStatusLabels[order.status] || order.status}
                    </td>
                    <td className="whitespace-nowrap p-3 font-semibold">
                      {money(details.total)}
                    </td>
                    <td className="p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openOrder(order)}
                          aria-label={`Ver e imprimir pedido #${order.id}`}
                          className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2"
                        >
                          <FileText size={15} /> Ver e imprimir
                        </button>
                        {(orderTransitions[order.status] || []).map(
                          (status) => (
                            <button
                              key={status}
                              type="button"
                              disabled={updatingId !== null}
                              onClick={() => void changeStatus(order, status)}
                              className="rounded-md border border-border px-3 py-2 text-xs disabled:opacity-50"
                            >
                              {status === 'cancelled'
                                ? 'Cancelar pedido'
                                : `Marcar como ${orderStatusLabels[status].toLowerCase()}`}
                            </button>
                          ),
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {printOrders.length > 0 && (
        <OrderPrintModal
          orders={printOrders}
          onClose={() => setPrintOrders([])}
        />
      )}
    </section>
  );
}
