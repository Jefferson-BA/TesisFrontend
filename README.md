# DeParraSpitz Frontend

## Conexion con el backend

El proyecto asociado es `C:/Miproyect/backend`. En desarrollo, configurar
`API_URL=http://localhost:3000` en el `.env` de este frontend. El servidor Astro
consulta esa URL; el navegador utiliza `/api/session` y `/api/backend/*`, con el
JWT en una cookie HttpOnly. El chatbot usa el proxy con identidad firmada;
`PUBLIC_ASSET_URL` define el origen de las imagenes relativas.

Puedes iniciar ambos proyectos desde la carpeta del backend:

```powershell
npm.cmd run dev:full
```

El frontend queda en `http://localhost:4321`. Ambos proyectos deben tener sus
dependencias instaladas y el backend necesita su BD configurada. `Ctrl+C` detiene
ambos procesos. Tambien se conservan los comandos individuales `npm.cmd run dev`
en frontend y `npm.cmd run start:dev` en backend.

Desde esta carpeta puedes comprobar la integracion:

```powershell
npm.cmd run test:integration
```

La prueba levanta Astro y los controladores reales de Nest en puertos temporales,
usa los servicios del frontend y verifica sus peticiones por HTTP, cookies,
permisos y DTOs. La persistencia y el pago son simulados y no utiliza la BD de
trabajo. Si el backend esta en otra ubicacion, configurar `BACKEND_PROJECT_DIR`.

Para despliegue, establecer `API_URL` en Vercel con la URL del backend Render,
`PUBLIC_API_URL` con el origen publico de ese mismo backend y `CORS_ORIGINS` en
Render con el origen HTTPS del frontend. El JWT y las claves privadas permanecen
en el backend.

Aplicación de catering y restaurante con Astro 7, React 19 y TypeScript. Incluye catálogo, carrito, reservas, pagos con Culqi, perfil y paneles de administración.

## Requisitos y arranque

- Node.js 22.23.4 o superior dentro de la rama 22, o Node.js 24 o superior.
- npm y el backend NestJS disponible. Para el desarrollo local, el backend está en `C:/Miproyect/backend`.
- Copiar `.env.example` a `.env` y configurar los valores de cada entorno.

```sh
npm ci
npm run dev
```

Frontend: `http://localhost:4321`. El backend utiliza `http://localhost:3000` en desarrollo.

## Variables de entorno

- `API_URL`: dirección del backend que utiliza el servidor Astro. Es privada. En desarrollo admite localhost; en producción debe configurarse. Como compatibilidad temporal también se admite `PUBLIC_API_URL`.
- `PUBLIC_ASSET_URL`: origen públrevisa el proyecto completo y revisa lo que ya esta hecho y lo que faltariaico para resolver las imágenes relativas del catálogo.
- `PUBLIC_API_URL`: origen publico opcional para compatibilidad y recursos. El chatbot utiliza el proxy de Astro y la identidad firmada del visitante.
- `PUBLIC_CULQI_KEY`: llave **pública** de Culqi. Las llaves privadas permanecen exclusivamente en el backend.

No incluir contraseñas, llaves privadas ni secretos en variables con prefijo `PUBLIC_`. En Vercel configurar estas variables antes de compilar y ejecutar el servidor.

## Arquitectura

`src/pages` contiene rutas Astro y endpoints del servidor. Las páginas presentan componentes React desde módulos por dominio:

```text
src/
  api/                  clientes HTTP autenticado y público
  server/               comunicación privada con Nest y cookies
  components/ui/        componentes reutilizables
  components/shared/    proveedores y navegación compartida
  layouts/              layouts Astro y React
  lib/                  errores, URLs de imágenes, caché y estado del cliente
  modules/
    auth/               autenticación y estado único de sesión
    cart/               carrito persistido
    catalog/            productos, categorías y consultas compartidas
    orders/             órdenes y estado del pago
    payments/           un único flujo Culqi y cargador del SDK
    promotions/         contratos, servicios y cálculo de descuentos
    reservations/       contratos, validación y servicios de reservas
    admin/              pantallas de administración
    superadmin/         pantallas y operaciones de superadministración
    user/               pantallas públicas y del cliente
  pages/api/session.ts  inicio, consulta y cierre de sesión
  pages/api/backend/    proxy restringido hacia Nest
  middleware.ts         autorización de páginas con sesión verificada
```

