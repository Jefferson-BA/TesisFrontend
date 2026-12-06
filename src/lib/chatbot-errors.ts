import { isAxiosError } from 'axios';
export function chatbotError(
  error: unknown,
  context: 'admin' | 'public' = 'admin',
): string {
  if (isAxiosError(error)) {
    switch (error.response?.status) {
      case 400:
        return 'Revisa los campos y los requisitos de configuración antes de volver a intentar.';
      case 401:
        return 'Tu sesión ha vencido. Inicia sesión nuevamente.';
      case 403:
        return context === 'admin'
          ? 'No tienes permiso o la contraseña de confirmación es incorrecta.'
          : 'No se pudo autorizar la consulta al asistente. Intenta nuevamente más tarde.';
      case 429: {
        const seconds = Number(error.response.headers?.['retry-after']);
        return Number.isInteger(seconds) && seconds > 0 && seconds <= 3600
          ? `Demasiadas solicitudes. Espera ${seconds} segundos antes de reintentar.`
          : 'Demasiadas solicitudes. Espera antes de reintentar.';
      }
      case 503:
        return 'El chatbot no está disponible temporalmente. Intenta más tarde.';
    }
  }
  return context === 'admin'
    ? 'No se pudo completar la operación del chatbot. Intenta nuevamente.'
    : 'No se pudo conectar con el asistente. Intenta nuevamente más tarde.';
}
