# rescaPET 🐾

> Plataforma colaborativa de rescate de animales callejeros. *Crowdsourcing* en tiempo real: cuando alguien detecta un animal en la calle, la comunidad lo ve, comparte y se moviliza — todos saben en vivo si ya está rescatado o si alguien va por él.

---

## Tabla de contenidos

1. [Visión del producto](#1-visión-del-producto)
2. [Personas y casos de uso](#2-personas-y-casos-de-uso)
3. [Funcionalidades](#3-funcionalidades)
4. [Modelo de estados del caso](#4-modelo-de-estados-del-caso)
5. [Arquitectura](#5-arquitectura)
6. [Stack tecnológico](#6-stack-tecnológico)
7. [Estructura del proyecto (mobile)](#7-estructura-del-proyecto-mobile)
8. [Estado global con Redux Toolkit](#8-estado-global-con-redux-toolkit)
9. [API REST · Endpoints](#9-api-rest--endpoints)
10. [WebSockets · Eventos en vivo](#10-websockets--eventos-en-vivo)
11. [Modelos de datos](#11-modelos-de-datos)
12. [Notificaciones push](#12-notificaciones-push)
13. [Gamificación](#13-gamificación)
14. [Seguridad y privacidad](#14-seguridad-y-privacidad)
15. [Roadmap](#15-roadmap)

---

## 1. Visión del producto

**rescaPET** convierte el rescate de animales callejeros en una acción colectiva y trazable. Hoy una persona ve un perro herido, le toma foto, lo sube a su Instagram… y el caso se diluye. Con rescaPET, ese mismo reporte:

- Aparece en el **mapa en vivo** de todos los rescatistas cercanos en segundos.
- Muestra **cuántas personas lo están viendo** y **quiénes ya están en camino** (con ETA).
- Mantiene un **estado público y verificable**: avistado → alguien va → en rescate → rescatado → hogar temporal → adoptado.
- Conecta automáticamente con **veterinarios aliados** y **hogares temporales disponibles**.
- Recompensa al rescatista con **puntos, insignias y reputación**.

**Tagline:** *"Waze para animales callejeros."*

---

## 2. Personas y casos de uso

| Persona | Necesidad principal |
|---|---|
| **Ciudadano ocasional** | Reportar rápido un animal que vio, sin sentirse responsable de rescatarlo solo. |
| **Rescatista activo** | Recibir alertas de casos cerca, marcar "voy por él" y coordinarse en vivo con otros. |
| **Fundación / refugio** | Centralizar reportes de su zona, ofrecer cupos en hogar temporal, mostrar adoptables. |
| **Veterinario aliado** | Recibir casos urgentes derivados, ofrecer descuentos/atención gratis. |
| **Donante** | Apoyar económicamente casos específicos (tratamiento, hospedaje). |
| **Adoptante** | Descubrir animales recuperados que buscan familia. |

---

## 3. Funcionalidades

### MVP (v1.0)

- 📍 **Mapa en vivo** con pins por urgencia (🔴 crítico · 🟡 urgente · 🟢 observación)
- 📷 **Reportar avistamiento** con foto, ubicación GPS, descripción y nivel de urgencia
- 👀 **Estado en vivo del caso**: contador de viewers, lista de quien va en camino con ETA
- 🏃 **Marcar "Voy por él"** (asumir el rescate) y compartir ubicación opcional
- 🕒 **Timeline del caso** con eventos en orden cronológico
- 💬 **Chat grupal por caso** entre quienes participan
- 📣 **Feed social** de avistamientos, rescates y antes/después
- 👤 **Perfil de rescatistas y fundaciones** con stats y verificación
- 💛 **Donaciones** a casos específicos (Stripe / PSE / Mercado Pago)
- 🏠 **Adopción** de animales rescatados

### v1.1+

- 🏥 Red de **veterinarios aliados** con descuentos
- 🏘 **Hogares temporales** disponibles cerca
- 🏅 **Gamificación**: puntos, niveles (Bronce → Plata → Oro → Platino), insignias
- 🔔 **Alertas push** por geocerca y por tipo de urgencia
- ✅ **Verificación de rescatistas** (KYC ligero)
- 📊 **Dashboard de fundaciones** con métricas
- 🌎 Soporte multi-ciudad

---

## 4. Modelo de estados del caso

Un caso evoluciona por estos estados (un solo sentido, con `cancelled` como ramal):

```
   avistado ──► en_camino ──► en_rescate ──► rescatado ──► hogar_temporal ──► adoptado
                    │              │              │
                    └──────────────┴──────────────┴──► cancelled (falsa alarma / no encontrado)
```

| Estado | Quién dispara | Visual |
|---|---|---|
| `avistado` | Reporter inicial | Gris · pin neutro |
| `en_camino` | ≥1 usuario marcó "voy por él" | Amarillo · pin con avatar |
| `en_rescate` | Rescatista marcó "llegué, lo tengo" | Naranja · pulsante |
| `rescatado` | Confirmación con foto | Verde · check |
| `hogar_temporal` | Hogar lo recibió | Azul · casa |
| `adoptado` | Familia adoptante confirma | Azul oscuro · corazón |
| `cancelled` | Reporter o moderador | Tachado |

---

## 5. Arquitectura

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          MOBILE (React Native + Expo)                   │
│  Redux Toolkit · RTK Query · React Navigation · Expo Notifications      │
│  Expo Location · Expo ImagePicker · Expo Maps (Google) · MMKV (cache)   │
└──────────────────┬───────────────────────────────┬──────────────────────┘
                   │ HTTPS (REST + JWT)            │ WSS (Socket.IO)
                   ▼                               ▼
       ┌─────────────────────────┐      ┌──────────────────────────┐
       │   API Gateway (NGINX)   │      │  Realtime Server (Node)  │
       └────────────┬────────────┘      │     Socket.IO + Redis    │
                    ▼                   └────────────┬─────────────┘
       ┌────────────────────────────────────────────┴─────────────┐
       │              Backend Services (Node / NestJS)            │
       │  Auth · Cases · Users · Feed · Chat · Donations · Geo    │
       └──┬────────────┬────────────┬─────────────┬───────────────┘
          ▼            ▼            ▼             ▼
     ┌────────┐  ┌──────────┐  ┌─────────┐  ┌──────────────────┐
     │ Postgres│  │  Redis  │  │   S3    │  │ Push (FCM/APNs)  │
     │ +PostGIS│  │ pub/sub │  │ imágenes│  │  Stripe / MP     │
     └────────┘  └──────────┘  └─────────┘  └──────────────────┘
```

---

## 6. Stack tecnológico

### Mobile

| Capa | Tecnología | Por qué |
|---|---|---|
| Framework | **React Native + Expo SDK 51** | OTA updates, build managed, dev rápido |
| Lenguaje | **TypeScript** estricto | Seguridad de tipos en modelos compartidos |
| Estado | **Redux Toolkit + RTK Query** | Reducers tipados + caché HTTP/WS unificado |
| Navegación | **React Navigation 7** | Stack + Bottom Tabs + Modal |
| Mapas | **react-native-maps** (Google) | Pins customizados + clústeres |
| Ubicación | **expo-location** | Foreground + background opcional |
| Cámara/Fotos | **expo-image-picker** + **expo-camera** | Captura con metadata GPS |
| Tiempo real | **socket.io-client** | Eventos en vivo del caso |
| Push | **expo-notifications** + FCM/APNs | Alertas por geocerca |
| Storage | **react-native-mmkv** | Caché ultrarrápido (token, perfil) |
| Forms | **react-hook-form + zod** | Validación con esquemas compartidos |
| i18n | **i18next** | Multi-idioma (es/en) |
| Animaciones | **Reanimated 3** + **Moti** | Pins pulsantes, sheets, transiciones |
| Analytics | **PostHog** | Eventos + feature flags |
| Errores | **Sentry** | Crashes + perf |

### Backend (referencia)

- **Node.js** + **NestJS** (modular, DI, OpenAPI auto)
- **PostgreSQL 16** + **PostGIS** (queries geográficas)
- **Redis 7** (caché, pub/sub para WS, ratelimit)
- **Socket.IO 4** (con adaptador Redis)
- **MinIO / S3** (imágenes con presigned URLs)
- **Auth**: JWT (access 15min) + refresh token rotativo
- **Pagos**: Stripe Connect (USD) + Mercado Pago (LATAM) + PSE (Colombia)
- **Push**: Expo Push Service → FCM/APNs

---

## 7. Estructura del proyecto (mobile)

```
rescapet-mobile/
├── app.json                    # Expo config
├── eas.json                    # EAS Build profiles
├── app/                        # Expo Router (file-based)
│   ├── (auth)/
│   │   ├── login.tsx
│   │   └── register.tsx
│   ├── (tabs)/
│   │   ├── _layout.tsx        # Bottom nav
│   │   ├── map.tsx            # Pantalla hero
│   │   ├── feed.tsx
│   │   ├── chat.tsx
│   │   └── profile.tsx
│   ├── case/
│   │   ├── [id].tsx           # Detalle de caso
│   │   └── [id]/chat.tsx      # Chat por caso
│   ├── report/
│   │   ├── camera.tsx
│   │   ├── details.tsx
│   │   └── confirm.tsx
│   └── _layout.tsx            # Root + Redux Provider
├── src/
│   ├── api/                   # RTK Query
│   │   ├── baseApi.ts
│   │   ├── casesApi.ts
│   │   ├── feedApi.ts
│   │   ├── usersApi.ts
│   │   └── donationsApi.ts
│   ├── store/                 # Redux Toolkit
│   │   ├── index.ts
│   │   ├── authSlice.ts
│   │   ├── locationSlice.ts
│   │   ├── liveCaseSlice.ts   # Estado WS por caso
│   │   └── uiSlice.ts
│   ├── realtime/
│   │   ├── socket.ts          # Conexión Socket.IO
│   │   └── liveCaseListener.ts
│   ├── features/
│   │   ├── map/
│   │   ├── case/
│   │   ├── report/
│   │   ├── feed/
│   │   ├── chat/
│   │   └── profile/
│   ├── components/            # Atoms compartidos
│   │   ├── Button.tsx
│   │   ├── UrgencyBadge.tsx
│   │   ├── StatusChip.tsx
│   │   └── Avatar.tsx
│   ├── theme/
│   │   ├── tokens.ts          # Colores, espaciados, radios
│   │   └── ThemeProvider.tsx
│   ├── hooks/
│   ├── utils/
│   ├── types/                 # Modelos compartidos con el backend
│   └── i18n/
│       ├── es.json
│       └── en.json
├── assets/
└── package.json
```

---

## 8. Estado global con Redux Toolkit

### Slices

| Slice | Responsabilidad |
|---|---|
| `authSlice` | Token, refresh token, usuario actual |
| `locationSlice` | Ubicación actual, permisos, modo background |
| `liveCaseSlice` | Estado en vivo de cada caso (viewers, en_camino, timeline incremental) |
| `uiSlice` | Filtros del mapa, tema (A/B/C), bottom sheet, modales |

### RTK Query APIs

```ts
// src/api/casesApi.ts
export const casesApi = createApi({
  reducerPath: 'casesApi',
  baseQuery: fetchBaseQuery({
    baseUrl: 'https://api.rescapet.app/v1',
    prepareHeaders: (headers, { getState }) => {
      const token = (getState() as RootState).auth.accessToken;
      if (token) headers.set('authorization', `Bearer ${token}`);
      return headers;
    },
  }),
  tagTypes: ['Case', 'Feed', 'User'],
  endpoints: (b) => ({
    getCasesNearby: b.query<Case[], { lat: number; lng: number; radius: number }>({
      query: ({ lat, lng, radius }) => `/cases/nearby?lat=${lat}&lng=${lng}&radius=${radius}`,
      providesTags: ['Case'],
    }),
    getCase: b.query<CaseDetail, string>({
      query: (id) => `/cases/${id}`,
      providesTags: (r, e, id) => [{ type: 'Case', id }],
    }),
    reportCase: b.mutation<Case, ReportCaseDto>({
      query: (body) => ({ url: '/cases', method: 'POST', body }),
      invalidatesTags: ['Case', 'Feed'],
    }),
    imOnMyWay: b.mutation<void, { caseId: string; eta: number; mode: 'walking' | 'car' | 'bike' }>({
      query: ({ caseId, ...body }) => ({ url: `/cases/${caseId}/coming`, method: 'POST', body }),
      invalidatesTags: (r, e, { caseId }) => [{ type: 'Case', id: caseId }],
    }),
    markRescued: b.mutation<void, { caseId: string; photo: string; notes?: string }>({
      query: ({ caseId, ...body }) => ({ url: `/cases/${caseId}/rescue`, method: 'POST', body }),
      invalidatesTags: (r, e, { caseId }) => [{ type: 'Case', id: caseId }],
    }),
  }),
});
```

### Sincronización WS → Redux

El listener de Socket.IO despacha acciones al `liveCaseSlice` y dispara `casesApi.util.updateQueryData(...)` para que las listas se actualicen sin refetch.

---

## 9. API REST · Endpoints

**Base URL:** `https://api.rescapet.app/v1`
**Auth:** `Authorization: Bearer <accessToken>` (JWT, exp 15min)
**Content-Type:** `application/json`

### 🔐 Auth

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/auth/register` | Crear cuenta (email + password o social) |
| `POST` | `/auth/login` | Login con email + password |
| `POST` | `/auth/social` | Login con Google / Apple |
| `POST` | `/auth/refresh` | Rotar refresh token |
| `POST` | `/auth/logout` | Invalidar refresh token |
| `POST` | `/auth/forgot-password` | Solicitar email de reset |
| `POST` | `/auth/reset-password` | Cambiar password con token |
| `GET` | `/auth/me` | Usuario autenticado |

**`POST /auth/login`**
```json
// Request
{ "email": "vale@example.com", "password": "•••••••" }

// Response 200
{
  "accessToken": "eyJhbGc…",
  "refreshToken": "rt_8f3a…",
  "user": { "id": "usr_01H…", "name": "Valentina Ríos", "avatar": "…" }
}
```

### 🐕 Casos

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/cases/nearby` | Casos cerca (`lat`, `lng`, `radius` km, `urgency?`, `status?`) |
| `GET` | `/cases/feed` | Casos paginados (filtros + cursor) |
| `GET` | `/cases/:id` | Detalle con timeline + comingList + viewersCount |
| `POST` | `/cases` | Crear reporte |
| `PATCH` | `/cases/:id` | Editar (solo reporter o moderador) |
| `DELETE` | `/cases/:id` | Cancelar (solo reporter o moderador) |
| `POST` | `/cases/:id/view` | Registrar visualización (heartbeat cada 30s) |
| `POST` | `/cases/:id/coming` | Marcar "voy por él" |
| `DELETE` | `/cases/:id/coming` | Cancelar "voy por él" |
| `POST` | `/cases/:id/arrived` | Llegué, asumiendo rescate (`→ en_rescate`) |
| `POST` | `/cases/:id/rescue` | Confirmar rescate con foto |
| `POST` | `/cases/:id/foster` | Asignar hogar temporal |
| `POST` | `/cases/:id/adopt` | Marcar adoptado |
| `POST` | `/cases/:id/timeline` | Agregar evento manual al timeline |
| `POST` | `/cases/:id/report-issue` | Denunciar (falso, inapropiado) |

**`POST /cases`**
```json
// Request (multipart o JSON con URLs ya subidas vía /uploads/sign)
{
  "species": "dog",
  "urgency": "critical",
  "description": "Perrito mestizo, cojea de la pata trasera.",
  "tags": ["herido", "asustado"],
  "photos": ["https://cdn.rescapet.app/c/abc.jpg"],
  "location": { "lat": 4.6534, "lng": -74.0578, "address": "Cra 13 · Chapinero" }
}

// Response 201
{
  "id": "case_01HXYZ…",
  "status": "sighted",
  "createdAt": "2026-05-19T14:32:11Z",
  "...": "…"
}
```

**`POST /cases/:id/coming`**
```json
// Request
{ "eta": 240, "mode": "walking", "shareLocation": true }

// Response 200
{ "ok": true, "comingCount": 3 }
```

**`GET /cases/nearby?lat=4.65&lng=-74.05&radius=2`**
```json
// Response 200
{
  "items": [
    {
      "id": "case_…",
      "name": "Peludito",
      "species": "dog",
      "urgency": "critical",
      "status": "coming",
      "thumbnail": "https://cdn…/abc-thumb.jpg",
      "location": { "lat": 4.6534, "lng": -74.0578 },
      "distanceM": 320,
      "viewersCount": 47,
      "comingCount": 2,
      "createdAt": "2026-05-19T14:25:00Z"
    }
  ],
  "nextCursor": null
}
```

### 👤 Usuarios

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/users/:id` | Perfil público |
| `PATCH` | `/users/me` | Editar mi perfil |
| `GET` | `/users/me/stats` | Stats (rescates, reportes, puntos, nivel) |
| `GET` | `/users/me/badges` | Insignias obtenidas |
| `GET` | `/users/:id/cases` | Casos del usuario |
| `POST` | `/users/:id/follow` | Seguir |
| `DELETE` | `/users/:id/follow` | Dejar de seguir |
| `POST` | `/users/me/verify` | Subir documento para verificación |

### 📰 Feed

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/feed` | Feed mixto (cursor, `tab=all\|rescues\|near\|foundations`) |
| `POST` | `/feed/:postId/like` | Like |
| `DELETE` | `/feed/:postId/like` | Unlike |
| `POST` | `/feed/:postId/comment` | Comentar |
| `GET` | `/feed/:postId/comments` | Listar comentarios |
| `POST` | `/feed/:postId/share` | Registrar share (analytics) |

### 💬 Chat

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/chats` | Mis chats |
| `GET` | `/chats/:id/messages` | Mensajes paginados |
| `POST` | `/chats/:id/messages` | Enviar mensaje |
| `POST` | `/chats/:id/typing` | Indicador escribiendo |
| `POST` | `/chats/:id/read` | Marcar leído |

### 💛 Donaciones

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/cases/:id/donations` | Resumen + donantes |
| `POST` | `/cases/:id/donations/intent` | Crear PaymentIntent |
| `POST` | `/donations/webhook` | Webhook Stripe / MP |
| `GET` | `/users/me/donations` | Historial propio |

### 🏥 Aliados (vets + hogares)

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/allies/vets/nearby` | Vets aliados cerca |
| `GET` | `/allies/fosters/nearby` | Hogares temporales con cupo |
| `POST` | `/allies/fosters/:id/offer` | Ofrecer cupo a un caso |

### 🏅 Adopciones

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/adoptions` | Animales adoptables |
| `POST` | `/adoptions/:caseId/apply` | Postular adopción |
| `GET` | `/adoptions/me/applications` | Mis postulaciones |

### 📁 Uploads

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/uploads/sign` | Presigned URL S3 |
| `POST` | `/uploads/complete` | Confirmar upload (genera thumbnail) |

### 🔔 Notificaciones

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/devices` | Registrar push token |
| `DELETE` | `/devices/:id` | Eliminar dispositivo |
| `GET` | `/notifications` | Lista paginada |
| `POST` | `/notifications/read` | Marcar leídas |
| `PATCH` | `/users/me/notification-prefs` | Geocercas + tipos |

### ⚠️ Errores

Formato estándar:
```json
{
  "error": {
    "code": "CASE_NOT_FOUND",
    "message": "El caso no existe o fue eliminado.",
    "details": {}
  }
}
```

| HTTP | Cuándo |
|---|---|
| `400` | Validación |
| `401` | Token inválido o ausente |
| `403` | Sin permisos |
| `404` | Recurso no encontrado |
| `409` | Conflicto (ej: ya marcaste "voy por él") |
| `429` | Rate limit |
| `500` | Error servidor |

---

## 10. WebSockets · Eventos en vivo

**URL:** `wss://rt.rescapet.app`
**Handshake:** `?token=<accessToken>`
**Librería:** Socket.IO 4

### Rooms

- `case:{caseId}` — eventos de un caso específico
- `zone:{geohash}` — alertas por área (precision 6 ≈ 1.2 km)
- `user:{userId}` — notificaciones personales

### Eventos cliente → servidor

| Evento | Payload | Descripción |
|---|---|---|
| `case:join` | `{ caseId }` | Unirse al room del caso |
| `case:leave` | `{ caseId }` | Salir |
| `case:viewing` | `{ caseId }` | Heartbeat de viewer (cada 15s) |
| `zone:subscribe` | `{ geohashes: string[] }` | Suscribir a alertas zonales |
| `chat:typing` | `{ chatId }` | Indicador de escritura |

### Eventos servidor → cliente

| Evento | Payload | Descripción |
|---|---|---|
| `case:viewersCount` | `{ caseId, count }` | Contador en vivo |
| `case:newComing` | `{ caseId, user, eta, mode }` | Alguien marcó "voy por él" |
| `case:cancelComing` | `{ caseId, userId }` | Canceló "voy por él" |
| `case:statusChanged` | `{ caseId, status, byUser }` | Cambio de estado |
| `case:timelineEvent` | `{ caseId, event }` | Nuevo evento en timeline |
| `case:locationUpdate` | `{ caseId, userId, lat, lng }` | Posición de quien va (si compartió) |
| `zone:newCase` | `{ case }` | Caso nuevo en mi zona |
| `chat:message` | `{ chatId, message }` | Nuevo mensaje |
| `chat:typing` | `{ chatId, userId }` | Otro está escribiendo |

### Ejemplo de flujo "estado en vivo"

```
[Mobile A] reporta caso → POST /cases  ──► server
   server ──► zone:newCase  (a usuarios en geohash)
   server ──► push FCM/APNs (geocerca + urgencia)

[Mobile B] abre detalle → case:join + case:viewing(heartbeat)
   server ──► case:viewersCount {count: 12}  (a todos en room)

[Mobile B] toca "Voy por él" → POST /cases/:id/coming
   server ──► case:newComing  (a todos en room)
   server ──► case:statusChanged {status: 'coming'}

[Mobile B] llega → POST /cases/:id/arrived
   server ──► case:statusChanged {status: 'rescuing'}

[Mobile B] confirma rescate con foto → POST /cases/:id/rescue
   server ──► case:statusChanged {status: 'rescued'}
   server ──► push (a todos los viewers): "¡Peludito fue rescatado! 🎉"
   server ──► feed:newPost (entra al feed automáticamente)
```

---

## 11. Modelos de datos

### `User`
```ts
type User = {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  phone?: string;
  bio?: string;
  role: 'user' | 'rescuer' | 'foundation' | 'vet' | 'admin';
  verified: boolean;
  level: 'bronce' | 'plata' | 'oro' | 'platino';
  points: number;
  stats: { rescues: number; reports: number; shares: number };
  badges: Badge[];
  city: string;
  geohome: string;            // geohash de zona principal
  createdAt: string;
};
```

### `Case`
```ts
type Case = {
  id: string;
  reporterId: string;
  species: 'dog' | 'cat' | 'other';
  urgency: 'critical' | 'urgent' | 'observation';
  status: 'sighted' | 'coming' | 'rescuing' | 'rescued' | 'foster' | 'adopted' | 'cancelled';
  name?: string;
  description: string;
  tags: string[];              // ['herido','flaco','con collar', ...]
  photos: string[];            // URLs CDN
  location: { lat: number; lng: number; address: string; geohash: string };
  viewersCount: number;
  comingCount: number;
  coming: ComingRescuer[];
  timeline: TimelineEvent[];
  rescueProof?: { photo: string; rescuedBy: string; at: string };
  foster?: { fosterId: string; userId: string; at: string };
  adoption?: { applicantId: string; at: string };
  donationGoal?: number;
  donationCurrent?: number;
  createdAt: string;
  updatedAt: string;
};

type ComingRescuer = {
  userId: string;
  user: Pick<User,'id'|'name'|'avatar'>;
  eta: number;                 // segundos
  mode: 'walking' | 'car' | 'bike';
  shareLocation: boolean;
  lastSeenAt: string;
};

type TimelineEvent = {
  id: string;
  at: string;
  actor: Pick<User,'id'|'name'|'avatar'>;
  type: 'report' | 'confirm-sighting' | 'coming' | 'arrived' | 'rescued' | 'foster' | 'adopted' | 'note';
  text: string;
  photo?: string;
};
```

### `Donation`
```ts
type Donation = {
  id: string;
  caseId: string;
  userId: string;
  amount: number;              // centavos
  currency: 'COP' | 'USD' | 'MXN' | 'ARS';
  provider: 'stripe' | 'mp' | 'pse';
  status: 'pending' | 'succeeded' | 'failed' | 'refunded';
  createdAt: string;
};
```

### `Badge`
```ts
type Badge = {
  id: string;
  code: 'first-rescue' | 'streak-10' | 'fast-response' | 'sponsor' | 'foster-host' | 'platino';
  name: string;
  icon: string;
  earnedAt?: string;
};
```

---

## 12. Notificaciones push

**Servicio:** Expo Push Service → FCM (Android) + APNs (iOS)

### Tipos

| Tipo | Trigger | Audiencia |
|---|---|---|
| `case.new.critical` | Caso crítico nuevo en geocerca | Usuarios con alertas activas en zona |
| `case.coming` | Alguien va por un caso que reporté/sigo | Reporter + seguidores del caso |
| `case.rescued` | Caso pasó a `rescued` | Viewers del caso |
| `case.chat.message` | Nuevo mensaje en chat | Miembros del chat |
| `donation.received` | Donación a mi caso | Reporter |
| `badge.earned` | Insignia desbloqueada | Usuario |
| `adoption.application` | Postulación a adopción | Owner/fundación |

### Payload ejemplo

```json
{
  "to": "ExponentPushToken[...]",
  "title": "🚨 Crítico cerca de ti",
  "body": "Peludito · Cra 13 · 47 personas ya están viendo",
  "data": {
    "type": "case.new.critical",
    "caseId": "case_01HXYZ"
  },
  "categoryId": "case-action",
  "channelId": "critical"
}
```

### Preferencias por usuario

Controlables en `/users/me/notification-prefs`:
- Radio de geocerca (1 / 3 / 5 / 10 km)
- Tipos a recibir
- Horario silencioso (DnD)

---

## 13. Gamificación

### Puntos

| Acción | Puntos |
|---|---|
| Reportar caso (foto + descripción válidas) | +20 |
| Confirmar avistamiento | +5 |
| Marcar "voy por él" y llegar | +50 |
| Rescatar con foto verificada | +200 |
| Ofrecer hogar temporal | +100 |
| Donación verificada | +1 por cada 1.000 COP |
| Compartir caso que termina rescatado | +10 |

### Niveles

| Nivel | Puntos | Beneficios |
|---|---|---|
| Bronce | 0 | Badge inicial |
| Plata | 500 | Verificación rápida |
| Oro | 1500 | Prioridad en notificaciones, badge visible |
| Platino | 2500 | Acceso a herramientas de coordinación, descuentos vet |

### Insignias destacadas

- 🏅 **Primer rescate** — completar 1 rescate
- 🔥 **Racha x10** — 10 reportes en un mes
- 🚨 **Respuesta rápida** — llegar primero en <10 min, 5 veces
- 💛 **Padrino** — donar a 10 casos
- 🏠 **Hogar temporal** — hospedar 3 animales
- 👑 **Rescatista Platino** — alcanzar nivel Platino

---

## 14. Seguridad y privacidad

- **Auth:** JWT corto (15min) + refresh rotativo, almacenado en MMKV con encriptación.
- **HTTPS** obligatorio · HSTS · cert pinning opcional en mobile.
- **PII:** ubicación exacta del reporter se ofusca a 100m de radio en respuestas públicas; la real solo la ven quienes marcaron "voy por él".
- **Compartir ubicación en vivo:** opt-in explícito, expira al cambiar estado a `rescued`.
- **Imágenes:** se procesan para remover EXIF/GPS antes de servirse públicamente.
- **Moderación:** sistema de flags + moderadores humanos para casos `cancelled`/`reportados`.
- **Rate limits:**
  - Crear caso: 5/hora por usuario
  - "Voy por él": 20/hora
  - Login: 10/min por IP
- **GDPR/Habeas Data:** exportación + eliminación de cuenta desde la app (`DELETE /users/me`).
- **KYC ligero** para rescatistas que reciben donaciones (foto cédula + selfie, vía Stripe Identity).

---

## 15. Roadmap

### v1.0 — MVP (Q3 2026)
- Mapa, reportar, estado en vivo, feed, chat, perfil, donaciones (Colombia: PSE + MP)

### v1.1 — Comunidad (Q4 2026)
- Verificación de rescatistas
- Aliados (vets + hogares temporales)
- Gamificación completa

### v1.2 — Adopción (Q1 2027)
- Flujo de adopción con postulación, entrevista, seguimiento
- Filtros por personalidad, tamaño, edad, energía

### v1.3 — Multi-ciudad (Q2 2027)
- Expansión a México, Argentina, Perú
- Stripe Connect para fundaciones globales

### v2.0 — IA asistente (2027)
- Reconocimiento automático de raza/edad/condición por foto
- Predicción de zonas calientes (heatmap)
- Resumen automático de timeline para fundaciones

---

## Contacto

- **Producto:** producto@rescapet.app
- **API / Devs:** api@rescapet.app
- **Soporte:** soporte@rescapet.app
- **Web:** https://rescapet.app

---

*rescaPET · Hecho con 💛 para los que no tienen voz.*
