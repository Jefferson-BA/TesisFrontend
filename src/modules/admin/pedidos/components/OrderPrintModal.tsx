import type { Order } from '@/modules/orders/interfaces/order.interface';
import { Printer, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  displayDate,
  money,
  orderDetails,
  orderStatusLabels,
} from '../order-display';

const printStyles = `
@media print {
  @page { size: A4; margin: 12mm; }
  html, body { height: auto !important; overflow: visible !important; background: white !important; }
  body > *:not([data-order-print-root]) { display: none !important; }
  [data-order-print-root] { position: static !important; display: block !important; padding: 0 !important; background: white !important; }
  .order-print-dialog, .order-print-body { display: block !important; width: 100% !important; max-width: none !important; height: auto !important; max-height: none !important; overflow: visible !important; padding: 0 !important; margin: 0 !important; border: 0 !important; border-radius: 0 !important; box-shadow: none !important; }
  .order-print-controls { display: none !important; }
  .order-document { padding: 0 !important; color: black !important; background: white !important; }
  .order-document + .order-document { break-before: page; margin-top: 0 !important; }
  .order-document table { width: 100%; border-collapse: collapse; }
  .order-document thead { display: table-header-group; }
  .order-document tfoot { display: table-row-group; }
  .order-document tr, .order-totals { break-inside: avoid; }
  .order-document h2 { break-after: avoid; }
}
`;
const paymentLabels: Record<string, string> = {
  card: 'Tarjeta',
  yape: 'Yape',
  plin: 'Plin',
  cash: 'Efectivo',
};

