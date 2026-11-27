/** Las fechas de eventos son días de calendario, no instantes UTC. */
export function formatEventDate(value: string): string {
  const day = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return value;
  const date = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('es-PE', { timeZone: 'UTC' }).format(date);
}
