# 📄 Explicativo Técnico de Boston Club (Guía de Contexto Completo)

Este documento contiene la especificación técnica y de negocio más detallada de **Boston Club**, diseñada específicamente para que cualquier Inteligencia Artificial o desarrollador entienda al instante la arquitectura, base de datos, lógica de negocio y flujos críticos de la plataforma.

---

## 🧭 1. Resumen y Propósito del Sistema

**Boston Club** es una plataforma premium de fidelización de clientes para un club nocturno (boliche). Sus pilares de valor son:
1.  **Fidelización Automática:** Clientes acumulan puntos por consumo (vía POSnet de Mercado Pago) o asistencia (Check-ins en mesas).
2.  **Sistema de Rangos:** Los clientes suben de rango (Bronce ➔ Oro ➔ Platino ➔ Diamante ➔ Súper VIP) desbloqueando beneficios exclusivos que se visualizan en una Tarjeta Digital dinámica.
3.  **Prevención de Fraude:** Implementa tokens dinámicos de corta duración (TOTP/Redis) para evitar que se compartan capturas de pantalla de códigos QR.
4.  **Validación Inteligente:** Lector para el personal (Staff) que valida canjes en tiempo real y alerta si se requiere verificar DNI físico para consumos de mayores de 18 años.

---

## 📂 2. Estructura de Directorios

El proyecto se estructura como un monorepo administrado con Docker Compose:

```
BOSTON CLUB (Raíz)
├── docker-compose.yml       # Orquestador de contenedores (Postgres, Redis, Express, Workers, Next.js)
├── Caddyfile                 # Configuración de proxy inverso, HTTPS y ruteo a uploads/api/frontend
├── .env / .env.example       # Variables de entorno compartidas
├── backend/                  # REST API en Express + TypeScript
│   ├── prisma/               # Esquema de base de datos y migraciones
│   └── src/
│       ├── controllers/      # Controladores de endpoints REST
│       ├── middlewares/      # Validaciones y guards (auth, rateLimit)
│       ├── routes/           # Definición de rutas API
│       ├── services/         # Servicios de negocio (User, Push, Email, Storage, FeatureFlags)
│       ├── utils/            # Utilidades compartidas (logger, prisma client)
│       ├── workers/          # Procesos de BullMQ en Redis (ej. push.worker.ts)
│       ├── cron.ts           # Definición de tareas periódicas (node-cron)
│       ├── scheduler.ts      # Proceso que ejecuta el Cron
│       ├── worker.ts         # Proceso que levanta el Worker de BullMQ
│       └── index.ts          # Servidor Express API
├── frontend/                 # PWA Web App en Next.js (Admin & Pre-Launch Dashboard)
│   └── src/
│       ├── app/              # Enrutado App Router (admin/, (client)/dashboard, etc.)
│       ├── components/       # Componentes reusables (DigitalCard, PWAInstallButton)
│       └── lib/              # API Client (apiFetch)
└── mobile/                   # App Nativa en React Native + Expo
    ├── app/                  # Expo Router (forgot-password, login, tabs, scanners)
    ├── components/           # Componentes nativos y layouts de dashboards temáticos
    ├── contexts/             # ThemeContext con carga reactiva de Feature Flags
    ├── lib/                  # Cliente API con caché offline-first y AsyncStorage
    └── themes/               # Estilos y variables de color de temas (default, halloween, etc.)
```

---

## 🗄️ 3. Modelo de Base de Datos (`schema.prisma`)

El esquema de base de datos está construido en PostgreSQL y se gestiona mediante Prisma ORM:

```mermaid
erDiagram
    User ||--o{ PointHistory : "has"
    User ||--o{ Visit : "has"
    User ||--o{ PosTransaction : "has"
    User ||--o{ Redemption : "requests"
    User ||--o{ Redemption : "scans (as staff)"
    User ||--o{ Notification : "receives"
    User ||--o{ User : "referred by / refers"
    Reward ||--o{ Redemption : "linked to"
    Event ||--o{ Redemption : "linked to"
    VipBenefit ||--o{ Redemption : "linked to"
```

