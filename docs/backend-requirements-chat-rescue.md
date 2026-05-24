# Backend Requirements — Chat, Rescue & State Fixes

> **Fecha:** 2026-05-24  
> **Contexto:** El frontend de Lolo está completo en UI para el flujo de rescate y chat IA.
> Estos son los contratos que el backend **debe implementar** para que la app funcione
> como producto real. Sin estos, el frontend opera con mocks, bugs de estado, y sin
> persistencia de conversaciones.
>
> **Prioridades:** 🔴 P0 bloqueante · 🟡 P1 calidad · 🟢 P2 polish

---

## 1. Problemas actuales que el backend debe resolver

### 1.1 `GET /api/cases/:id` — campos faltantes en el response

El adapter frontend (`caseAdapter.ts`) ya espera estos campos. Cuando el backend no los manda,
el frontend hace fallback a strings vacíos o valores por defecto.

**Campos que faltan hoy en el response:**

| Campo | Tipo | Uso en frontend | Prioridad |
|---|---|---|---|
| `urgency` | `'critico' \| 'urgente' \| 'observacion'` | Color del pin, badge del detalle, contexto IA | 🔴 P0 |
| `species` | `'perro' \| 'gato' \| 'otro'` | Contexto IA, label en detalle | 🔴 P0 |
| `reporterId` | `number` | Detectar si el usuario autenticado es el reportero → ocultar CTA | 🔴 P0 |
| `reporter` | `{ id, name, avatar? }` | Card de reportero en detalle | 🟡 P1 |
| `rescuers[].userId` | `number` | Detectar si el usuario ya hizo `coming` → evitar doble postulación | 🔴 P0 |
| `rescuers[].eta` | `string \| null` | ETA en card "van en camino" | 🟡 P1 |
| `rescuers[].mode` | `string \| null` | Modo de transporte | 🟡 P1 |
| `timeline` | `TimelineEvent[]` | Historial de eventos en detalle | 🔴 P0 |
| `tags` | `string[]` | Tags del caso (herido, asustado, etc.) | 🟡 P1 |
| `address` | `string` | Dirección legible del caso | 🔴 P0 |
| `viewersCount` | `number` | Conteo inicial antes del socket | 🟡 P1 |

**Response esperado completo de `GET /api/cases/:id`:**

```json
{
  "data": {
    "id": 42,
    "title": "Perro herido en El Prado",
    "description": "Cojea de la pata trasera, está asustado",
    "status": "avistado",
    "urgency": "critico",
    "species": "perro",
    "tags": ["herido", "asustado"],
    "location": { "lat": 10.9447, "lng": -74.7713 },
    "address": "Cra 46 #53-15, El Prado",
    "photoUrls": ["https://cdn.lolo.co/cases/42/photo.jpg"],
    "viewersCount": 0,
    "reporterId": 7,
    "reporter": {
      "id": 7,
      "name": "María J.",
      "avatar": "https://cdn.lolo.co/avatars/7.jpg"
    },
    "rescuers": [
      {
        "id": 123,
        "userId": 15,
        "name": "Carlos R.",
        "avatar": "https://cdn.lolo.co/avatars/15.jpg",
        "eta": "4 min",
        "mode": "caminando"
      }
    ],
    "timeline": [
      {
        "t": "hace 4 min",
        "who": "María J.",
        "action": "reportó el caso",
        "icon": "report",
        "createdAt": "2026-05-24T18:00:00.000Z"
      }
    ],
    "geohash": "d2g66",
    "createdAt": "2026-05-24T18:00:00.000Z",
    "updatedAt": "2026-05-24T18:04:00.000Z"
  }
}
```

---

### 1.2 `GET /api/cases/nearby` — mismo enriquecimiento

Los campos `urgency`, `species`, `address` también deben estar presentes en el response
de `nearby` para que los pins del mapa tengan color correcto desde el primer render.

```json
{
  "data": [
    {
      "id": 42,
      "title": "...",
      "urgency": "critico",
      "species": "perro",
      "location": { "lat": 10.9447, "lng": -74.7713 },
      "address": "Cra 46 #53-15, El Prado",
      "photoUrls": ["..."],
      "status": "avistado",
      "reporterId": 7,
      "geohash": "d2g66",
      "createdAt": "..."
    }
  ]
}
```

---