Las pantallas públicas y administrativas comparten los dominios; el carrito y el catálogo no dependen de módulos administrativos. El modal de promociones y la vista de impresión de cocina están separados de sus pantallas principales.

## Sesión y autorización

1. El navegador envía las credenciales a `POST /api/session`.
2. Astro consulta `POST /auth/login` de Nest y valida su respuesta.
3. El JWT permanece en una cookie `HttpOnly`, `SameSite=Lax` y `Secure` bajo HTTPS. No se devuelve al navegador como JSON ni se guarda en localStorage.
4. Las llamadas autenticadas pasan por `/api/backend/*`; Astro añade el encabezado Bearer desde la cookie.
5. El middleware verifica `GET /auth/profile` antes de abrir páginas privadas. Las cookies `user-role` y los roles guardados en el navegador no conceden acceso.
6. `DELETE /api/session` elimina la cookie. Después se limpian usuario, caché y carrito. Si falla la petición de cierre, la UI informa el error.

Nest conserva la validación de JWT, cuenta activa y roles en cada endpoint. El vencimiento efectivo lo determina el JWT, aunque la cookie tenga una duración máxima de siete días. El cierre llama a POST /auth/logout y Nest persiste la revocacion del JWT. Si falla la confirmacion, se permite reintentar sin informar un cierre exitoso.

Las mutaciones del proxy y de sesión verifican el origen de la petición. Las respuestas privadas llevan `Cache-Control: no-store`. Una caída temporal del backend no se confunde con un cierre de sesión.

Tras migrar desde la versión anterior, se requiere iniciar sesión nuevamente. Las claves heredadas `auth-storage`, `token` y `user` se eliminan al consultar la sesión. El carrito de un visitante se conserva al iniciar sesión.

## Reservas y pagos

- El wizard valida contacto, catálogo, fecha en horario de Lima, hora, dirección, invitados y consentimientos antes del envío.
- Nombre, correo, teléfono, tipo de evento y método preferido se conservan como un resumen en `additionalNotes`, porque el DTO actual de Nest no tiene columnas de contacto independientes. No se envían campos desconocidos ni valores de relleno.
- El checkout directo exige dirección y ciudad y utiliza `paymentMethod: card`, según el enum del backend.
- El importe enviado a Culqi proviene de `order.totalAmount`, calculado por Nest. El pago de reservas no utiliza el parámetro `amount` de la URL.
- Ambos flujos usan el mismo componente de pago. Ante una respuesta incierta, se consulta `/orders/:id/payment-status`; un evento del SDK por sí solo no confirma un cobro.
- Las denegaciones explícitas de Culqi se registran como intentos fallidos, incluso si la pasarela devuelve HTTP 200. Una tarjeta que devuelve `authentication_required` exige el flujo de autenticación 3DS; la interfaz todavía no integra ese desafío. Ese caso se informa con un mensaje específico y no como un fallo temporal 503. La conciliación también recupera intentos antiguos que quedaron pendientes por esa denegación.
- El servidor vuelve a comprobar el importe, la propiedad de la orden y su estado. Las pruebas automatizadas no realizan cobros reales.

## Estado y consultas

Zustand mantiene el usuario en memoria y el carrito persistido. React Query comparte una caché por navegador entre islas React y crea una caché independiente durante SSR. Al cambiar o cerrar la sesión se limpia la caché privada. El dashboard es una única isla React y no modifica tarjetas mediante IDs del DOM.

Los servicios normalizan las respuestas. El catálogo recorre todas las páginas del endpoint de productos. Los errores se muestran separados de los estados vacíos, con reintento donde corresponde. Los descuentos se recalculan incluso cuando la lista de promociones activas está vacía.

## Validación y mantenimiento

```sh
npm run check          # tipos y plantillas Astro
npm run lint           # hooks, tipos y código sin variables sin usar
npm test               # regresiones sin backend ni pasarela reales
npm run build          # compilación con adaptador Vercel
npm run validate       # las cuatro comprobaciones anteriores
npm run format:check   # formato de código
npm audit              # dependencias y avisos publicados
```