### Tabla `User`
Almacena las credenciales de clientes, staff y administradores, además del progreso de su membresía y datos de referidos.
*   `id` (String, UUID, PK): Identificador único.
*   `dni` (String, Unique): Documento de identidad (limpiado en registro para solo números, máx. 8).
*   `firstName` / `lastName` (String): Nombres y apellidos.
*   `email` (String, Unique): Correo electrónico (forzado a minúsculas).
*   `passwordHash` (String): Contraseña cifrada con bcrypt.
*   `whatsapp` (String, Nullable): Teléfono móvil del usuario (requerido para registrarse).
*   `birthDate` (DateTime, Nullable): Fecha de nacimiento (requerida para validar la mayoría de edad).
*   `role` (String, Default: `"CUSTOMER"`): Roles: `"CUSTOMER"`, `"STAFF"`, `"ADMIN"`.
*   `points` (Int, Default: `0`): Puntos actuales acumulados.
*   `membershipLevel` (String, Default: `"BRONZE"`): Nivel de membresía (`"BRONZE"`, `"ORO"`, `"PLATINO"`, `"DIAMANTE"`, `"SÚPER VIP"`).
*   `isBlocked` (Boolean, Default: `false`): Determina si la cuenta tiene el acceso suspendido.
*   `isEmailVerified` (Boolean, Default: `false`): Estado de la verificación de correo electrónico.
*   `verificationCode` / `verificationCodeExpires` (String/DateTime): Código temporal de 6 dígitos y expiración para verificar la cuenta.
*   `resetCode` / `resetCodeExpires` (String/DateTime): Código temporal de 6 dígitos para restablecer contraseña.
*   `expoPushToken` (String, Nullable): Token para envío de notificaciones push nativas mediante Expo.
*   `streak` (Int, Default: `0`): Racha de visitas consecutivas (semanal).
*   `lastStreakDate` (DateTime, Nullable): Fecha del último check-in elegible para racha.
*   `referralCode` (String, Unique): Código de referidos único auto-generado (ej: `BST-K3X9`).
*   `referredById` (String, Nullable): ID del usuario patrocinador.

### Tabla `PointHistory`
Auditoría de todos los movimientos de puntos de un usuario (positivos por compras/asistencia y negativos por canjes).
*   `id` (String, UUID, PK): ID único del registro.
*   `userId` (String, FK): Relación con `User.id`.
*   `pointsGained` (Int): Puntos sumados o restados.
*   `source` (String): Origen del movimiento (`"DAILY_CHECKIN"`, `"COMPRA_POSNET"`, `"ADMIN"`, `"REFERIDO"`, `"BIRTHDAY"`, etc.).
*   `description` (String, Nullable): Descripción legible del movimiento de puntos.
*   `createdAt` (DateTime): Marca de tiempo del registro.
*   *Índices:* Indexado por `userId` para búsquedas rápidas en el historial.

### Tabla `Reward`
Premios físicos disponibles en el club.
*   `id` (String, UUID, PK): ID único.
*   `name` / `description` (String): Título y descripción del premio.
*   `pointsRequired` (Int): Costo en puntos para el canje.
*   `type` (String, Default: `"BEBIDA"`): Tipo de recompensa (bebidas, entradas, vip).
*   `imageUrl` (String, Nullable): URL de la imagen del premio en R2.
*   `isActive` (Boolean, Default: `true`): Permite desactivar premios temporalmente (Soft Delete).
*   `isAdultOnly` (Boolean, Default: `false`): Si es verdadero, restringe el canje a menores de 18 años.
*   `order` (Int): Orden de prioridad en el listado.

### Tabla `Redemption`
Registra el estado del canje de un premio (`Reward`), beneficio de evento (`Event`) o beneficio VIP (`VipBenefit`).
*   `id` (String, UUID, PK): ID del canje.
*   `userId` (String, FK): ID del usuario que solicita el canje.
*   `rewardId` / `eventId` / `vipBenefitId` (String, FK, Nullable): Elemento que se está canjeando.
*   `status` (String, Default: `"PENDING"`): Estados: `"PENDING"`, `"COMPLETED"`, `"CANCELLED"`.
*   `qrToken` (String, Unique): Hash aleatorio de 32 bytes asociado al código QR.
*   `expiresAt` (DateTime): Fecha límite de validez (generalmente 15 minutos).
*   `scannedById` (String, Nullable): ID del usuario Staff que validó el código.
*   *Índices:* Indexado por `userId` y `status`.