### 1.3 `POST /api/cases/:id/coming` — payload y response

**Request body esperado:**

```json
{
  "eta": "4 min",
  "mode": "caminando"
}
```

> `eta` y `mode` son opcionales — el frontend los puede omitir si no tiene la info.

**Response esperado (200):**

```json
{
  "data": {
    "caseId": 42,
    "userId": 15,
    "eta": "4 min",
    "mode": "caminando",
    "status": "en_camino"
  }
}
```

**Idempotencia:** si el usuario ya hizo `coming`, devolver `200` con el registro existente, no `409`.

**Socket a emitir tras `coming`:**

```js
// Al room case:{id}:
socket.emit('case:newComing', {
  caseId: 42,
  userId: 15,
  name:   "Carlos R.",
  avatar: "...",
  eta:    "4 min",
  mode:   "caminando"
})
// + case:statusChanged si cambia el estado
socket.emit('case:statusChanged', {
  caseId: 42,
  oldStatus: 'avistado',
  newStatus: 'en_camino'
})
```

---

### 1.4 `POST /api/cases/:id/arrived`

Marca que el rescatista llegó físicamente. Puede llamarse después de `coming` o directamente.

**Reglas:**
- Idempotente — si ya fue llamado, devolver `200`.
- Si no existe un registro `coming` previo del `userId`, crear uno automáticamente antes de marcar `arrived`.
- Emitir `case:statusChanged` con `newStatus: 'en_rescate'` al room.

---

### 1.5 `DELETE /api/cases/:id/coming`

El usuario cancela "Voy por él". 🟡 P1

**Response:** `200 { data: { cancelled: true } }`

**Socket a emitir:**

```js
socket.emit('case:cancelComing', { caseId: 42, userId: 15 })
socket.emit('case:statusChanged', { caseId: 42, oldStatus: 'en_camino', newStatus: 'avistado' })
// Solo si no quedan otros rescuers en camino
```

---

## 2. Persistencia de conversaciones de chat IA

### 2.1 Modelo de datos

```sql
-- Una conversación por (case_id, user_id)
CREATE TABLE conversations (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id    INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(case_id, user_id)
);

CREATE TABLE conversation_messages (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conv_id     UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role        TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content     TEXT NOT NULL,
  cards_json  JSONB,          -- VetCards / FosterCards estructuradas
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_conv_messages_conv_id ON conversation_messages(conv_id);
CREATE INDEX idx_conversations_case_user ON conversations(case_id, user_id);
```

---

### 2.2 `GET /api/cases/:id/conversation`

Devuelve el historial de conversación del usuario autenticado para ese caso.

**Request:** `Authorization: Bearer <token>` (userId inferido del token)

**Response 200 — conversación existente:**

```json
{
  "data": {
    "id": "uuid-conv",
    "caseId": 42,
    "userId": 15,
    "messages": [
      {
        "id": "uuid-msg-1",
        "role": "assistant",
        "content": "Hola Carlos, estoy aquí para acompañarte en este rescate...",
        "cards": null,
        "createdAt": "2026-05-24T18:01:00.000Z"
      },
      {
        "id": "uuid-msg-2",
        "role": "user",
        "content": "¿Cómo me acerco al perro?",
        "cards": null,
        "createdAt": "2026-05-24T18:02:00.000Z"
      },
      {
        "id": "uuid-msg-3",
        "role": "assistant",
        "content": "Agáchate a su nivel, habla suave y deja que se acerque solo...",
        "cards": {
          "type": "vets",
          "items": [
            {
              "name": "Animal Care BAQ",
              "distance": "800m",
              "tag": "Aliado",
              "open": true,
              "phone": "+57 5 123 4567",
              "address": "Cra 52 #72-15"
            }
          ]
        },
        "createdAt": "2026-05-24T18:02:30.000Z"
      }
    ],
    "createdAt": "2026-05-24T18:01:00.000Z"
  }
}
```

**Response 404 — sin conversación previa:**

```json
{
  "error": "CONVERSATION_NOT_FOUND",
  "message": "No existe conversación para este caso"
}
```

> El frontend interpreta el 404 como "primera vez" y dispara `ai:rescueStart`.

---

### 2.3 `POST /api/cases/:id/conversation/messages`

Persiste un mensaje individual (user o assistant) en la conversación.
El frontend llama este endpoint en background después de cada `ai:done`.

