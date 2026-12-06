import { isAxiosError } from 'axios';
export function notificationError(error: unknown): string {
  if (isAxiosError(error)) {
    switch (error.response?.status) {
      case 400:
        return 'No se pudo procesar la solicitud. Actualiza las notificaciones e intenta nuevamente.';
      case 401:
        return 'Tu sesión ha vencido. Inicia sesión nuevamente.';
      case 404:
        return 'Esta notificación ya no está disponible. Actualiza el listado.';
      case 503:
        return 'Las notificaciones no están disponibles temporalmente. Intenta más tarde.';
    }
  }
  return 'No se pudieron actualizar las notificaciones. Intenta nuevamente.';
}