`package-lock.json` debe permanecer versionado y se instala con `npm ci`. Las versiones transitivas de `glob`, `minimatch` y `path-to-regexp` se fijan mediante overrides a ramas corregidas; al actualizar Vercel o el tooling hay que revisar si siguen siendo necesarios. Las utilidades CSS de shadcn están en `src/styles/ui-variants.css`, con su licencia, sin instalar el CLI completo en producción.

Se rechaza `any` explícito mediante ESLint. Los datos externos se modelan con tipos de dominio y los errores se reciben como `unknown`.

## Correcciones de la revisión del 3 de noviembre de 2026

1. Autorización: verificación de sesión real en lugar de confiar en una cookie de rol.
2. Sesión: una sola fuente de usuario y cierre consistente en las dos áreas.
3. Promociones: restauración de precios y etiquetas al agotarse las promociones activas.
4. Dependencias: versiones compatibles, lockfile y actualización de Astro e integraciones.
5. Login: validación de respuesta y eliminación de logs que exponían el token.
6. Reservas: validación por pasos y conservación de contacto sin incumplir el DTO.
7. Entorno: URLs configurables e imágenes resueltas desde un helper compartido.
8. Errores: fallos diferenciados de resultados vacíos y opciones de reintento.
9. Módulos: dominios compartidos separados de las pantallas administrativas.
10. Responsabilidades: modal de promociones, impresión de cocina y pasarela separados.
11. Tipos y datos: eliminación de `any`, servicios tipados y caché compartida.
12. Calidad: lint, comprobación de tipos, pruebas de regresión, formato y documentación.

En el backend se amplió únicamente el perfil autenticado para devolver campos públicos actuales (nombre, correo, rol, teléfono y dirección) y se añadieron pruebas de esa respuesta. Se conservaron los cambios previos existentes en ese repositorio. No se ejecutaron migraciones, semillas ni modificaciones de datos como parte de esta revisión.

