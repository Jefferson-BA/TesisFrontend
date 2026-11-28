import { QueryProvider } from '@/components/shared/QueryProvider';
import { getErrorMessage } from '@/lib/errors';
import { useBasketQuote } from '../hooks/useBasketQuote';
function QuoteContent({
  items,
}: {
  items: { id: string; quantity: number }[];
}) {
  const quote = useBasketQuote(items);
  if (!items.length) return null;
  if (quote.isPending)
    return <p role="status">Calculando el total con el servidor...</p>;
  if (quote.isError)
    return (
      <div role="alert" className="text-sm text-destructive">
        {getErrorMessage(quote.error, 'No se pudo calcular el total.')}{' '}
        <button className="underline" onClick={() => void quote.refetch()}>
          Reintentar cotización
        </button>
      </div>
    );
  const data = quote.data;
  return (
    <div className="space-y-2 text-sm" aria-label="Cotización del servidor">
      <div className="flex justify-between">
        <span>Subtotal confirmado</span>
        <span>S/ {data.subtotal.toFixed(2)}</span>
      </div>
      <div className="flex justify-between">
        <span>Impuestos</span>
        <span>S/ {data.tax.toFixed(2)}</span>
      </div>
      <div className="flex justify-between">
        <span>Delivery</span>
        <span>S/ {data.delivery.toFixed(2)}</span>
      </div>
      <div className="flex justify-between font-bold text-ember">
        <span>Total cotizado</span>
        <span>S/ {data.total.toFixed(2)}</span>
      </div>
      {!data.meetsMinimum && (
        <p role="alert" className="text-destructive">
          El subtotal mínimo es S/ {data.minimum.toFixed(2)}.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        La disponibilidad y los precios se verifican nuevamente al confirmar.
      </p>
    </div>
  );
}
export function BasketQuotePanel(props: {
  items: { id: string; quantity: number }[];
}) {
  return (
    <QueryProvider>
      <QuoteContent {...props} />
    </QueryProvider>
  );
}