**Request body:**

```json
{
  "role": "assistant",
  "content": "Agáchate a su nivel...",
  "cards": {
    "type": "vets",
    "items": [...]
  }
}
```

**Comportamiento:**
- Si no existe conversación para `(caseId, userId)`, crearla automáticamente antes de insertar.
- Devolver `201` con el mensaje creado.

**Response 201:**

```json
{
  "data": {
    "id": "uuid-msg-4",
    "convId": "uuid-conv",
    "role": "assistant",
    "content": "...",
    "createdAt": "2026-05-24T18:05:00.000Z"
  }
}
```

---

### 2.4 Cambios en el flujo socket de IA

#### 2.4.1 `ai:rescueStart` — verificar historial previo

Cuando el servidor recibe `ai:rescueStart`, debe verificar si ya existe una conversación
para ese `(caseId, userId)`:

```
SI existe conversación con mensajes:
  → emitir ai:history con los mensajes existentes (NO generar nuevo greeting)

SI es primera vez:
  → generar greeting contextualizado
  → persistir el mensaje en conversation_messages
  → emitir ai:start → ai:chunk* → ai:done
```

**Nuevo evento servidor → cliente: `ai:history`**

```js
socket.emit('ai:history', {
  caseId:   42,
  messages: [
    { id: "uuid", role: "assistant", content: "...", cards: null, createdAt: "..." },
    { id: "uuid", role: "user",      content: "...", cards: null, createdAt: "..." }
  ]
})
```

El frontend recibe `ai:history` y pre-carga el chatSlice con esos mensajes,
marcando el thread como `greeted: true` para que no se vuelva a disparar el greeting.

#### 2.4.2 `ai:done` — incluir `messageId`

Agregar `messageId` al evento `ai:done` para que el frontend sepa que el mensaje
ya fue persistido y no lo guarde dos veces:

```js
// Hoy:
socket.emit('ai:done', { reply, model, caseId })

// Nuevo:
socket.emit('ai:done', { reply, model, caseId, messageId: "uuid-msg-persisted" })
```

#### 2.4.3 `ai:chat` — persistir el mensaje del usuario

Cuando el servidor recibe `ai:chat`, antes de generar la respuesta:
1. Crear/obtener conversación para `(caseId, userId)`.
2. Persistir el mensaje del usuario: `{ role: 'user', content: message }`.
3. Generar respuesta, emitir chunks.
4. Al terminar, persistir respuesta: `{ role: 'assistant', content: reply, cards? }`.
5. Emitir `ai:done` con `messageId` del mensaje persistido.

---

## 3. Plan de rescate IA — `GET` y `PATCH`

Hoy el frontend usa `rescuePlanSlice` como mock en Redux. Para tener persistencia real:

### 3.1 `GET /api/ai/plan/:caseId`

Devuelve el plan de rescate vigente para el caso.

**Request:** `Authorization: Bearer <token>`

**Response 200:**

```json
{
  "data": {
    "caseId": 42,
    "userId": 15,
    "currentStep": 1,
    "steps": [
      {
        "id": "approach",
        "title": "Acercarte con calma",
        "description": "Agáchate, habla suave, no hagas contacto visual directo.",
        "icon": "hand",
        "status": "done"
      },
      {
        "id": "assess",
        "title": "Valorar heridas",
        "description": "Fíjate si sangra, si respira normal o si no puede apoyar una pata.",
        "icon": "eye",
        "status": "active"
      },
      {
        "id": "secure",
        "title": "Asegurar la zona",
        "description": "Aleja el tráfico si es posible.",
        "icon": "shield",
        "status": "next"
      },
      {
        "id": "vet",
        "title": "Veterinaria cercana",
        "description": "Pide a Lolo IA que te muestre la clínica más cercana.",
        "icon": "vet",
        "status": "pending"
      },
      {
        "id": "transport",
        "title": "Traslado seguro",
        "description": "Cúbrelo con algo para que no se mueva.",
        "icon": "run",
        "status": "pending"
      }
    ],
    "updatedAt": "2026-05-24T18:10:00.000Z"
  }
}
```

**Response 404:** el frontend inicializa el plan por defecto localmente.

### 3.2 `PATCH /api/ai/plan/:caseId/:stepId`

Actualiza el estado de un paso.

**Request body:**

