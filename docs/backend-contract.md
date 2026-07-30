# Contrato Backend — lo que el cliente Expo realmente consume

> **Fecha:** 2026-07-28
> **Estado:** contrato heredado observado; no usar como especificación de una implementación nueva.
> **Contrato objetivo normativo:** [`backend-contract-v2.md`](backend-contract-v2.md).
> **Fuente:** derivado del código en `src/services/api/*`, `src/realtime/*`, `src/types/*` y las pantallas que los consumen. No es una lista de deseos: es lo que la app **ya llama hoy**.
> **Documentos relacionados:** `docs/backend-gaps-m2.md` (gaps de M2) y `docs/backend-requirements-chat-rescue.md` (chat y plan). Este archivo consolida el contrato vigente y marca las inconsistencias detectadas en la auditoría.

> **Nota de actualización:** el Set 1 aplicado el 28 de julio corrigió sesión
> mock, purga de sesión, renovación de tokens, aislamiento del plan y timeouts.
> Este archivo se conserva para migración y trazabilidad; el estado actualizado
> pantalla por pantalla está en [`flujo-datos.md`](flujo-datos.md).
> La prueba dinámica del reporte contra el backend actual, incluidos
> idempotencia, persistencia, uploads y Socket.IO, está en
> [`flujo-datos.md` §J](flujo-datos.md#j--evidencia-dinámica-smoke-test-del-reporte).

**Leyenda de estado**

| Símbolo | Significado |
|---|---|
| ✅ | El cliente lo llama y el contrato está claro |
| ⚠️ | El cliente lo llama pero hay ambigüedad o mismatch que el backend debe resolver |
| ❌ | El cliente lo llama y no existe (o no está documentado) del lado servidor |

---

## 0. Convenciones transversales

Aplican a **todos** los endpoints. Si alguno se rompe, la app falla de forma silenciosa.

### 0.1 Base URL

```
EXPO_PUBLIC_API_URL   → default 'http://localhost:3000/api'
SOCKET_URL            → mismo host sin el sufijo '/api'
```

El cliente deriva la URL del socket quitando `/api` del final (`src/services/constants.ts`). Si el backend expone el socket en otro host o path, hay que cambiar el cliente.

### 0.2 Envelope de respuesta

**Toda** respuesta exitosa debe venir envuelta en `data`:

```json
{ "data": { } }     // recurso simple
{ "data": [ ] }     // colección
```

El cliente hace `res.data.data` sin defensa en `cases`, `plan`, `chat` y `aiPhoto`. Una respuesta plana (sin `data`) rompe el mapper con `TypeError`.

**Excepción tolerada:** `GET /auth/me` acepta ambas formas (`{ data: user }` o `user` plano). Recomendación: unificar en `{ data }`.

### 0.3 Envelope de error

```json
{ "message": "Texto legible para el usuario final", "error": "CODIGO_OPCIONAL" }
```

El interceptor (`src/services/httpClient.ts`) usa `error.response.data.message` como texto que se muestra en pantalla. Si el backend no manda `message`, el usuario ve un mensaje genérico.

Códigos que el cliente interpreta semánticamente:

| Código | Significado para el cliente |
|---|---|
| `401` | Dispara refresh de token y reintenta una vez; si el refresh falla, logout forzado |
| `404` en `/cases/:id/conversation` | "No hay conversación previa" → dispara el saludo de la IA |
| `404` en `/ai/plan/:caseId` | "Plan no inicializado" → usa el plan por defecto local |

> El `404` en esos dos endpoints es **parte del contrato**, no un error. No lo cambien por `200` con lista vacía sin avisar.

### 0.4 Autenticación

- REST: header `Authorization: Bearer <accessToken>` inyectado automáticamente en cada request.
- Socket.IO: `auth.token` en el handshake, mismo access token.
- El cliente sólo usa transporte `websocket` (sin polling). El servidor debe aceptar upgrade directo.

### 0.5 Timeouts

Timeout global del cliente: **15 s** (`REQUEST_TIMEOUT`).

Endpoints en riesgo de exceder ese límite (ver §7.2 de la auditoría):

| Endpoint | Riesgo |
|---|---|
| `POST /cases` (multipart con foto) | Subida en red móvil |
| `POST /ai/analyze-photo` | Inferencia de modelo de visión |
| `POST /cases/:id/evolution` | Subida de foto |

El backend debe responder dentro de 15 s o el cliente aborta con `ECONNABORTED` y muestra "La solicitud tardó demasiado".

### 0.6 Vocabulario del dominio (español, no inglés)

El cliente valida contra estos literales exactos. Cualquier otro valor cae al fallback:

```ts
status:  'avistado' | 'en_camino' | 'en_rescate' | 'rescatado' | 'hogar_temporal' | 'adoptado'
urgency: 'critico' | 'urgente' | 'observacion'
species: 'perro' | 'gato' | 'otro'
```

Fallbacks del adapter (`caseAdapter.ts`): `status` desconocido → `'avistado'`; `urgency` desconocida → `'observacion'`; `species` ausente → `'perro'`.

---

## 1. Autenticación

| Método | Ruta | Estado |
|---|---|---|
| POST | `/auth/login` | ✅ |
| POST | `/auth/register` | ⚠️ (cliente lo tiene cableado, ninguna pantalla lo usa aún) |
| POST | `/auth/logout` | ✅ best-effort, el cliente ignora el error |
| GET | `/auth/me` | ✅ |
| POST | `/auth/refresh` | ✅ |

### 1.1 `POST /auth/login`

```json
// request
{ "email": "vale@test.com", "password": "123456" }

// response 200
{ "data": { "accessToken": "eyJ…", "refreshToken": "eyJ…" } }
```

### 1.2 `GET /auth/me`

El cliente guarda esta respuesta como `userData` y la usa para dos decisiones de UI **críticas**:

- `userData.id === case.reporterId` → oculta el CTA "Yo lo rescato" (es tu propio caso).
- `userData.id === rescuer.userId` → marca el botón como "¡Vas en camino!".

```json
{
  "data": {
    "id": 7,
    "email": "vale@test.com",
    "name": "Valeria",
    "role": "rescuer"
  }
}
```

**Requisito:** `id` obligatorio. El cliente compara con `String(...)` en ambos lados, así que number o string funcionan, pero **debe ser el mismo identificador** que aparece en `reporterId` y `rescuers[].userId`. Si `/auth/me` devuelve un UUID y el caso devuelve un entero autoincremental, esas comparaciones nunca coinciden y el usuario ve el botón equivocado.

**`name` es obligatorio en la práctica:** se usa como nombre en el avatar del chat.

### 1.3 `POST /auth/refresh`

```json
// request
{ "refreshToken": "eyJ…" }

// response 200
{ "data": { "accessToken": "eyJ…", "refreshToken": "eyJ…" } }
```

Reglas:

- Debe devolver **siempre** ambos tokens (el cliente sobrescribe los dos en storage).
- Si hay rotación de refresh tokens, el token viejo debe seguir siendo válido durante una ventana corta: el cliente encola requests concurrentes y podría reintentar.
- Si el refresh falla, el cliente borra la sesión y manda al login. No devolver `401` en el propio `/auth/refresh` salvo que realmente sea irrecuperable.

---

## 2. Casos

### 2.1 Shape canónico `BackendCase`

Es el shape que el adapter espera en `GET /cases/:id`, `GET /cases/nearby`, `POST /cases` (201) y en el payload del socket `zone:newCase`. **Los cuatro deben ser idénticos** — el mismo `adaptBackendCase()` los procesa a los cuatro.

```json
{
  "data": {
    "id": 42,
    "title": "Perro herido en El Prado",
    "description": "Cojea de la pata trasera",
    "status": "avistado",
    "urgency": "critico",
    "species": "perro",
    "location": { "lat": 10.9447, "lng": -74.7713 },
    "geohash": "d2g66",
    "address": "Cra 46 #53-15, El Prado",
    "photos":    ["cases/42/photo.jpg"],
    "photoUrls": ["https://cdn.lolo.co/cases/42/photo.jpg"],
    "reporterId": 7,
    "rescuers": [
      { "id": 123, "userId": 15, "name": "Carlos R.", "avatar": "https://…", "eta": "4 min", "mode": "caminando" }
    ],
    "timeline": [
      {
        "id": 900,
        "eventType": "reporte",
        "icon": "flag",
        "action": "reportó el caso",
        "description": "reportó el caso",
        "who": { "id": 7, "name": "María J." },
        "createdAt": "2026-07-28T18:00:00.000Z"
      }
    ],
    "createdAt": "2026-07-28T18:00:00.000Z",
    "updatedAt": "2026-07-28T18:04:00.000Z"
  }
}
```

**Notas por campo:**

| Campo | Obligatorio | Qué pasa si falta |
|---|---|---|
| `id` | Sí | El cliente lo convierte a string; también lo necesita como **number** para los sockets (`case:join`, `ai:chat`). Debe ser numérico o parseable a número. |
| `location.lat` / `location.lng` | Sí | `adaptBackendCase` lee `raw.location.lat` sin defensa → `TypeError` si `location` viene `null` |
| `createdAt` | Sí | Se usa para el tiempo relativo ("hace 4 min") |
| `photoUrls[0]` | Recomendado | El cliente usa `photoUrls[0] ?? photos[0] ?? ''`. Debe ser una URL absoluta accesible sin auth (se carga desde `expo-image`) |
| `urgency` / `species` | Sí | Sin ellos todo se ve como "observación / perro": pines del mapa con el color equivocado y contexto errado para la IA |
| `reporterId` | Sí | Sin él nunca se detecta "este caso es mío" |
| `rescuers[].userId` | Sí | Sin él el usuario puede postularse dos veces |
| `address` | Sí | Es la única dirección legible que muestra el detalle |
| `timeline` | Sí en `/cases/:id` | Sin él la sección "Línea de tiempo" queda vacía permanentemente |
| `geohash` | Sí | Se necesita para enrutar `zone:newCase` |

**Campos que el cliente hoy NO recibe y por eso hardcodea** (ver auditoría §6):

| Campo esperado | Valor hardcodeado hoy | Impacto |
|---|---|---|
| `viewersCount` | `0` | La tarjeta "N personas viendo" nunca aparece hasta que llega el evento de socket |
| `distanceM` o `distance` | `''` | La meta "a X m" nunca se muestra |
| `reporter: { id, name, avatar }` | `"Usuario #7"` | El nombre del reportero es un placeholder |
| `tags[]` | no se lee | Los tags enviados en el reporte no vuelven nunca |

### 2.2 `GET /cases/nearby` ✅

```
GET /cases/nearby?lat=10.9447&lng=-74.7713&radius=5
```

- `radius` está en **kilómetros** (el cliente manda `5` por defecto).
- Respuesta: `{ "data": BackendCase[] }`.
- Los items deben traer al menos `urgency`, `species`, `status` y `location` para que los pines del mapa se pinten bien en el primer render.
- `timeline` y `rescuers` pueden venir vacíos aquí: el cliente hace merge y no pisa lo que ya trajo el detalle.

Cadencia: el cliente refetch cada 30 s o cuando el usuario se mueve más de ~0.005° (≈550 m).

### 2.3 `GET /cases/:id` ✅

Respuesta: `{ "data": BackendCase }` con **timeline y rescuers completos**. Es la única fuente del detalle.

Se llama en cada focus de la pantalla y además cada vez que llega `case:statusChanged`, `case:newComing` o `case:rescued` por socket. Debe ser barato y cacheable.

### 2.4 `POST /cases` ⚠️ multipart

El cliente **siempre** manda `multipart/form-data`, nunca JSON.

| Campo del form | Tipo | Obligatorio | Nota |
|---|---|---|---|
| `title` | text | Sí | máx. 40 caracteres del lado cliente |
| `description` | text | No | se omite el campo si está vacío |
| `urgency` | text | Sí | `critico` / `urgente` / `observacion` |
| `species` | text | Sí | `perro` / `gato` / `otro` |
| `location` | text | Sí | **string JSON**: `{"lat":10.9447,"lng":-74.7713}` |
| `address` | text | No | se omite si está vacío |
| `tags` | text repetido | No | `tags=Herido&tags=Asustado` — ver ⚠️ abajo |
| `photos` | file | No | JPEG/PNG, redimensionada a 1600px, calidad 0.8 |

**⚠️ Mismatch de `tags`:** el formulario manda las etiquetas **como labels de UI en español con mayúscula y espacios** (`"Herido"`, `"Con collar"`, `"Parece perdido"`), mientras que `POST /ai/analyze-photo` devuelve **snake_case** (`herido`, `con_collar`, `perdido`). Hay que decidir una sola forma. **Recomendación:** el backend acepta y persiste snake_case, y el cliente normaliza antes de enviar.

**⚠️ Mismatch de nombre de campo de archivo:** aquí y en evolución el archivo va como `photos`; en `POST /ai/analyze-photo` va como `photo` (singular). Ver §5.1.

**Respuesta 201:** `{ "data": BackendCase }` completo — el cliente lo mete en Redux y navega al home con ese caso ya presente.

**Efecto de socket requerido:** emitir `zone:newCase` a `zone:{geohash}` con el mismo shape.

**Validaciones esperadas del servidor:** tamaño máximo de foto (el cliente pretende 5 MB pero su guard está roto, ver auditoría §1), tipos MIME `image/jpeg` e `image/png`, y `413` / `422` con `{ message }` legible.

### 2.5 Transiciones de estado

| Método | Ruta | Body | Usado en |
|---|---|---|---|
| POST | `/cases/:id/coming` | ⚠️ **ninguno hoy** | Botón "Yo lo rescato" y al abrir la pantalla de rescate |
| POST | `/cases/:id/arrived` | ninguno | Al abrir la pantalla de rescate, justo después de `coming` |
| POST | `/cases/:id/rescue` | ninguno | ❌ ninguna pantalla lo llama todavía |
| POST | `/cases/:id/foster-home` | ninguno | ❌ ninguna pantalla lo llama todavía |
| POST | `/cases/:id/adopted` | ninguno | ❌ ninguna pantalla lo llama todavía |

**Idempotencia obligatoria.** La pantalla de rescate llama `markComing()` y luego `markArrived()` **en cada montaje**. Si el usuario entra, sale y vuelve, se llaman de nuevo. Deben devolver `200` sin efectos secundarios duplicados, no `409`.

**Orden:** `arrived` puede llegar sin un `coming` previo registrado (condición de carrera si el primero falla). El servidor debe crear el registro de `coming` implícitamente en vez de rechazar.

**⚠️ Falta el body de `coming`:** la UI muestra "va en camino · llega en {eta}" y "{mode} · a pie", pero el cliente no envía ni `eta` ni `mode`. O el backend los infiere (distancia / perfil del usuario), o el cliente debe empezar a mandarlos. Hoy esa fila siempre se ve incompleta.

**❌ Falta cancelar:** el tipo de socket `case:cancelComing` existe en el cliente pero **no hay** `DELETE /cases/:id/coming` ni handler que lo escuche. Hoy no se puede deshacer "voy por él".

### 2.6 `GET /cases/:id/timeline` ⚠️ colisión de nombre

Ojo: hay **dos cosas distintas llamadas "timeline"**.

| Nombre | Qué es | Dónde vive |
|---|---|---|
| `BackendCase.timeline[]` | Bitácora de eventos (reporte, en camino, rescatado…) | Embebido en `GET /cases/:id` |
| `GET /cases/:id/timeline` | Galería de **fotos de evolución** | Endpoint aparte |

Este endpoint devuelve fotos, no eventos:

```json
{
  "data": [
    { "day": 1, "tag": "Primer día", "uri": "https://…/photo.jpg", "caption": null, "big": true },
    { "day": 3, "tag": "Vet",        "uri": "https://…/day3.jpg",  "caption": "Ya come solo" }
  ]
}
```

| Campo | Tipo | Uso |
|---|---|---|
| `day` | number | Píldora "Día N" |
| `uri` | string | URL absoluta de la imagen |
| `tag` | string? | Etiqueta sobre la foto |
| `caption` | string? | Texto libre |
| `big` / `wide` | boolean? | Hints de layout del mosaico |

**Recomendación:** renombrar el endpoint a `/cases/:id/evolution` (GET) para que coincida con el POST y desaparezca la ambigüedad.

> Estado actual del cliente: la pantalla tiene `USE_MOCK_TIMELINE = true` y **nunca llama al endpoint**. Ver auditoría §9.

### 2.7 `POST /cases/:id/evolution` ⚠️ multipart

| Campo | Tipo | Obligatorio |
|---|---|---|
| `photos` | file | Sí |
| `caption` | text | No |

El cliente ignora el cuerpo de la respuesta: recarga la galería con `GET /cases/:id/timeline` después. Basta con `201`.

### 2.8 `POST /cases/:id/close` ❌ contrato incompatible

Lo que el cliente manda hoy:

```json
{ "finalPhoto": "file:///data/user/0/.../ImagePicker/abc.jpg", "caption": "Encontró hogar" }
```

**`finalPhoto` es una URI local del dispositivo, no una URL.** El backend no puede resolverla. Hay que decidir uno de estos caminos y alinear ambos lados:

1. Convertir `close` a `multipart/form-data` con el archivo (consistente con el resto de la app). ← recomendado
2. Subir primero por `POST /cases/:id/evolution` y mandar la URL devuelta en `finalPhoto`.

Respuesta esperada: `{ "data": { "caseId", "status": "adoptado", "publishedAt" } }` + emitir `case:statusChanged`.

---

## 3. Conversaciones de chat (persistencia)

Una conversación por par `(caseId, userId)`. El `userId` sale del token, nunca del body.

### 3.1 `GET /cases/:id/conversation` ✅

```json
{
  "data": {
    "id": "uuid-conv",
    "caseId": 42,
    "userId": 15,
    "messages": [
      { "id": "uuid-1", "role": "assistant", "content": "Hola…", "cards": null, "createdAt": "2026-07-28T18:01:00.000Z" },
      { "id": "uuid-2", "role": "user",      "content": "¿Cómo me acerco?", "createdAt": "2026-07-28T18:02:00.000Z" }
    ],
    "createdAt": "2026-07-28T18:01:00.000Z"
  }
}
```

**Requisitos estrictos:**

- **`messages` ordenado ascendente por `createdAt`** (el más viejo primero). El cliente invierte el array para pintarlo en una lista invertida; si el orden llega al revés, el chat se muestra al revés.
- `id` de cada mensaje **debe ser estable**. El cliente lo usa como `key` de la lista y como señal de deduplicación.
- `404` cuando no hay conversación. Ese 404 es lo que dispara el saludo de la IA. Devolver `200` con lista vacía también funciona (el cliente lo trata como "primera vez"), pero elijan uno y no lo cambien.
- `role` sólo `'user'` o `'assistant'`.
- `cards` es el objeto estructurado descrito en §4.4, o `null`.

### 3.2 `POST /cases/:id/conversation/messages` ✅

```json
{ "role": "assistant", "content": "…", "cards": { "type": "vets", "items": [] } }
```

- Si no existe conversación para `(caseId, userId)`, crearla al vuelo.
- El cliente llama esto **en background y descarta los errores** — nunca bloquea la UI. Un `500` aquí es invisible para el usuario, así que hay que monitorearlo del lado servidor.

**⚠️ Riesgo de doble escritura:** el cliente sólo omite el POST del mensaje del asistente cuando `ai:done` trae `messageId`. Si el servidor **ya persiste** el mensaje en el flujo del socket (§4.3) y **no** manda `messageId`, ese mensaje queda guardado dos veces. `messageId` en `ai:done` no es opcional en la práctica: es el mecanismo de deduplicación.

---

## 4. Socket.IO

**Conexión:** `io(SOCKET_URL, { auth: { token }, transports: ['websocket'], reconnectionAttempts: 10, reconnectionDelay: 2000 })`.

**⚠️ Vida del token:** el cliente conecta el socket con el access token que tenía al momento de autenticarse y **no reconecta al refrescarlo** (ver auditoría §3). Recomendaciones para el servidor:

- Que el access token dure más que la sesión típica de rescate, **o**
- Que el servidor no cierre sockets ya autenticados cuando el token expira, **o**
- Que emita un evento de "reautenticar" al que el cliente pueda responder. Hoy no existe.

### 4.1 Cliente → Servidor

| Evento | Payload | Emitido desde |
|---|---|---|
| `case:join` | `{ caseId: number }` | Pantalla de detalle, al montar |
| `case:leave` | `{ caseId: number }` | Pantalla de detalle, al desmontar |
| `case:viewing` | `{ caseId: number }` | ❌ tipado pero nunca emitido |
| `zone:subscribe` | `{ geohashes: string[] }` | Mapa — un solo geohash de **precisión 5**, calculado en el dispositivo |
| `ai:chat` | `{ caseId?: number, message: string, history?: {role,content}[] }` | Chat y pantalla de rescate |
| `ai:rescueStart` | ver §4.2 | Primera apertura de un hilo de caso |

**Sobre `zone:subscribe`:** el cliente manda **un** geohash de 5 caracteres (celda de ~4.9 km). No manda las celdas vecinas, así que un caso reportado justo al otro lado del borde no llega en tiempo real. Si quieren cobertura por vecindad, el servidor debe expandir la celda del lado suyo.

**Sobre `history` en `ai:chat`:** el cliente reenvía **todo el historial local** en cada mensaje, además de lo que el servidor ya tiene persistido. El servidor debe decidir cuál es la fuente de verdad y truncar; si concatena ambos, el prompt crece sin control (ver auditoría §11).

### 4.2 `ai:rescueStart`

```js
socket.emit('ai:rescueStart', {
  caseId: 42,
  location: { lat: 10.9447, lng: -74.7713, address: 'Cra 46 #53-15' },
  caseContext: {
    name:        'Perro herido en El Prado',
    description: 'Cojea de la pata trasera',
    status:      'en_rescate',
    urgency:     'critico',
    species:     'perro'
  }
})
```

- `caseContext` es **opcional** y sólo llega si el caso ya está en el store de Redux. El servidor **no debe depender de él**: debe poder recuperar el contexto por `caseId`.
- `location.lat` / `lng` pueden llegar en `0` si el caso no estaba cargado. Traten el `0,0` como "sin ubicación", no como coordenada válida.

**Comportamiento esperado del servidor:**

```
SI ya existe conversación con mensajes para (caseId, userId):
   → emitir ai:history y NO generar saludo nuevo
SI es la primera vez:
   → generar saludo contextualizado, persistirlo
   → emitir ai:start → ai:chunk* → ai:done (con messageId)
```

### 4.3 Servidor → Cliente

| Evento | Payload | Consumido en |
|---|---|---|
| `case:viewersCount` | `{ caseId: number, count: number }` | Badge EN VIVO del detalle |
| `case:newComing` | `{ caseId: number, userId: string }` | Dispara refetch del caso |
| `case:cancelComing` | `{ caseId: number, userId: string }` | ❌ tipado, sin listener |
| `case:statusChanged` | `{ caseId: number, oldStatus: string, newStatus: string }` | Dispara refetch del caso |
| `case:rescued` | `{ caseId: number, rescuedBy: string }` | Dispara refetch del caso |
| `zone:newCase` | `{ case: BackendCase }` | Inserta el pin en el mapa |
| `ai:start` | `{ caseId?: number }` | Muestra "escribiendo…" |
| `ai:chunk` | `{ delta: string }` | Efecto typing |
| `ai:done` | `{ reply, model, caseId?, messageId?, cards? }` | Cierra el stream y guarda el mensaje |
| `ai:error` | `{ message: string }` | Muestra el error en el chat |
| `ai:history` | `{ caseId, messages[] }` | Precarga el hilo y marca como ya saludado |

**Puntos críticos:**

- `caseId` **debe ser number** en todos estos eventos. El cliente compara con `===` contra un `Number(id)`. Un `"42"` string nunca matchea y la UI no se actualiza.
- `zone:newCase` lleva el caso bajo la clave `case`, con el shape completo de §2.1. Un shape parcial hace que el pin aparezca gris y sin foto.
- `ai:done.messageId` — obligatorio si el servidor persiste el mensaje (ver §3.2).
- `ai:done.cards` — el cliente ya lo consume aunque no esté en el tipo declarado del socket. Si lo mandan, se pinta.
- `ai:history.messages` en el **mismo orden ascendente** que §3.1.

### 4.4 Cards estructuradas

Se aceptan en `ai:done.cards`, en `POST …/conversation/messages` y en los mensajes de `GET …/conversation`.

```json
{
  "type": "vets",
  "items": [
    { "name": "Animal Care BAQ", "distance": "800 m", "tag": "Aliado", "open": true, "phone": "+57 5 123 4567", "address": "Cra 52 #72-15" }
  ]
}
```

```json
{
  "type": "foster",
  "items": [
    { "name": "Refugio Patitas", "distance": "1.2 km", "tag": "Verificado", "contact": "+57 300 000 0000" }
  ]
}
```

| Tipo | Campos obligatorios | Opcionales |
|---|---|---|
| `vets` | `name`, `distance`, `tag`, `open` (boolean) | `phone`, `address` |
| `foster` | `name`, `distance`, `tag` | `contact` |

`distance` es un **string ya formateado** ("800 m", "1.2 km"), no un número. `phone` y `contact` se abren con `tel:` — deben ser marcables tal cual.

---

## 5. IA

### 5.1 `POST /ai/analyze-photo` ⚠️

`multipart/form-data` con el archivo bajo la clave **`photo`** (singular — ojo, todo el resto de la app usa `photos`).

```json
// response 200
{
  "data": {
    "species": "perro",
    "urgency": "critico",
    "description": "Perro mediano, pelaje caramelo, herida visible en pata trasera izquierda.",
    "tags": ["herido", "asustado"]
  }
}
```

- Los cuatro campos son obligatorios; el cliente los lee sin defensa.
- `description` se usa para dos cosas: el textarea de descripción **y** el título (se corta en ~35 caracteres). Una descripción de una o dos frases funciona mejor que un párrafo.
- `tags` debe ser un subconjunto de `['herido', 'asustado', 'flaco', 'con_collar', 'perdido']`. Lo que no esté en esa lista se descarta silenciosamente.
- **Debe responder en menos de 15 s** (§0.5). Un fallo no bloquea: el formulario sigue editable a mano.

### 5.2 `GET /ai/plan/:caseId` ✅

```json
{
  "data": {
    "caseId": 42,
    "userId": 15,
    "currentStep": 1,
    "steps": [
      { "id": "approach",  "title": "Acercarte con calma", "description": "…", "icon": "hand",   "status": "done" },
      { "id": "assess",    "title": "Valorar heridas",     "description": "…", "icon": "eye",    "status": "active" },
      { "id": "secure",    "title": "Asegurar la zona",    "description": "…", "icon": "shield", "status": "next" },
      { "id": "vet",       "title": "Veterinaria cercana", "description": "…", "icon": "vet",    "status": "pending" },
      { "id": "transport", "title": "Traslado seguro",     "description": "…", "icon": "run",    "status": "pending" }
    ],
    "updatedAt": "2026-07-28T18:10:00.000Z"
  }
}
```

- `icon` debe ser exactamente uno de: `hand` · `eye` · `shield` · `vet` · `run`. Cualquier otro valor rompe el mapa de iconos.
- `status` debe ser uno de: `done` · `active` · `next` · `pending` · `skipped`.
- `currentStep` es un **índice base 0** dentro de `steps`.
- `404` → el cliente arma el plan por defecto de 5 pasos localmente. Es un camino soportado, no un error.
- El cliente reconoce un paso opcional de evolución si su `id` es `evolution` / `share_evolution` o si el título contiene "evoluci". Ese paso no cuenta para el progreso.

### 5.3 `PATCH /ai/plan/:caseId/:stepId` ✅

```json
{ "status": "done" }
```

Fire-and-forget: el cliente ignora la respuesta y el error, porque Redux ya es la fuente de verdad de la UI. Basta con `200`.

**⚠️ Asimetría:** hoy sólo se sincroniza `done` (el botón "Listo, siguiente"). "Saltar" un paso actualiza Redux pero **nunca llega al backend**. Si el plan del servidor debe reflejar los `skipped`, hay que corregirlo del lado cliente.

---

## 6. Push notifications ❌ sin implementar

`POST /users/push-token` está descrito en `docs/backend-requirements-chat-rescue.md` §7, pero **ninguna parte del código lo llama**. `expo-notifications` está instalado y sin usar. No es contrato vigente todavía.

---

## 7. Endpoints documentados que el cliente NO usa

| Endpoint | Estado |
|---|---|
| `GET /geo/reverse`, `/geo/forward`, `/geo/autocomplete` | La app resuelve direcciones con `expo-location` en el dispositivo |
| `GET /geo/route` | No hay navegación en la app |
| `GET /geo/vets`, `/geo/allies/nearby` | Las veterinarias llegan como cards de la IA, no por REST |
| `POST /uploads/presigned-url` | La app sube por multipart directo. No hace falta presigned para el MVP |
| `POST /api/sightings` | Legacy. Eliminar — todo pasa por `POST /cases` |

---

## 8. Checklist de aceptación

Cuando el backend declare el contrato listo, esto debe pasar de punta a punta:

**Auth**
- [ ] `/auth/me` devuelve un `id` que coincide exactamente con `reporterId` y `rescuers[].userId`
- [ ] `/auth/refresh` devuelve access + refresh nuevos y el reintento del request original funciona

**Casos**
- [ ] `POST /cases` multipart con foto + `urgency` + `species` + `tags` → `201` con `photoUrls` resoluble
- [ ] El mismo caso aparece en `/cases/nearby` con `urgency` y `species` presentes
- [ ] `GET /cases/:id` devuelve `timeline` no vacío inmediatamente después de crear
- [ ] `POST /cases/:id/coming` dos veces seguidas → dos `200`, un solo rescatista en la lista
- [ ] `POST /cases/:id/arrived` sin `coming` previo → `200`, no `409`

**Sockets**
- [ ] `zone:newCase` llega con el shape completo y el pin sale con foto y color correctos
- [ ] `case:statusChanged` con `caseId` **numérico** dispara el refetch del detalle
- [ ] `case:viewersCount` llega tras `case:join`

**Chat**
- [ ] Iniciar sesión → abrir rescate → matar la app → reabrir: `GET /cases/:id/conversation` devuelve el historial en orden ascendente
- [ ] `ai:rescueStart` con conversación existente emite `ai:history`, no un saludo nuevo
- [ ] `ai:done` incluye `messageId` y el mensaje no queda duplicado en la base

**Plan**
- [ ] `GET /ai/plan/:caseId` devuelve 5 pasos con `icon` y `status` válidos
- [ ] `PATCH` de un paso persiste y se refleja al recargar

**IA**
- [ ] `POST /ai/analyze-photo` responde en menos de 15 s con los cuatro campos
- [ ] Los `tags` devueltos están dentro del set permitido

---

## 9. Decisiones pendientes que bloquean el cierre del contrato

Estas requieren que backend y frontend acuerden **una** respuesta. No se pueden resolver de un solo lado:

1. **Nombre del campo de archivo:** `photos` (casos, evolución) vs `photo` (analyze). ¿Se unifica o el backend acepta ambos?
2. **Formato de `tags`:** labels en español (`"Con collar"`) vs snake_case (`con_collar`). ¿Quién normaliza?
3. **`POST /cases/:id/close`:** ¿multipart con el archivo, o subida previa y envío de la URL?
4. **`GET /cases/:id/timeline`:** ¿se renombra a `/evolution` para no chocar con `BackendCase.timeline`?
5. **`coming` con `eta` y `mode`:** ¿los infiere el servidor o los empieza a mandar el cliente?
6. **Historial del chat:** ¿la fuente de verdad es el servidor, o el `history` que manda el cliente en cada `ai:chat`?
7. **Expiración del access token en el socket:** ¿duración larga, tolerancia del servidor, o un evento de reautenticación?