export function OrderPrintModal({
  orders,
  onClose,
}: {
  orders: Order[];
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDivElement>(null);
  const printButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previous = document.activeElement;
    printButton.current?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key !== 'Tab') return;
      const buttons =
        dialog.current?.querySelectorAll<HTMLButtonElement>('button');
      if (!buttons?.length) return;
      const first = buttons[0],
        last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('keydown', handleKey);
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, [onClose]);
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div
      data-order-print-root
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4"
    >
      <style>{printStyles}</style>
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-print-heading"
        className="order-print-dialog flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-border bg-card"
      >
        <div className="order-print-controls flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <h2 id="order-print-heading" className="font-semibold">
            {orders.length === 1
              ? `Vista previa del pedido #${orders[0].id}`
              : `Vista previa de ${orders.length} pedidos`}
          </h2>
          <div className="flex gap-2">
            <button
              ref={printButton}
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-primary-foreground"
            >
              <Printer size={16} /> Imprimir documento
            </button>
            <button
              type="button"
              aria-label="Cerrar vista de impresión"
              onClick={onClose}
              className="rounded-lg border border-border p-2"
            >
              <X size={18} />
            </button>
          </div>
        </div>
        <div className="order-print-body overflow-y-auto bg-white p-6 text-slate-950">
          {orders.map((order) => {
            const details = orderDetails(order);
            const subtotal =
              order.items.reduce(
                (sum, item) =>
                  sum + Math.round(Number(item.price) * 100) * item.quantity,
                0,
              ) / 100;
            const adjustment =
              Math.round((details.total - subtotal) * 100) / 100;
            return (
              <article
                key={order.id}
                className="order-document space-y-5 bg-white py-4 [&+article]:mt-8"
                data-order-document={String(order.id)}
              >
                <header className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-slate-900 pb-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-widest">
                      De Parras &amp; Pitz
                    </p>
                    <h1 className="text-2xl font-bold">Pedido #{order.id}</h1>
                    <p className="text-sm">
                      {details.reservationId
                        ? `Reserva #${details.reservationId}`
                        : 'Venta directa'}
                    </p>
                  </div>
                  <div className="text-sm">
                    <p>
                      <strong>Estado:</strong>{' '}
                      {orderStatusLabels[order.status] || order.status}
                    </p>
                    <p>
                      <strong>Creado:</strong> {displayDate(order.createdAt)}
                    </p>
                    <p>
                      <strong>Pago:</strong>{' '}
                      {paymentLabels[order.paymentMethod || ''] ||
                        order.paymentMethod ||
                        'Sin método registrado'}
                    </p>
                  </div>
                </header>
                <section className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                  <div className="space-y-1">
                    <h2 className="font-bold uppercase">Cliente y contacto</h2>
                    <p className="break-words">{details.name}</p>
                    <p className="break-all">
                      {details.email || 'Sin correo registrado'}
                    </p>
                    <p>{details.phone || 'Sin teléfono registrado'}</p>
                  </div>
                  <div className="space-y-1">
                    <h2 className="font-bold uppercase">Evento y entrega</h2>
                    <p>
                      <strong>Fecha:</strong> {displayDate(details.eventDate)}
                    </p>
                    <p>
                      <strong>Hora:</strong>{' '}
                      {details.time || 'Sin hora registrada'}
                    </p>
                    <p>
                      <strong>Invitados:</strong>{' '}
                      {details.guests ?? 'No corresponde'}
                    </p>
                    <p className="whitespace-pre-wrap break-words">
                      <strong>Dirección:</strong>{' '}
                      {details.address || 'Sin dirección registrada'}
                    </p>
                    <p>
                      <strong>Ciudad:</strong>{' '}
                      {details.city || 'Sin ciudad registrada'}
                    </p>
                  </div>
                </section>
                <section>
                  <h2 className="mb-2 text-sm font-bold uppercase">
                    Productos del pedido
                  </h2>
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr>
                        {[
                          'Producto / servicio',
                          'Cantidad',
                          'Precio unitario',
                          'Subtotal',
                        ].map((label) => (
                          <th
                            key={label}
                            className="border border-slate-400 bg-slate-100 p-2"
                          >
                            {label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {order.items.map((item, index) => (
                        <tr key={item.id || `${item.productId}-${index}`}>
                          <td className="border border-slate-300 p-2">
                            <p className="whitespace-pre-wrap break-words font-semibold">
                              {item.name ||
                                item.product?.name ||
                                'Producto no disponible'}
                            </p>
                            {item.category && (
                              <p className="text-slate-600">{item.category}</p>
                            )}
                          </td>
                          <td className="border border-slate-300 p-2 text-right">
                            {item.quantity}
                          </td>
                          <td className="border border-slate-300 p-2 text-right">
                            {money(item.price)}
                          </td>
                          <td className="border border-slate-300 p-2 text-right">
                            {money(
                              (Math.round(Number(item.price) * 100) *
                                item.quantity) /
                                100,
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {order.items.length === 0 && (
                    <p className="py-3 text-sm">
                      Este pedido no tiene productos registrados.
                    </p>
                  )}
                </section>
                <div className="order-totals ml-auto max-w-sm space-y-1 text-sm">
                  <p className="flex justify-between gap-6">
                    <span>Subtotal de productos</span>
                    <strong>{money(subtotal)}</strong>
                  </p>
                  {adjustment !== 0 && (
                    <p className="flex justify-between gap-6">
                      <span>Impuestos, entrega y ajustes</span>
                      <strong>{money(adjustment)}</strong>
                    </p>
                  )}
                  <p className="flex justify-between gap-6 border-t border-slate-900 pt-2 text-lg">
                    <strong>Total del pedido</strong>
                    <strong>{money(details.total)}</strong>
                  </p>
                </div>
                <section className="border-t border-slate-300 pt-3">
                  <h2 className="mb-1 text-sm font-bold uppercase">
                    Indicaciones y notas
                  </h2>
                  <p className="whitespace-pre-wrap break-words text-sm">
                    {details.notes || 'Sin indicaciones adicionales'}
                  </p>
                </section>
              </article>
            );
          })}
        </div>
      </div>
    </div>,
    document.body,
  );
}