### Tabla `VipBenefit`
Beneficios recurrentes por tener rangos Oro, Platino, Diamante o Súper VIP.
*   `id` (String, UUID, PK): ID del beneficio.
*   `level` (String): Nivel requerido (`"ORO"`, `"PLATINO"`, `"DIAMANTE"`, `"SÚPER VIP"`).
*   `title` / `description` (String): Nombre y detalles.
*   `redemptionPolicy` (String, Default: `"ONCE_PER_NIGHT"`): Reglas de uso: `"ONCE_TOTAL"`, `"ONCE_PER_NIGHT"`, `"UNLIMITED"`.

### Tabla `Event`
Eventos, banners del carrusel o popups informativos de la aplicación.
*   `id` (String, UUID, PK): ID único.
*   `title` / `description` / `details` / `location` (String): Contenidos de texto.
*   `eventDate` (DateTime): Fecha del evento.
*   `imageUrl` / `videoUrl` / `mediaType` (String): Archivo de portada y tipo (`"IMAGE"` o `"VIDEO"`).
*   `type` (String, Default: `"EVENT"`): Tipos: `"EVENT"` (evento cartelera), `"BANNER"` (carrusel de inicio), `"POPUP"` (modal de inicio).
*   `buttonText` / `externalLink` (String): Botón de llamada a la acción y link externo.
*   `isActive` / `isAdultOnly` (Boolean): Visibilidad y control de edad.
*   `isRedeemable` (Boolean, Default: `false`): Determina si el evento funciona como una promoción canjeable en barra.
*   `redemptionPolicy` (String, Default: `"ONCE_TOTAL"`): Política de canje si es promocional.
*   `benefitType` / `benefitValue` (String, Nullable): Tipo de beneficio (`PERCENTAGE`, `FREE`, `TWO_FOR_ONE`) y su valor (ej: `"10"`, `"Bebida Gratis"`).
*   `linkedEventId` (String, Nullable): ID de un evento relacionado.

### Tabla `ClubSettings` (Singleton)
Configuraciones generales de la app. Solo existe un registro con id `"singleton"`.
*   `id` (String, PK, Default: `"singleton"`).
*   `vipThreshold` / `goldThreshold` / `platinumThreshold` / `diamondThreshold` / `superVipThreshold` (Int): Umbrales de puntos requeridos para subir de nivel.
*   `checkinPoints` (Int): Puntos otorgados por check-in en mesa.
*   `referralRewardReferrer` / `referralRewardReferee` (Int): Puntos otorgados por invitar amigos (patrocinador y referido).
*   `birthdayPoints` (Int): Puntos otorgados en el cumpleaños.
*   `pointsPerPeso` (Float, Default: `1.0`): Tasa de conversión de dinero a puntos en Mercado Pago (ej: 1 peso = 1.0 punto).
*   `mpAccessToken` / `mpPublicKey` (String, Nullable): Credenciales configurables para la integración de cobros.
*   `isEventDay` / `eventCheckinPoints` (Boolean/Int): Check-in especial para días de evento.

---

## ⚙️ 4. Flujos Críticos de Lógica de Negocio

