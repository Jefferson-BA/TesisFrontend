export function whatsappLink(
  phone?: string,
  message?: string,
): string | undefined {
  if (!phone) return undefined;
  const digits = phone.replace(/\D/g, '');
  const international = /^9\d{8}$/.test(digits) ? `51${digits}` : digits;
  if (!/^[1-9]\d{8,14}$/.test(international)) return undefined;
  return `https://wa.me/${international}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
}