La migración de dependencias siguió las [guías oficiales de Astro 6](https://docs.astro.build/en/guides/upgrade-to/v6/) y [Astro 7](https://docs.astro.build/en/guides/upgrade-to/v7/).


## Correcciones verificadas en union — 27 de noviembre de 2026

- Promociones: se eligen por producto, categoría y alcance general, con desempate por ID como en Nest. Los descuentos por cantidad ya no se anuncian como un 2x1.
- Carrito: se retiró el cargo fijo de servicio del 10% que no correspondía al backend. Se muestra una estimación de productos y se informa que los cargos definitivos los confirma el servidor antes del pago.
- Reservas: solo se ofrecen transiciones permitidas; un pago no se puede marcar manualmente. El estado visual se actualiza después de la confirmación del servidor. Los errores de carga permiten reintentar.
- El antiguo botón de edición, que simulaba guardar sin enviar datos, ahora abre el resumen de la reserva. La edición de dirección, hora y notas requiere ampliar el DTO del backend y no se presenta como una función terminada.
- Fechas: el día del evento se conserva al mostrarlo en el perfil y en la administración, sin desplazarse al día anterior en Lima.
- Tema: los ajustes administrativos utilizan el mismo store persistido que la navegación.
- Mantenimiento: el dashboard distingue un estado desconocido de una plataforma operativa.
- Checkout y wizard: esperan la carga de promociones y catálogo antes de continuar. Los fallos al cargar productos no se confunden con un catálogo vacío.
- Se añadieron regresiones y se verificó `npm run validate`. La incorporación del workflow de GitHub Actions queda pendiente: GitHub rechazó su publicación porque el token configurado no dispone del permiso `workflow`. Las correcciones se publican sin ese archivo.

El informe `REVISION-2026-11-04.md` es histórico: algunos hallazgos ya cambiaron. Por ejemplo, el backend actual ya dispone de `GET /orders/admin` y el panel de cocina lo utiliza. En esta intervención se revisó ese contrato sin modificar ni publicar el repositorio del backend.

Siguen pendientes la integración completa de 3DS y las mejoras financieras descritas en aquel informe. Las validaciones automáticas no realizan cobros, no ejecutan migraciones y no prueban el despliegue remoto ni sustituyen una prueba de aceptación con Culqi y PostgreSQL de pruebas.


## Integración de cotizaciones y recuperación de compras

El frontend de esta versión requiere el backend que implementa `POST /products/quote`.
El carrito y el resumen de reserva muestran subtotal, impuestos, delivery, mínimo y total recibidos de Nest. La cotización no crea registros ni congela precios: al crear la orden o reserva el backend valida otra vez utilizando la misma función de cálculo. No se envían precios ni cargos desde el navegador.

Las compras directas aparecen en el perfil. Las órdenes pendientes se pueden reabrir mediante `/checkout?orderId=ID`; Nest comprueba que pertenezcan al usuario. Crear una orden conserva su ID en la URL para recuperarla tras una recarga. Antes de cobrar, la pasarela consulta el estado del intento ya existente. El carrito de una compra diferente no se vacía al terminar una orden recuperada.

La prueba `npm run test:integration` inicia puertos temporales, el proxy Astro y controladores Nest reales de ambos repositorios. Valida sesión, catálogo, cotización, reservas, aprobación, órdenes, permisos y archivo. Su persistencia es en memoria y el resultado del pago es simulado: no valida PostgreSQL ni la conexión real a Culqi. Se detienen los procesos creados por la prueba al terminar.

Verificación de esta entrega: pruebas unitarias de ambos proyectos, HTTP de Nest y contratos Astro–Nest; compilaciones y análisis de tipos/lint. 3DS, conciliación de reembolsos y pruebas de aceptación con servicios externos continúan fuera de esta entrega.


## Comprobación de rutas y enlaces

`npm run check:connections` contrasta estáticamente las llamadas HTTP del frontend con los decoradores de rutas de Nest del repositorio asociado. También revisa enlaces internos literales contra páginas Astro y recursos públicos. Se ejecuta antes de `npm run test:integration`; requiere ambos repositorios o `BACKEND_PROJECT_DIR`. No sustituye probar enlaces construidos desde datos ni garantiza disponibilidad de proveedores externos.

Los contactos públicos se consultan en `GET /settings/public`. Configurar `SUPPORT_PHONE`, `SUPPORT_EMAIL` y `SUPPORT_ADDRESS` en el backend; los valores existentes en la configuración de base de datos tienen prioridad. Cuando no hay datos válidos, no se generan destinos de contacto ficticios. WhatsApp normaliza teléfonos móviles peruanos al prefijo 51. Los enlaces de términos y privacidad abren los documentos de la aplicación. Las imágenes sin contenido utilizan un recurso SVG local.

Culqi, OpenRouter y las fotografías externas mantienen sus URLs de proveedor: son integraciones y recursos externos deliberados. Las URLs de API y archivos del despliegue siguen configurándose con las variables de entorno documentadas.

## Redirecciones e integracion

Las rutas privadas conservan pagina y parametros mediante `/login?next=...`.
Tras iniciar sesion se permiten unicamente paginas internas compatibles con el rol;
no se aceptan dominios externos, endpoints API ni destinos de autenticacion.
Las respuestas de limite de solicitudes conservan el encabezado `Retry-After`.

Los scripts `check-connections.mjs` y `test-backend-integration.mjs` detectan
`C:/Miproyect/backend` y tambien la ubicacion anidada anterior. La prueba de
integracion usa puertos temporales, controladores reales y persistencia/pagos
simulados. No modifica la base Neon ni genera cargos reales.

El proxy mantiene una lista explicita de rutas y metodos en `src/server/proxy-policy.ts`.
Las operaciones privadas requieren cookie de sesion y las escrituras verifican
el origen. Nest vuelve a comprobar JWT, rol y pertenencia del pedido o reserva.
Las solicitudes al proxy se limitan a 256 KiB y las de login a 16 KiB, incluso
sin Content-Length. `check:connections` comprueba tambien esta politica para
detectar llamadas del frontend bloqueadas accidentalmente.

## Chatbot y cierre de sesion

El chatbot ahora usa `/api/backend/chatbot/ask`. Astro crea una identidad por
visitante en cookie HttpOnly y la firma; Nest aplica su limite a esa identidad en
vez de compartirlo entre todas las personas de la IP de Astro. Configurar
`CHATBOT_PROXY_SECRET` privada con el mismo valor en Astro y Nest. La clave ya
esta configurada en los .env locales; debe configurarse tambien en Vercel/Render.

DELETE /api/session primero llama a POST /auth/logout de Nest y solo elimina la
cookie al confirmar revocacion o si Nest responde que ya era invalida. La prueba
conjunta verifica el rechazo de una copia de la cookie despues del cierre.
La eliminacion de cuentas exige confirmar la contrasena de superadmin en un modal
y no permite eliminar la propia cuenta.


## Campanita de notificaciones

El módulo `src/modules/notifications` separa contrato validado con Zod, servicio
HTTP, consultas de React Query y panel accesible con Radix. La campanita aparece
con sesión iniciada en la navegación pública y administrativa. Usa únicamente
el proxy autenticado `/api/backend/notifications`; no guarda JWT, lectura ni
contador en localStorage.

El contador se consulta cada 60 segundos mientras la pestaña está visible.
El listado se carga al abrir el panel, admite el cursor opaco del servidor y
elimina IDs duplicados entre páginas. Ambos se refrescan al recuperar el foco;
las consultas pendientes y temporizadores se retiran al desmontar o cerrar
sesión. Las lecturas usan la respuesta del servidor y vuelven a consultar el
contador, sin asumir cero al marcar todas.

Los avisos de reserva abren `/user/profile?reservationId=ID#mis-reservas` y el
modal existente, únicamente si la reserva pertenece al historial consultado del
usuario. Si ya no está en ese historial disponible, se muestra un aviso sin
consultar datos de otra cuenta. El endpoint actual de historial limita a 100
reservas. Bienvenida y recordatorio llevan al perfil. Tras guardar el perfil se
invalidan listado y contador para retirar el recordatorio resuelto. La completitud
del perfil y las aceptaciones legales se mantienen como estados separados.

El contrato de servidor está en `../backend/docs/notifications.md`. La migración
backend `1796660000000-Notifications` debe estar aplicada en producción antes de
habilitar estas rutas; este frontend no ejecuta migraciones. Las pruebas de la
campanita simulan respuestas HTTP y cubren errores, lectura, paginación, foco,
actualización periódica, cambios de cuenta y cierre de sesión.


## Plantilla del chatbot en Superadmin

En `/superadmin/chatbot`, la sección de chatbot usa exclusivamente
`GET/PATCH /superadmin/config/chatbot`. Permite configurar activación, proveedor,
modelo, catálogo y límite de 64 a 4096 tokens. El guardado es
parcial y exige confirmación de contraseña. Las claves IA heredadas se excluyen
del formulario genérico, incluso si proceden de una caché antigua.

El campo de token nuevo siempre inicia vacío. `hasApiKey` indica que existe uno
guardado; omitir `apiKey` lo conserva. Cambiar proveedor exige un token y modelo
nuevos; eliminarlo envía `enabled:false` y `removeApiKey:true`. Token introducido y
contraseña solo viven en los controles de edición, se limpian al guardar y no se
incluyen en cachés de mutaciones, localStorage ni logs. La disponibilidad mostrada
es estructural: no certifica la validez remota del token, el saldo o los permisos
del modelo.

El widget consulta únicamente `/chatbot/status`; se oculta si devuelve false o
falla la consulta, sin reintentos automáticos. Las preguntas mantienen
`POST /chatbot/ask` con `{ message }`, respuesta `{ reply }` y la firma HMAC de
Astro. Conservar `CHATBOT_PROXY_SECRET` privado e idéntico en ambos servidores;
no es el token del proveedor IA. Guardar token y modelo para cada entorno desde
su propio panel. El contrato y la migración de backend se describen en
`../backend/docs/chatbot-template.md`; el frontend no ejecuta migraciones ni
llamadas de prueba facturables a los proveedores.

La sección Chatbot tiene acceso propio en el menú lateral de Superadmin y un
atajo en el dashboard. Las instrucciones del asistente se administran directamente
en el backend: el frontend no las muestra, no las conserva en su configuración
validada ni las incluye en los PATCH.