```json
{ "status": "done" }
```

**Valores válidos:** `"done"` · `"skipped"` · `"active"` · `"pending"`

**Response 200:**

```json
{
  "data": {
    "stepId": "assess",
    "status": "done",
    "nextStep": "secure",
    "currentStep": 2
  }
}
```

---

## 4. Crear caso — campos faltantes en `POST /api/cases`

El frontend ya envía estos campos en `multipart/form-data` desde `buildCaseFormData.ts`.
El backend debe persistirlos y devolverlos en el `201`:

**Campos que el frontend envía y el backend debe aceptar:**

| Campo | Tipo | Descripción |
|---|---|---|
| `title` | `string` | Título del caso |
| `description` | `string` | Descripción libre |
| `urgency` | `string` | `'critico' \| 'urgente' \| 'observacion'` |
| `species` | `string` | `'perro' \| 'gato' \| 'otro'` |
| `location` | `string` | JSON `{"lat": number, "lng": number}` |
| `address` | `string` | Dirección legible (reverse geocode del dispositivo) |
| `tags` | `string[]` | Campos repetidos: `tags=herido&tags=asustado` |
| `photos` | `File` | Imagen JPEG comprimida, máx. 5MB |

**Response `201` esperado:** idéntico al de `GET /api/cases/:id` completo (§1.1).

**Socket a emitir tras crear:**

```js
// A todas las zonas del geohash del caso:
socket.to(`zone:${geohash}`).emit('zone:newCase', { case: caseSerializado })
```

> El payload de `zone:newCase` debe ser compatible con `adaptBackendCase` —
> mismos campos que `GET /api/cases/:id`.

---

## 5. Evolución de fotos — endpoints M4

### 5.1 `POST /api/cases/:id/evolution`

Sube una foto de seguimiento al caso.

**Request:** `multipart/form-data`

| Campo | Tipo | Requerido |
|---|---|---|
| `photos` | `File` | Sí |
| `caption` | `string` | No |

**Response 201:**

```json
{
  "data": {
    "id": "uuid",
    "day": 3,
    "uri": "https://cdn.lolo.co/cases/42/evolution/3.jpg",
    "caption": "Ya come solo",
    "createdAt": "2026-05-27T10:00:00.000Z"
  }
}
```

### 5.2 `GET /api/cases/:id/timeline`

Ya existe en Postman. Debe devolver fotos de evolución + eventos en orden cronológico.

**Response esperado:**

```json
{
  "data": [
    {
      "day": 1,
      "tag": "Rescate",
      "uri": "https://cdn.lolo.co/cases/42/photo.jpg",
      "caption": null,
      "big": true
    },
    {
      "day": 3,
      "tag": "Vet",
      "uri": "https://cdn.lolo.co/cases/42/evolution/3.jpg",
      "caption": "Ya come solo"
    }
  ]
}
```

### 5.3 `POST /api/cases/:id/close`

Cierra el ciclo del caso.

**Request body:**

```json
{
  "finalPhoto": "https://cdn.lolo.co/cases/42/final.jpg",
  "caption": "Encontró hogar para siempre con la familia González."
}
```

**Response 200:**

```json
{
  "data": {
    "caseId": 42,
    "status": "adoptado",
    "publishedAt": "2026-05-30T12:00:00.000Z"
  }
}
```

**Socket a emitir:**

```js
socket.to(`case:${caseId}`).emit('case:statusChanged', {
  caseId: 42,
  oldStatus: 'hogar_temporal',
  newStatus: 'adoptado'
})
// Push notification a viewers originales (fuera de scope socket — backend async job)
```

---

## 6. IA análisis de foto — endpoint M4

### `POST /api/ai/analyze-photo`

Recibe una foto del can y devuelve análisis automático para pre-llenar el formulario de reporte.

**Request:** `multipart/form-data`

| Campo | Tipo |
|---|---|
| `photo` | `File` — misma imagen que se subirá al caso |

**Response 200:**

```json
{
  "data": {
    "species":     "perro",
    "urgency":     "critico",
    "description": "Perro de raza mediana, pelaje caramelo, con herida visible en pata trasera izquierda. Parece asustado.",
    "tags":        ["herido", "asustado"]
  }
}
```