### A. Sistema de Acreditación de Puntos y Rachas (Streaks)
Toda acreditación de puntos debe invocarse mediante la función `awardPointsToUser` dentro de una transacción Prisma ([user.service.ts](file:///d:/Proyectos%20de%20Software/BOSTON%20CLUB/backend/src/services/user.service.ts)) para asegurar la consistencia del balance:

1.  **Cálculo de Racha Semanal:** Solo aplica si la fuente es `"DAILY_CHECKIN"`.
    *   Compara la fecha actual con `lastStreakDate` (utilizando la zona horaria de Argentina `America/Argentina/Buenos_Aires`).
    *   **Menos de 4 días:** Mantiene la racha actual pero no la incrementa (para evitar subir la racha asistiendo el mismo fin de semana).
    *   **Entre 4 y 14 días:** El cliente regresó el fin de semana siguiente. Se incrementa la racha: `newStreak = streak + 1`.
    *   **Más de 14 días:** El cliente tardó demasiado en volver. La racha se restablece a `1`.
2.  **Multiplicadores por Racha:**
    *   Racha de 1 a 3: Multiplicador `x1.0`.
    *   Racha de 4 a 6: Multiplicador `x1.5`.
    *   Racha $\ge 7$: Multiplicador `x2.0`.
3.  **Multiplicadores por Happy Hour:** Si el feature flag `enable_happy_hour` está activo en el servidor y la fuente de puntos es `"COMPRA_POSNET"`, se multiplica la bonificación de puntos final por `2`.
4.  **Cálculo de Membresía:** Se compara el nuevo total de puntos con los umbrales de `ClubSettings`. Si el usuario asciende de nivel, se actualiza el campo `membershipLevel` y se encola una notificación push nativa (`sendLevelUpPush`) a través del Worker de Redis de forma asíncrona.

---

### B. Integración con POSnet de Mercado Pago (Webhooks & Polling)
Este flujo mapea transacciones físicas de cajas del bar en puntos reales de la app:

```
[Cliente]                    [Backend API]                    [Mercado Pago]
   │                               │                                 │
   │─── Scans POSnet QR ──────────>│                                 │
   │    Extracts 'orderId'         │                                 │
   │                               │                                 │
   │─── /payments/track-pos ──────>│                                 │
   │    Binds orderId <-> userId   │                                 │
   │    Status: PENDING            │                                 │
   │                               │                                 │
   │─── Pays at terminal ──────────┼────────────────────────────────>│
   │                               │                                 │
   │                               │<── Approved Webhook /webhook ───│
   │                               │    Validates Signature HMAC     │
   │                               │                                 │
   │                               │─── Process points ──────────────│
   │                               │    Calculates pointsPerPeso     │
   │                               │    Updates User Points           │
   │                               │    Status: SUCCESS              │
   │                               │                                 │
   │<── Polls /status/:orderId ────│                                 │
   │    Receives points details    │                                 │
```

*   **Webhook Signature:** Si `MP_WEBHOOK_SECRET` está configurado en el entorno, el servidor valida el header `x-signature` y realiza una comparación HMAC-SHA256 del string `id:{dataId};request-id:{xRequestId};ts:{ts};` contra la firma del header para evitar llamadas fraudulentas.
*   **Mecanismo Fallback Temporal:** Si Mercado Pago procesa el pago pero no envía el `orderId` coincidente dentro de la metadata o referencias estándar, el webhook busca en la base de datos transacciones `PENDING` creadas en los últimos **120 segundos**. Si hay candidatos, vincula y acredita el pago a la última cuenta activa que escaneó en esa caja.

---

### C. Canjes Seguros con Anti-Fraude de Captura de Pantalla
Para evitar que un cliente comparta una captura de pantalla de un código QR y múltiples personas consuman el mismo premio:

1.  **Generación del QR:**
    *   El cliente solicita el canje de un premio (`Reward`), beneficio VIP (`VipBenefit`) o promo (`Event`).
    *   El backend genera un `qrToken` único (32 bytes aleatorios) y establece un estado `PENDING` con fecha de expiración en 15 minutos.
2.  **TOTP Dinámico (Frente Móvil):**
    *   La app del cliente renderiza un QR que concatena `qrToken` y la marca de tiempo actual del teléfono (`qrToken|timestamp`).
    *   El QR en la app se actualiza automáticamente cada pocos segundos.
3.  **Confirmación en Caja (Staff Scanner):**
    *   El personal escanea el QR.
    *   El lector del personal divide la cadena en token y timestamp.
    *   **Verificación Temporal:** Si la diferencia entre `Date.now()` y el `timestamp` del QR es mayor a **60 segundos**, el escáner rechaza el canje con el mensaje: *"El código QR ha expirado (Anti-Fraude). Pídale al cliente que le muestre el QR actual de su pantalla"*.
    *   Si es válido en tiempo, realiza una transacción en la base de datos: descuenta los puntos (si es un premio de puntos), registra el historial de movimientos de puntos y marca el estado de la redención como `COMPLETED`.
    *   **Alerta de Control de Edad:** Si el premio es `isAdultOnly` y el usuario tiene menos de 25 años en base a su `birthDate`, el backend devuelve `requiresIdCheck: true`, obligando al personal de barra a verificar el DNI físico antes de entregar la bebida.

---

### D. Sistema de Carnet Digital (Digital Membership Card)
Permite al staff identificar a un cliente y acreditarle puntos directamente en caja ingresando el monto manualmente:

1.  **Generación:** El cliente genera un token temporal de 8 letras legibles y aleatorias en la app.
2.  **Redis TTL:** El backend registra en Redis la llave `member_qr:<TOKEN>` apuntando al `userId` con una expiración (TTL) estricta de **60 segundos**.
3.  **Verificación y Acreditación:** El staff digita o escanea el código corto. El servidor valida la llave en Redis, obtiene el `userId`, aplica la tasa de puntos y elimina el token de Redis para prevenir reuso.

---

## 🚦 5. Feature Flags (Banderas de Características)

Las Feature Flags permiten alterar el comportamiento de la app en tiempo real sin desplegar nuevo código.

### Caché de Feature Flags
*   Para no sobrecargar la base de datos de PostgreSQL en cada petición, el servicio `isFeatureEnabled` ([featureFlag.service.ts](file:///d:/Proyectos%20de%20Software/BOSTON%20CLUB/backend/src/services/featureFlag.service.ts)) guarda la bandera en Redis bajo la llave `feature_flag:<FLAG_NAME>` con un tiempo de expiración de **60 segundos**.
*   Cada actualización o borrado de bandera a través del panel de administración limpia la llave en Redis de forma inmediata (`clearFlagCache`).

### Banderas Críticas Registradas
1.  `maintenance_mode` (Boolean): Si está activa, la app móvil y web entran en una pantalla de bloqueo de mantenimiento bloqueando todo flujo de llamadas.
2.  `enable_happy_hour` (Boolean): Duplica la acumulación de puntos por compras POSNET (`COMPRA_POSNET`).
3.  `theme_halloween` / `theme_argentina` / `theme_christmas` (Boolean): Activan temas personalizados que modifican la paleta de colores y componentes visuales en Next.js y React Native de forma dinámica.

---

## 💻 6. Infraestructura y Despliegue

El monorepo cuenta con servicios divididos en Docker Compose:
*   **db:** PostgreSQL v15.
*   **redis:** Almacén de colas para BullMQ y caché de Feature Flags / Carnet Digital.
*   **caddy:** Servidor perimetral HTTPS.
*   **backend:** Levanta el servidor principal en el puerto `8080` de Express.
*   **worker:** Ejecuta el comando `npm run start:worker` ([worker.ts](file:///d:/Proyectos%20de%20Software/BOSTON%20CLUB/backend/src/worker.ts)) para procesar colas de envío de notificaciones push de Expo sin bloquear las respuestas del backend.
*   **scheduler:** Ejecuta `npm run start:scheduler` ([scheduler.ts](file:///d:/Proyectos%20de%20Software/BOSTON%20CLUB/backend/src/scheduler.ts)) que inicializa `node-cron` para procesos periódicos en segundo plano (alertas a las 10:00 AM ARG de cumpleaños y tareas de eventos).
*   **frontend:** Levanta el servidor Next.js de producción en el puerto `3000`.

---

## 🌐 7. Variables de Entorno Requeridas (.env)

El archivo `.env` en la raíz debe contener los siguientes secretos obligatorios:

```bash
# Base de Datos
DATABASE_URL="postgresql://postgres:password@db:5432/bostonclub?schema=public"

# Seguridad
JWT_SECRET="un_hash_seguro_para_firmar_tokens"

# Mercado Pago
MP_PUBLIC_KEY="APP_USR-..."
MP_ACCESS_TOKEN="APP_USR-..."
MP_WEBHOOK_SECRET="secret_de_firma_opcional"

# Almacenamiento Cloudflare R2
R2_ACCOUNT_ID="id_de_cuenta_cloudflare"
R2_ACCESS_KEY_ID="llave_de_acceso"
R2_SECRET_ACCESS_KEY="llave_secreta"
R2_BUCKET_NAME="boston-uploads"
R2_PUBLIC_URL="https://pub-..."

# Envío de Emails (SMTP)
SMTP_USER="correo@gmail.com"
SMTP_PASS="contraseña_de_aplicacion_gmail"

# Monitoreo (Opcional)
SENTRY_DSN="https://..."
```

---

*Esta guía documenta el comportamiento de producción de Boston Club. Cualquier adición de código o refactorización posterior debe adherirse a los patrones descritos aquí.*