**Valores válidos:**
- `species`: `'perro' | 'gato' | 'otro'`
- `urgency`: `'critico' | 'urgente' | 'observacion'`
- `tags`: subset de `['herido', 'asustado', 'flaco', 'con_collar', 'perdido']`

**Timeout recomendado:** 15s — el modelo de visión puede tardar.  
**Fallback:** si el análisis falla, el frontend continúa con el formulario vacío. El `500` no bloquea.

---

## 7. Push notifications — registro de token

### `POST /api/users/push-token`

Registra el Expo Push Token del dispositivo para enviar notificaciones.

**Request body:**

```json
{
  "token": "ExponentPushToken[xxxxxx]"
}
```

**Response 200:**

```json
{ "data": { "registered": true } }
```

**Cuándo enviar push desde el backend:**

| Evento | Destinatario | Payload |
|---|---|---|
| Nuevo caso cercano (critico/urgente) | Usuarios en el geohash | `{ title: "🐶 Nuevo caso cerca", body: "Perro herido en El Prado", data: { caseId } }` |
| Alguien va por el caso que reportaste | Reporter del caso | `{ title: "¡Alguien va!", body: "Carlos R. va en camino · 4 min", data: { caseId } }` |
| El caso fue rescatado | Viewers del caso | `{ title: "¡Rescatado!", body: "El can ya está a salvo", data: { caseId } }` |
| Lolo pide foto de evolución | Rescatista | `{ title: "Lolo quiere saber cómo está", body: "¿Puedes subir una foto de evolución?", data: { caseId } }` |

> El campo `data.caseId` es obligatorio — el app lo usa para navegar directamente al caso al tocar la notificación.

---

## 8. Resumen de prioridades

### 🔴 P0 — Bloquean bugs visibles hoy

| # | Endpoint / cambio | Bug que resuelve |
|---|---|---|
| 1 | `GET /cases/:id` con `reporterId`, `rescuers[].userId`, `urgency`, `species`, `timeline`, `address` | Doble postulación, "soy yo" en coming, pins sin color, detalle vacío |
| 2 | `POST /cases/:id/coming` idempotente + socket `case:newComing` enriquecido | Postulación múltiple |
| 3 | Tabla `conversations` + `GET /cases/:id/conversation` + `POST .../messages` | Chat sin persistencia |
| 4 | `ai:rescueStart` verifica historial → emite `ai:history` si existe | Greeting repetido en cada reinstalación |
| 5 | `ai:done` con `messageId` | Doble-guardado de mensajes |
| 6 | `ai:chat` persiste user+assistant message | Sin historial en el servidor |

### 🟡 P1 — Calidad del flujo

| # | Endpoint / cambio |
|---|---|
| 7 | `GET /ai/plan/:caseId` + `PATCH /ai/plan/:caseId/:stepId` |
| 8 | `POST /cases` acepta `urgency`, `species`, `tags`, `address` y los devuelve en 201 |
| 9 | `zone:newCase` payload compatible con `adaptBackendCase` |
| 10 | `DELETE /cases/:id/coming` + socket `case:cancelComing` |
| 11 | `reporter` object con `{ id, name, avatar }` en GET /cases/:id |

### 🟢 P2 — M4 polish

| # | Endpoint / cambio |
|---|---|
| 12 | `POST /ai/analyze-photo` |
| 13 | `POST /cases/:id/evolution` |
| 14 | `GET /cases/:id/timeline` con fotos de evolución |
| 15 | `POST /cases/:id/close` |
| 16 | `POST /users/push-token` + envío de push notifications |

---

## 9. Checklist de verificación (QA backend)

Cuando el backend declare P0 listo, validar:

- [ ] `GET /cases/:id` incluye `reporterId`, `urgency`, `species`, `timeline`, `rescuers[].userId`
- [ ] `POST /cases/:id/coming` dos veces seguidas → ambas devuelven `200` sin error
- [ ] Login, abrir rescate, matar la app, reabrir → `GET /cases/:id/conversation` devuelve el historial
- [ ] `ai:rescueStart` con conversación existente → emite `ai:history`, NO nuevo greeting
- [ ] `ai:done` incluye `messageId`
- [ ] `ai:chat` persiste user msg antes de generar, assistant msg al terminar
- [ ] `GET /cases/nearby` incluye `urgency` y `species` en todos los items
- [ ] `zone:newCase` payload tiene los mismos campos que `GET /cases/:id`
