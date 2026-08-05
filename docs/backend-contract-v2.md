# Contrato backend ideal v2

> **Estado:** propuesta normativa lista para implementación
> **Versión:** 2.2.0
> **Fecha:** 2026-07-30
> **Base REST:** `/api/v2`
> **Tiempo real:** Socket.IO sobre el mismo origen, URL configurada de forma explícita
> **Idioma:** nombres técnicos estables y mensajes visibles en español neutro latinoamericano
> **Reemplaza como objetivo a:** [`backend-contract.md`](backend-contract.md), que documenta el cliente heredado
> **Modelo de datos:** [`backend-architecture.md`](backend-architecture.md)
> **Recorrido consumidor:** [`flujo-datos.md`](flujo-datos.md)

Este documento cierra las decisiones que el contrato heredado dejaba abiertas.
No describe lo que el cliente hace hoy: define lo que backend y frontend deben
implementar para que el recorrido completo funcione sin mocks, éxitos fingidos
ni heurísticas de merge.

## Índice

1. Autoridad y alcance
2. Convenciones de protocolo
3. Schemas canónicos
4. Autenticación
5. Casos, máquina de estados y bandeja multi-caso
6. Media, evolución, seguimiento, comunidad, historia, cierre y donaciones
7. Plan de rescate
8. Asistente privado, coordinación grupal e IA
9. Socket.IO v2
10. Push notifications
11. Derivación de estado
12. Transacciones e idempotencia
13. Catálogo mínimo de errores
14. Autorización
15. Migración desde el contrato heredado
16. Pruebas de aceptación
17. Definición de listo

---

## 1. Autoridad y alcance

### 1.1 Qué es normativo

Son normativos:

- rutas, métodos, headers, status HTTP y envelopes;
- tipos, enums, nulabilidad y unidades;
- precondiciones y efectos de cada transición;
- reglas de idempotencia, autorización y orden de eventos;
- payloads y acknowledgements de Socket.IO;
- criterios de aceptación al final del documento.

Los ejemplos JSON son válidos y representativos. Un campo omitido en un schema
no debe aparecer de manera improvisada: primero se versiona el contrato.

### 1.2 Qué queda fuera

- proveedor de base de datos, ORM y framework HTTP;
- proveedor de almacenamiento o CDN;
- modelo o proveedor de IA;
- diseño visual del cliente;
- integración interna del proveedor, webhooks y liquidación de donaciones; la
  API móvil de campaña y checkout sí forma parte del contrato;
- consola de moderación.

### 1.3 Compatibilidad

`/api/v2` es una superficie nueva. `/api` puede mantenerse como adaptador
temporal, pero no debe mezclar shapes v1 y v2 en la misma respuesta.

El cliente Expo actual necesita un retargeting explícito; la tabla de migración
está en §15.

---

## 2. Convenciones de protocolo

### 2.1 Headers

| Header | Dirección | Regla |
|---|---|---|
| `Authorization: Bearer <accessToken>` | request | obligatorio salvo login, register, refresh y lecturas declaradas públicas |
| `Content-Type: application/json` | request | operaciones JSON |
| `Content-Type: multipart/form-data` | request | el cliente deja que la librería agregue el boundary |
| `Idempotency-Key: <UUID>` | request | obligatorio en creación, uploads, mensajes y transiciones enclavadas |
| `If-Match: "v<version>"` | request | obligatorio al editar campos mutables del caso |
| `X-Client-Request-Id: <UUID>` | request | opcional; correlación entre logs del dispositivo y backend |
| `X-Request-Id: <UUID>` | response | obligatorio en toda respuesta |
| `ETag: "v<version>"` | response | obligatorio en `GET /cases/:id` y mutaciones del caso |

El backend puede aceptar una `Idempotency-Key` por 24 horas. Repetir la misma
clave con el mismo hash de request devuelve el mismo status y body original.
Reutilizarla con otro contenido devuelve `409 IDEMPOTENCY_KEY_REUSED`.

Lecturas públicas para sostener “Explorar sin cuenta”:

```text
GET /cases/nearby
GET /cases/:id
GET /cases/:id/events
GET /cases/:id/media
GET /cases/:id/comments
GET /cases/:id/donation-campaign
GET /stories
GET /stories/:storyId
```

Una lectura anónima devuelve `capabilities: []` y omite datos internos. Toda
mutación, conversación, plan y conexión Socket.IO exige una cuenta real. El
modo exploración usa REST público y no simula tiempo real.

### 2.2 Éxitos

Recurso simple:

```json
{
  "data": {}
}
```

Colección:

```json
{
  "data": [],
  "meta": {
    "nextCursor": null,
    "hasMore": false
  }
}
```

Una mutación idempotente puede informar un replay sin cambiar el recurso:

```json
{
  "data": {},
  "meta": {
    "replayed": true
  }
}
```

No se usan respuestas `204`: hasta un borrado lógico devuelve `{ data }`.

### 2.3 Errores

Shape único y compatible con el interceptor actual:

```json
{
  "message": "No puedes cerrar este caso antes de completar el rescate.",
  "error": "CASE_INVALID_TRANSITION",
  "details": [
    {
      "field": "status",
      "issue": "Se esperaba rescatado, hogar_temporal o adoptado."
    }
  ],
  "requestId": "f8bc69a8-5ae8-4728-88e1-83f9523adf51"
}
```

| HTTP | Uso |
|---|---|
| `400` | request mal formado o cursor inválido |
| `401` | token ausente, vencido o revocado |
| `403` | identidad válida sin capacidad para la acción |
| `404` | recurso inexistente |
| `409` | transición, versión o idempotencia en conflicto |
| `413` | archivo demasiado grande |
| `415` | MIME no permitido |
| `422` | validación semántica |
| `429` | límite de tasa |
| `500` | error interno no esperado |
| `503` | dependencia temporalmente no disponible, incluida IA |

`message` siempre es seguro para mostrar al usuario y está en español neutro.
`error` es estable, en mayúsculas y no se localiza.

### 2.4 Tipos, reloj y unidades

| Concepto | Regla |
|---|---|
| `caseId`, `userId`, `organizationId` | entero positivo JSON, nunca string en Socket.IO |
| ids de media, mensaje, conversación, historia y request | UUID string |
| timestamps | ISO 8601 UTC con milisegundos |
| distancias | metros enteros, sufijo `M` |
| duraciones | segundos enteros, sufijo `Seconds` |
| dinero | centavos enteros, sufijo `Cents`; moneda ISO separada |
| coordenadas | WGS84, `lat` y `lng` number |
| arrays vacíos | significan “conocido y vacío”, no “campo ausente” |
| campo no disponible | `null`; no `""`, `0`, `"undefined"` ni omisión ambigua |

El backend no devuelve `"hace 4 min"`, `"800 m"`, `"Día 3"` ni `"4 min de
ETA"`. Devuelve los datos crudos para que el cliente formatee y actualice.

### 2.5 Versiones y concurrencia

Cada caso tiene `version`, entero monótono. Toda mutación que cambie el caso
incrementa la versión dentro de la misma transacción.

- Las transiciones de dominio se serializan por `caseId`; no requieren
  `If-Match` porque son idempotentes y validan el estado dentro de la transacción.
- `PATCH /cases/:id` exige `If-Match`.
- Un `If-Match` obsoleto devuelve `409 CASE_VERSION_CONFLICT` con el snapshot
  actual en `details.current`.
- Los eventos persistidos tienen `seq` monótono por caso. `version` ordena
  snapshots; `seq` detecta eventos perdidos.

### 2.6 Paginación

Paginación por cursor opaco, nunca por offset:

```text
?cursor=eyJpZCI6Ij…&limit=30
```

- `limit` por defecto `30`, mínimo `1`, máximo `100`.
- El cliente copia el cursor sin interpretarlo.
- Eventos usan una excepción deliberada: `afterSeq`, porque el número ya forma
  parte del protocolo de resincronización.

### 2.7 Presupuestos de tiempo

| Clase | Timeout esperado del cliente | Objetivo p95 del backend |
|---|---:|---:|
| JSON normal | 15 s | < 1 s |
| análisis de foto | 30 s | < 20 s |
| multipart | 60 s | < 30 s |

Si una operación puede durar más, responde `202` con un recurso de trabajo
consultable; no deja una conexión abierta indefinidamente.

---

## 3. Schemas canónicos

### 3.1 Enums cerrados

```ts
type CaseStatus =
  | 'avistado'
  | 'en_camino'
  | 'en_rescate'
  | 'rescatado'
  | 'hogar_temporal'
  | 'adoptado';

type CaseResolution =
  | 'no_encontrado'
  | 'fallecido'
  | 'falsa_alarma'
  | 'duplicado';

type CaseStableClosureReason =
  | 'adopcion_confirmada'
  | 'custodia_estable'
  | 'traslado_organizacion'
  | 'reintegrado_con_tutor';

type CaseClosureReason = CaseStableClosureReason | CaseResolution;

type CaseUrgency = 'critico' | 'urgente' | 'observacion';
type Species = 'perro' | 'gato' | 'otro';

type ParticipantRole =
  | 'reportante'
  | 'rescatista'
  | 'hogar_temporal'
  | 'veterinaria'
  | 'adoptante'
  | 'seguidor';

type ParticipantState =
  | 'interesado'
  | 'en_camino'
  | 'en_sitio'
  | 'completado'
  | 'cancelado';

type TravelMode = 'a_pie' | 'bici' | 'moto' | 'carro' | 'otro';
type MediaKind = 'reporte' | 'evolucion' | 'historia' | 'evidencia_vet';
type PlanStepState = 'done' | 'active' | 'next' | 'pending' | 'skipped';
type CaseAttention = 'requiere_accion' | 'al_dia' | 'esperando' | 'cerrado';
type CaseUpdateKind =
  | 'estado_general'
  | 'atencion_veterinaria'
  | 'tratamiento'
  | 'custodia'
  | 'busqueda_hogar'
  | 'adopcion';
type CaseCondition = 'mejorando' | 'estable' | 'requiere_atencion';
type CaseTaskState = 'pendiente' | 'en_progreso' | 'completada' | 'cancelada';
type CaseNotificationMode = 'inmediata' | 'resumen_diario' | 'silenciada';
```

`resolution` es un eje distinto de `status`. Los cuatro desenlaces no se agregan
al enum de estados. `closureReason` explica por qué terminó la coordinación:
`/close` acepta `CaseStableClosureReason`; `/resolve` acepta `CaseResolution`.

### 3.2 `UserSummary`

```json
{
  "id": 15,
  "name": "Carlos R.",
  "avatarUrl": "https://cdn.lolo.co/users/15/avatar.webp"
}
```

`id` es exactamente el mismo identificador que usa `/auth/me`,
`reporter.id`, `participants[].user.id` y los claims del JWT.

### 3.3 `CaseLocation`

```json
{
  "lat": 10.9447,
  "lng": -74.7713,
  "address": "Carrera 46 #53-15, Barranquilla",
  "geohash": "d2g66",
  "accuracyM": 18,
  "addressSource": "device"
}
```

`address` y `accuracyM` pueden ser `null`; `lat`, `lng`, `geohash` y
`addressSource` no. `addressSource` es `device`, `reverse_geocoded` o `user`.
La ubicación del detalle es canónica:
una respuesta de geocodificación tardía o una proyección difuminada de
`/nearby` nunca la sobrescribe. La app puede actualizar la distancia del
observador continuamente, pero solo propone otra calle cuando el usuario edita
la ubicación o se supera un umbral explícito de movimiento y precisión.

#### 3.3.1 `CaseMapLocation`

Es una proyección apta para mapa y puede estar difuminada por privacidad:

```json
{
  "lat": 10.9441,
  "lng": -74.7707,
  "geohash": "d2g66",
  "areaLabel": "El Prado, Barranquilla",
  "precision": "aproximada"
}
```

`precision` es `exacta` o `aproximada`. No incluye `address`,
`addressSource` ni `accuracyM`. Se almacena en el cliente como `mapLocation` y
nunca se mezcla sobre `CaseDetail.location`.

### 3.4 `Media`

```json
{
  "id": "944de198-8045-47da-84fe-b9851b232a6c",
  "caseId": 42,
  "kind": "evolucion",
  "url": "https://cdn.lolo.co/cases/42/evolution/day-3.webp",
  "thumbnailUrl": "https://cdn.lolo.co/cases/42/evolution/day-3-thumb.webp",
  "mimeType": "image/webp",
  "widthPx": 1200,
  "heightPx": 1600,
  "bytes": 284110,
  "caption": "Ya está comiendo por su cuenta.",
  "label": "Primeros cuidados",
  "capturedAt": "2026-07-29T14:10:00.000Z",
  "createdAt": "2026-07-29T14:12:04.000Z",
  "uploadedBy": {
    "id": 15,
    "name": "Carlos R.",
    "avatarUrl": null
  },
  "moderationStatus": "listo"
}
```

`url` y `thumbnailUrl` son absolutas. `big`, `wide` y `day` no existen.

### 3.5 `CaseParticipant`

```json
{
  "id": 123,
  "user": {
    "id": 15,
    "name": "Carlos R.",
    "avatarUrl": null
  },
  "role": "rescatista",
  "state": "en_camino",
  "etaSeconds": 240,
  "etaUpdatedAt": "2026-07-29T14:03:00.000Z",
  "travelMode": "a_pie",
  "distanceM": 780,
  "joinedAt": "2026-07-29T14:02:30.000Z",
  "arrivedAt": null,
  "completedAt": null,
  "cancelledAt": null
}
```

`etaSeconds` es la estimación al momento de `etaUpdatedAt`; el cliente resta el
tiempo transcurrido. No se manda un string congelado.

### 3.6 `CaseEvent`

```json
{
  "id": 901,
  "caseId": 42,
  "seq": 4,
  "type": "rescatado",
  "icon": "check",
  "actor": {
    "id": 15,
    "name": "Carlos R.",
    "avatarUrl": null
  },
  "statusBefore": "en_rescate",
  "statusAfter": "rescatado",
  "description": "Puso al animal a salvo.",
  "payload": {},
  "occurredAt": "2026-07-29T14:30:00.000Z"
}
```

Tipos iniciales e iconos:

| `type` | `icon` |
|---|---|
| `reporte` | `flag` |
| `en_camino`, `cancelo_camino` | `walking` |
| `llegada`, `rescatado` | `check` |
| `custodia_asignada`, `hogar_temporal`, `adoptado`, `historia_publicada` | `home` |
| `atencion_vet` | `med` |
| `foto_evolucion` | `eye` |
| `caso_reabierto`, `caso_cerrado` | `flag` |

El cliente debe conservar un fallback visual para tipos futuros, pero nunca
inferir una transición a partir del icono.

### 3.7 `CaseSummary`

Es el shape de `/cases/nearby` y de eventos de zona:

```json
{
  "id": 42,
  "version": 7,
  "title": "Perro herido en El Prado",
  "status": "en_camino",
  "resolution": null,
  "urgency": "critico",
  "species": "perro",
  "tags": ["herido", "asustado"],
  "mapLocation": {
    "lat": 10.9441,
    "lng": -74.7707,
    "geohash": "d2g66",
    "areaLabel": "El Prado, Barranquilla",
    "precision": "aproximada"
  },
  "cover": {
    "id": "9a75f06a-fd48-456b-85db-1969c46e76f7",
    "url": "https://cdn.lolo.co/cases/42/cover.webp",
    "thumbnailUrl": "https://cdn.lolo.co/cases/42/cover-thumb.webp",
    "widthPx": 1200,
    "heightPx": 900
  },
  "reporter": {
    "id": 7,
    "name": "Valeria",
    "avatarUrl": null
  },
  "distanceM": 810,
  "comingCount": 1,
  "createdAt": "2026-07-29T14:00:00.000Z",
  "updatedAt": "2026-07-29T14:03:00.000Z",
  "lastEventSeq": 2
}
```

`cover` puede ser `null`. `distanceM` solo se garantiza cuando la consulta
incluye coordenadas del observador; de lo contrario es `null`.

### 3.8 `CaseDetail`

Extiende `CaseSummary` y agrega:

```json
{
  "location": {
    "lat": 10.9447,
    "lng": -74.7713,
    "address": "Carrera 46 #53-15, Barranquilla",
    "geohash": "d2g66",
    "accuracyM": 18,
    "addressSource": "reverse_geocoded"
  },
  "description": "Cojea de la pata trasera.",
  "participants": [],
  "recentEvents": [],
  "mediaPreview": [],
  "careAnchorAt": null,
  "rescuedAt": null,
  "fosteredAt": null,
  "adoptedAt": null,
  "closedAt": null,
  "closureReason": null,
  "closedBy": null,
  "storyId": null,
  "lastActivityAt": "2026-07-29T14:10:00.000Z",
  "currentCustody": null,
  "openTaskCount": 0,
  "presence": {
    "otherViewersCount": 0,
    "observedAt": "2026-07-29T14:10:00.000Z"
  },
  "myContext": {
    "participantId": null,
    "roles": [],
    "attention": "al_dia",
    "nextAction": null,
    "unreadCoordinationCount": 0,
    "notificationMode": "inmediata",
    "archivedAt": null
  },
  "capabilities": [
    "chat",
    "coming",
    "comment",
    "react"
  ]
}
```

Reglas:

- `participants` es autoritativo y puede ser `[]`.
- `location` es canónica y autorizada; `mapLocation` es solo una proyección.
  Un reducer jamás copia una sobre la otra.
- `recentEvents` contiene hasta 50 eventos públicos, ordenados por `seq`
  ascendente.
- `mediaPreview` contiene hasta seis elementos listos.
- `currentCustody`, tareas y actividad reciente son proyecciones del servidor;
  el cliente no las deduce de la última foto.
- `presence.otherViewersCount` excluye las conexiones del destinatario. Es
  efímero, puede bajar a cero y no participa en `version` ni en `seq`; el
  cliente nunca resta uno por su cuenta.
- `myContext` depende del usuario del token y nunca se comparte entre sesiones.
- `closedAt` termina la coordinación operativa, no elimina el workspace ni su
  historial.
- `capabilities` se calcula para el usuario del token. Nunca sustituye la
  autorización del endpoint; permite pintar la UI correctamente.
- Un detalle `404` significa que el caso no existe o no es visible para ese
  usuario. No se filtra información sobre recursos privados.

### 3.9 Capacidades

```ts
type CaseCapability =
  | 'edit_case'
  | 'chat'
  | 'coming'
  | 'cancel_coming'
  | 'follow'
  | 'unfollow'
  | 'arrive'
  | 'rescue'
  | 'coordinate'
  | 'add_evolution_media'
  | 'add_update'
  | 'manage_tasks'
  | 'handoff_custody'
  | 'assign_foster_home'
  | 'mark_adopted'
  | 'publish_story'
  | 'close_case'
  | 'resolve'
  | 'reopen'
  | 'donate'
  | 'comment'
  | 'react';
```

---

## 4. Autenticación

### 4.1 `POST /auth/register`

```json
{
  "name": "Valeria Pérez",
  "email": "valeria@example.com",
  "password": "una-contraseña-segura"
}
```

Respuesta `201`: el mismo shape de login.

### 4.2 `POST /auth/login`

```json
{
  "email": "valeria@example.com",
  "password": "una-contraseña-segura"
}
```

```json
{
  "data": {
    "user": {
      "id": 7,
      "email": "valeria@example.com",
      "name": "Valeria Pérez",
      "role": "usuario",
      "avatarUrl": null
    },
    "accessToken": "eyJ…",
    "accessTokenExpiresAt": "2026-07-29T15:00:00.000Z",
    "refreshToken": "eyJ…",
    "refreshTokenExpiresAt": "2026-08-28T14:00:00.000Z"
  }
}
```

El cliente puede poblar auth con esta respuesta. `GET /auth/me` sigue siendo la
verificación canónica durante bootstrap.

### 4.3 `GET /auth/me`

Respuesta `200`:

```json
{
  "data": {
    "id": 7,
    "email": "valeria@example.com",
    "name": "Valeria Pérez",
    "role": "usuario",
    "avatarUrl": null
  }
}
```

### 4.4 `POST /auth/refresh`

```json
{
  "refreshToken": "eyJ…"
}
```

Devuelve access y refresh nuevos con ambas fechas de expiración. La rotación es
obligatoria y el token anterior conserva una ventana de gracia de 30 segundos
para solicitudes concurrentes.

### 4.5 `POST /auth/logout`

```json
{
  "refreshToken": "eyJ…"
}
```

```json
{
  "data": {
    "revoked": true
  }
}
```

Es idempotente: cerrar dos veces devuelve `200`.

---

## 5. Casos, máquina de estados y bandeja multi-caso

### 5.1 `GET /cases/nearby`

```text
GET /cases/nearby
  ?lat=10.9447
  &lng=-74.7713
  &radiusM=5000
  &status=avistado,en_camino,en_rescate
  &urgency=critico,urgente
  &cursor=<opaco>
  &limit=50
```

Validaciones:

- `lat` entre `-90` y `90`;
- `lng` entre `-180` y `180`;
- `radiusM` entre `100` y `50000`;
- sin `status`, excluye casos con `resolution` y casos cerrados;
- orden por urgencia, luego distancia y fecha.

Respuesta: colección de `CaseSummary`.
La hoja “casos en rescate” reutiliza este endpoint con
`status=en_camino,en_rescate`; no existe una segunda fuente `/cases/live`.

### 5.2 `GET /cases/:id`

Query opcional `viewerLat` y `viewerLng` para calcular `distanceM`. Respuesta
`CaseDetail`, `ETag: "v7"`.

### 5.3 `PATCH /cases/:id`

Requiere capacidad `edit_case` e `If-Match`.

```json
{
  "title": "Perro herido cerca del parque",
  "description": "Está debajo de un automóvil azul.",
  "urgency": "critico",
  "tags": ["herido", "asustado"],
  "location": {
    "lat": 10.9448,
    "lng": -74.7714,
    "address": "Carrera 46 #53-20, Barranquilla"
  }
}
```

Todos los campos son opcionales, pero debe venir al menos uno. No permite editar
`status`, `resolution`, participantes ni timestamps.
Cuando el usuario cambia `location.address`, el servidor fija
`addressSource = user`; el cliente no puede falsificar esa procedencia.

### 5.4 `POST /cases`

`multipart/form-data`, `Idempotency-Key` obligatorio.

| Parte | Tipo | Obligatoria | Regla |
|---|---|---:|---|
| `metadata` | JSON string | sí | schema de abajo |
| `photo` | file | sí | singular en todo v2 |

`metadata`:

```json
{
  "title": "Perro herido en El Prado",
  "description": "Cojea de la pata trasera.",
  "urgency": "critico",
  "species": "perro",
  "tags": ["herido", "asustado"],
  "location": {
    "lat": 10.9447,
    "lng": -74.7713,
    "address": "Carrera 46 #53-15, Barranquilla",
    "accuracyM": 18,
    "addressSource": "reverse_geocoded"
  },
  "capturedAt": "2026-07-29T14:00:00.000Z"
}
```

Validaciones:

- título `3..80` caracteres;
- descripción `0..1000`;
- máximo 10 tags, cada uno en snake_case y `1..40` caracteres;
- `location.accuracyM`, si existe, entre `0` y `5000`;
- `addressSource = user` solo se acepta después de una edición explícita;
- JPEG, PNG o WebP;
- máximo 5 MiB después de recibir bytes;
- dimensiones entre `320×320` y `6000×6000`;
- se elimina metadata EXIF sensible después de extraer `capturedAt`.

Transacción:

1. crea el caso `avistado`;
2. crea participante `reportante`;
3. almacena `case_media(kind='reporte')` y asigna cover;
4. crea evento `reporte` con `seq = 1`;
5. calcula geohash y versión;
6. confirma;
7. emite `zone:caseUpserted`.

Respuesta `201`: `CaseDetail`.

### 5.5 `GET /cases/:id/events`

```text
GET /cases/42/events?afterSeq=17&limit=100
```

Devuelve eventos con `seq > afterSeq`, ascendentes. Si `afterSeq` es mayor que
`lastEventSeq`, devuelve `[]`; si es demasiado antiguo y los eventos ya fueron
archivados, devuelve `409 EVENT_CURSOR_EXPIRED` y obliga a refrescar el detalle.

### 5.6 Respuesta común de transición

Todos los endpoints de transición devuelven:

```json
{
  "data": {
    "case": {},
    "event": {},
    "changed": true
  },
  "meta": {
    "replayed": false
  }
}
```

`event` es `null` y `changed` es `false` cuando la operación ya estaba aplicada.

### 5.7 `POST /cases/:id/coming`

Capacidad: `coming`. Idempotencia natural por `(caseId, userId, rescatista)`;
se acepta `Idempotency-Key` para replay exacto.

```json
{
  "etaSeconds": 240,
  "travelMode": "a_pie"
}
```

Ambos campos son opcionales. Efectos:

- upsert del participante a `en_camino`;
- primer participante activo deriva `status = en_camino`;
- solo la primera activación crea evento `en_camino`;
- emite `case:comingChanged`, `case:statusChanged` si cambió el estado y
  `zone:caseUpserted`.

Repetirlo devuelve `200`, no `409`.

### 5.8 `DELETE /cases/:id/coming`

Capacidad: `cancel_coming`.

Marca el participante `cancelado`, crea `cancelo_camino` una vez y recalcula el
estado temprano. Si no queda nadie `en_camino` ni `en_sitio`, vuelve a
`avistado`. Devuelve `200` incluso si ya estaba cancelado.

### 5.9 `POST /cases/:id/arrived`

Capacidad: `arrive`.

Body vacío `{}`. Si el participante no existe, lo crea implícitamente y registra
los eventos necesarios dentro de la misma transacción. Queda `en_sitio` y el
caso deriva a `en_rescate`.

### 5.10 `POST /cases/:id/rescue`

Capacidad: `rescue`. `Idempotency-Key` obligatorio.

```json
{
  "note": "Está a salvo y va camino a la veterinaria."
}
```

`note` es opcional. Sella `rescuedAt` y `careAnchorAt`, completa participantes
en sitio, crea evento `rescatado` y emite `case:statusChanged`.

Repetirlo conserva el primer `rescuedAt` y no duplica eventos.

### 5.11 `POST /cases/:id/foster-home`

Capacidad: `assign_foster_home`. `Idempotency-Key` obligatorio.

```json
{
  "holder": {
    "type": "user",
    "id": 21
  },
  "note": "Puede quedarse durante dos semanas."
}
```

`holder.type` es `user` u `organization`. Requiere `rescuedAt`. Cierra la
custodia previa, crea una nueva, sella `fosteredAt` la primera vez y emite los
eventos `custodia_asignada` y `hogar_temporal`.

### 5.12 `POST /cases/:id/adopted`

Capacidad: `mark_adopted`. `Idempotency-Key` obligatorio.

```json
{
  "adopterUserId": 33,
  "note": "Adopción verificada por la fundación."
}
```

Requiere `rescuedAt`, completa una adopción, cierra la custodia activa, sella
`adoptedAt` y crea evento `adoptado`.

### 5.13 `POST /cases/:id/resolve`

Capacidad: `resolve`. `Idempotency-Key` obligatorio.

```json
{
  "resolution": "no_encontrado",
  "note": "Se recorrió la zona durante tres horas sin encontrarlo.",
  "duplicateCaseId": null
}
```

No cambia `status`; escribe `resolution`, el mismo `closureReason`, `closedAt`,
`closedBy` y una fila `case_closures`; cancela participantes activos, deja la
coordinación en lectura y crea `caso_cerrado`. Por defecto se excluye de
`/nearby` y emite `zone:caseRemoved`.
`duplicateCaseId` es obligatorio solo cuando `resolution = duplicado` y debe
apuntar a un caso visible existente.

### 5.14 `POST /cases/:id/reopen`

Capacidad: `reopen`. `Idempotency-Key` obligatorio.

```json
{
  "reason": "El animal volvió a ser visto en la misma zona."
}
```

El mismo actor responsable puede reabrir durante siete días; después solo
moderación.
Deshace el último cierre reversible, incrementa versión y crea
`caso_reabierto`. Nunca borra eventos anteriores.

### 5.15 `GET /users/me/cases`

Es la fuente de `Mis casos`. No equivale a nearby y no depende de la ubicación.

```text
GET /users/me/cases?bucket=requiere_accion,activo&role=rescatista&cursor=<opaco>&limit=30
```

Buckets permitidos: `requiere_accion`, `activo`, `siguiendo`, `cerrado`. La
respuesta se ordena por atención y después por `lastActivityAt` descendente:

```json
{
  "data": [
    {
      "case": {},
      "myRoles": ["rescatista"],
      "attention": "requiere_accion",
      "nextAction": {
        "type": "actualizar_progreso",
        "label": "Contar cómo sigue",
        "dueAt": "2026-08-01T14:00:00.000Z"
      },
      "unreadCoordinationCount": 3,
      "currentCustodian": {},
      "lastActivityAt": "2026-07-31T15:00:00.000Z",
      "lastUpdateAt": "2026-07-30T10:00:00.000Z",
      "notificationMode": "inmediata",
      "archivedAt": null
    }
  ],
  "meta": {
    "nextCursor": null,
    "hasMore": false
  }
}
```

`attention` y `nextAction` son proyecciones server-side. Inactividad puede
producir una tarea de seguimiento, pero nunca cierra un caso.

### 5.16 `PATCH /users/me/cases/:id/preferences`

Cambia solo la experiencia del usuario; no muta el caso:

```json
{
  "notificationMode": "resumen_diario",
  "archived": false
}
```

Archivar retira la tarjeta de los buckets activos de ese usuario. Silenciar
conserva menciones críticas y cambios de custodia, salvo una preferencia de
seguridad administrada por moderación.

### 5.17 Seguir un caso sin asumir el rescate

```text
PUT    /cases/:id/follow
DELETE /cases/:id/follow
```

`PUT` requiere capacidad `follow`; `DELETE`, `unfollow`. Ambas operaciones son
idempotentes. Seguir crea o reactiva un participante con `role = seguidor` y
`state = interesado`; dejar de seguir lo cancela. Ninguna operación:

- cambia `CaseStatus`;
- altera `comingCount`;
- concede acceso a la coordinación privada;
- crea presencia en el room del detalle.

La respuesta `200` devuelve `{ case, myContext, changed }`. No crea
`CaseEvent`: seguir es una relación personal, no un hecho de la historia del
animal. El caso aparece o desaparece del bucket `siguiendo` de
`GET /users/me/cases`.

### 5.18 `GET /users/me/activity`

Es una proyección personal de hechos relevantes, no una copia completa de
`case_events` ni de la auditoría operativa.

```text
GET /users/me/activity?unreadOnly=false&cursor=<opaco>&limit=50
```

```json
{
  "data": [
    {
      "id": "4d61b76a-4874-46e2-9769-4dc3d55ba97f",
      "case": {},
      "type": "coordination_mention",
      "actor": {
        "id": 21,
        "name": "Valeria",
        "avatarUrl": null
      },
      "text": "Valeria te mencionó en el grupo del caso.",
      "priority": "alta",
      "occurredAt": "2026-07-30T15:10:00.000Z",
      "readAt": null,
      "route": "/case/42/coordination",
      "eventSeq": 12
    }
  ],
  "meta": {
    "nextCursor": null,
    "hasMore": false,
    "unreadCount": 1
  }
}
```

Tipos iniciales: `case_status_changed`, `participant_joined`,
`coordination_mention`, `task_assigned`, `task_due`, `custody_changed`,
`update_added`, `followed_case_updated`, `case_closed` y `case_reopened`.
La proyección se deduplica por destinatario y hecho de dominio, nunca incluye la
propia acción como novedad y respeta la visibilidad del caso.

### 5.19 `PUT /users/me/activity/read`

```json
{
  "ids": [
    "4d61b76a-4874-46e2-9769-4dc3d55ba97f"
  ]
}
```

Acepta hasta 100 ids pertenecientes al usuario y marca lectura de manera
idempotente. Responde con `readIds` y `unreadCount` canónico. Leer actividad no
marca como leídos los mensajes de coordinación; ese cursor se controla con
`PUT /cases/:id/coordination/read`.

---

## 6. Media, evolución, seguimiento, comunidad, historia, cierre y donaciones

### 6.1 `GET /cases/:id/media`

```text
GET /cases/42/media?kind=evolucion,historia&cursor=<opaco>&limit=30
```

Devuelve `Media[]` ordenado por `createdAt` ascendente para el mosaico. El
cliente calcula “Día N” desde `case.careAnchorAt`.

### 6.2 `POST /cases/:id/media`

Capacidad: `add_evolution_media`. `multipart/form-data`,
`Idempotency-Key` obligatorio.

| Parte | Tipo | Obligatoria |
|---|---|---:|
| `metadata` | JSON string | sí |
| `photo` | file | sí |

```json
{
  "kind": "evolucion",
  "caption": "Ya está comiendo por su cuenta.",
  "label": "Primeros cuidados",
  "capturedAt": "2026-07-29T14:10:00.000Z"
}
```

Desde este endpoint el cliente solo puede crear `evolucion`; `reporte`,
`historia` y `evidencia_vet` pertenecen a sus operaciones atómicas.

Respuesta `201`:

```json
{
  "data": {
    "media": {},
    "event": {},
    "caseVersion": 9
  }
}
```

Emite `case:mediaAdded`.

### 6.3 `GET /cases/:id/comments`

Colección paginada:

```json
{
  "id": "8265db8d-dff5-48ea-8299-d924fa4c4319",
  "author": {
    "id": 9,
    "name": "Sofía M.",
    "avatarUrl": null
  },
  "text": "Qué alegría ver su recuperación.",
  "createdAt": "2026-07-29T15:00:00.000Z",
  "editedAt": null
}
```

### 6.4 `POST /cases/:id/comments`

Capacidad: `comment`. `Idempotency-Key` obligatorio.

```json
{
  "text": "Qué alegría ver su recuperación."
}
```

Texto `1..500`. Respuesta `201` con el comentario creado.

### 6.5 `PUT /cases/:id/reactions/me`

Capacidad: `react`.

```json
{
  "reaction": "corazon"
}
```

Reacciones iniciales: `corazon`, `apoyo`, `celebrar`. Es un upsert idempotente.
`DELETE /cases/:id/reactions/me` elimina la reacción y devuelve los conteos.

### 6.6 `POST /cases/:id/stories`

Capacidad: `publish_story`. `multipart/form-data`,
`Idempotency-Key` obligatorio.

| Parte | Tipo | Obligatoria |
|---|---|---:|
| `metadata` | JSON string | sí |
| `photo` | file | sí |

```json
{
  "caption": "Después de semanas de cuidados, encontró un hogar.",
  "capturedAt": "2026-07-29T16:00:00.000Z"
}
```

Precondiciones:

- estado `rescatado`, `hogar_temporal` o `adoptado`;
- no existe una historia publicada.

Transacción:

1. crea media `historia`;
2. crea `case_story`;
3. crea evento `historia_publicada`;
4. confirma;
5. emite `case:storyPublished`.

**No cambia el estado, no sella `closedAt` y no retira el caso de la bandeja.**
La historia describe la realidad ya registrada; no inventa una adopción ni
termina la coordinación del equipo.

Respuesta `201`:

```json
{
  "data": {
    "story": {
      "id": "7ce9f91b-d009-4bc0-a9cb-a4489b8658f2",
      "caseId": 42,
      "cover": {},
      "caption": "Después de semanas de cuidados, encontró un hogar.",
      "publicUrl": "https://lolo.co/stories/7ce9f91b-d009-4bc0-a9cb-a4489b8658f2",
      "publishedAt": "2026-07-29T16:01:00.000Z"
    },
    "case": {}
  }
}
```

### 6.7 Historias públicas

```text
GET /stories?cursor=<opaco>&limit=30
GET /stories/:storyId
```

Solo devuelve historias publicadas y media aprobada.

### 6.8 `GET /cases/:id/donation-campaign`

Lectura pública. Una campaña es opcional; si no existe, responde
`{ "data": null }`.

```json
{
  "data": {
    "id": "fd0736ea-9747-483a-a271-4b7fce1227db",
    "caseId": 42,
    "status": "activa",
    "title": "Gastos veterinarios",
    "currency": "COP",
    "goalCents": 45000000,
    "raisedCents": 18000000,
    "donorCount": 23,
    "minimumDonationCents": 500000,
    "beneficiary": {
      "type": "organization",
      "id": 31,
      "name": "Fundación Huellas"
    },
    "createdAt": "2026-07-29T14:30:00.000Z",
    "updatedAt": "2026-07-29T16:00:00.000Z"
  }
}
```

Estados: `activa`, `pausada`, `financiada`, `cerrada`.
`goalCents` y `raisedCents` nunca se calculan en el cliente.

### 6.9 `POST /donation-campaigns/:id/checkout-sessions`

Capacidad: `donate`. `Idempotency-Key` obligatorio.

```json
{
  "amountCents": 500000,
  "currency": "COP",
  "anonymous": false,
  "returnUrl": "lolo://case/42?payment=return",
  "cancelUrl": "lolo://case/42?payment=cancel"
}
```

Respuesta `201`:

```json
{
  "data": {
    "id": "f6948c0f-7878-4d70-82a4-68639adeb033",
    "checkoutUrl": "https://pay.example.com/session/f6948c0f",
    "expiresAt": "2026-07-29T16:30:00.000Z"
  }
}
```

El cliente abre `checkoutUrl` y trata el retorno como **pendiente**, nunca como
pago confirmado. Solo un webhook verificado actualiza `raisedCents` y
`donorCount`; después el backend emite `case:donationChanged`.
`returnUrl` y `cancelUrl` deben pertenecer al scheme `lolo://` o a un dominio
universal-link permitido; cualquier otro origen devuelve `422`.

### 6.10 `GET /cases/:id/updates`

Colección paginada de seguimiento longitudinal, ordenada por `occurredAt`
descendente:

```text
GET /cases/42/updates?visibility=equipo,publica&cursor=<opaco>&limit=30
```

```json
{
  "id": "f11fcaea-9502-46dd-85dd-c1cdff7db5ae",
  "caseId": 42,
  "kind": "estado_general",
  "author": {
    "id": 15,
    "name": "Carlos R.",
    "avatarUrl": null
  },
  "text": "Ya está comiendo por su cuenta.",
  "condition": "mejorando",
  "media": [],
  "visibility": "equipo",
  "occurredAt": "2026-08-01T14:00:00.000Z",
  "createdAt": "2026-08-01T14:02:00.000Z"
}
```

`visibility=equipo` exige ser participante autorizado. Una actualización
pública puede aparecer en la evolución y recibir comentarios; no expone la
conversación del equipo.

### 6.11 `POST /cases/:id/updates`

Capacidad: `add_update`. Acepta `multipart/form-data`, con `metadata` obligatorio
y `photos[]` opcional. `Idempotency-Key` obligatorio.

```json
{
  "kind": "atencion_veterinaria",
  "text": "La veterinaria indicó reposo durante tres días.",
  "condition": "estable",
  "visibility": "equipo",
  "occurredAt": "2026-08-01T13:40:00.000Z",
  "completedTaskIds": ["9241156d-36db-43f0-937f-a06bb953ce80"]
}
```

La transacción crea `CaseUpdate`, media si existe, evento
`actualizacion_publicada`, completa tareas vinculadas y actualiza
`lastActivityAt`. No cambia `CaseStatus` por inferencia.

### 6.12 Tareas del caso

```text
GET  /cases/:id/tasks?status=pendiente,en_progreso
POST /cases/:id/tasks
PATCH /cases/:id/tasks/:taskId
```

Crear y mutar requiere `manage_tasks` e `Idempotency-Key`.

```json
{
  "type": "actualizar_progreso",
  "title": "Contar cómo sigue después de la consulta",
  "assignedToUserId": 15,
  "dueAt": "2026-08-03T14:00:00.000Z"
}
```

El `PATCH` acepta `status`, `assignedToUserId` y `dueAt`, con control
`If-Match-Version`. Completar una tarea puede referenciar
`completedByUpdateId`; nunca cambia por sí solo el estado del animal.

### 6.13 `POST /cases/:id/custody-handoffs`

Capacidad: `handoff_custody`. `Idempotency-Key` obligatorio.

```json
{
  "holder": {
    "type": "user",
    "id": 21
  },
  "kind": "hogar_temporal",
  "note": "Lo recibirá durante las próximas dos semanas."
}
```

Cierra la custodia activa y crea la nueva en una transacción. Produce eventos
`custodia_finalizada` y `custodia_asignada`; el historial anterior nunca se
sobrescribe.

### 6.14 `POST /cases/:id/close`

Capacidad: `close_case`. JSON, no multipart. `Idempotency-Key` obligatorio.

```json
{
  "reason": "custodia_estable",
  "summary": "Quedó bajo cuidado permanente de la fundación.",
  "finalUpdateId": "f11fcaea-9502-46dd-85dd-c1cdff7db5ae"
}
```

Precondiciones:

- razón perteneciente a `CaseStableClosureReason` y consistente con `status`;
- ningún pendiente crítico abierto;
- si el animal fue rescatado, existe custodia o destino verificable;
- el actor conserva `close_case`;
- el caso no está cerrado.

Transacción:

1. valida estado, destino, custodia y tareas;
2. sella `closedAt`, `closureReason` y `closedBy`;
3. cambia la coordinación grupal a solo lectura;
4. crea evento `caso_cerrado`;
5. actualiza la proyección `Mis casos` de participantes;
6. confirma y publica outbox.

Respuesta `200` con `case`, `event` y `changed`. No exige foto, no publica una
historia y no cambia `status`. Los desenlaces de `CaseResolution` usan
`POST /cases/:id/resolve`, no este endpoint.

El sistema puede crear recordatorios por inactividad, pero nunca invoca este
endpoint automáticamente.

---

## 7. Plan de rescate

El plan pertenece al dominio del caso, aunque pueda generarlo una IA. La ruta
canónica deja de ser `/ai/plan/:caseId`.

### 7.1 `PUT /cases/:id/rescue-plan`

Crea o devuelve idempotentemente el plan del usuario autenticado.

```json
{
  "data": {
    "id": "25fccf86-e2e2-4b2b-af56-53a55bf5ed20",
    "caseId": 42,
    "userId": 15,
    "version": 3,
    "currentStep": 1,
    "steps": [
      {
        "id": "approach",
        "title": "Acércate con calma",
        "description": "Agáchate, habla con suavidad y deja que te huela.",
        "icon": "hand",
        "status": "done"
      },
      {
        "id": "assess",
        "title": "Valora las heridas",
        "description": "Observa si sangra, respira con dificultad o no apoya una pata.",
        "icon": "eye",
        "status": "active"
      }
    ],
    "updatedAt": "2026-07-29T14:20:00.000Z"
  }
}
```

Siempre devuelve `200`; `meta.created` indica si fue nuevo.

### 7.2 `GET /cases/:id/rescue-plan`

Devuelve el mismo shape. `404 PLAN_NOT_FOUND` solo es válido si nunca se llamó
el `PUT`. El cliente no crea un plan canónico local.

### 7.3 `PATCH /cases/:id/rescue-plan/steps/:stepId`

```json
{
  "status": "done",
  "expectedPlanVersion": 3
}
```

El cliente solo puede escribir `done` o `skipped`; `active`, `next` y `pending`
son proyecciones del servidor.

Respuesta `200`:

```json
{
  "data": {
    "plan": {},
    "case": {},
    "transitionedToRescued": false
  }
}
```

- Una versión obsoleta devuelve `409 PLAN_VERSION_CONFLICT` con el plan actual.
- Marcar `done` el último paso de rescate puede ejecutar la transición
  `rescatado` en la misma transacción.
- Marcar el último paso como `skipped` **no** rescata automáticamente. El
  usuario debe confirmar `POST /cases/:id/rescue`.
- El cliente reemplaza su plan por la respuesta; no usa fire-and-forget.

---

## 8. Asistente privado, coordinación grupal e IA

### 8.1 Fuente de verdad del asistente privado

Hay una conversación privada con Lolo por `(caseId, userId)`. El servidor:

- recupera el contexto por `caseId`;
- persiste mensajes de usuario y asistente;
- asigna ids estables;
- mantiene orden por `createdAt`;
- decide cuánto historial entra al modelo;
- nunca confía en un `history[]` enviado por el cliente.

### 8.2 `GET /cases/:id/conversation`

```text
GET /cases/42/conversation?cursor=<opaco>&limit=50
```

```json
{
  "data": {
    "id": "e5643786-e076-4427-99e0-de5f09e3fa84",
    "caseId": 42,
    "userId": 15,
    "messages": [
      {
        "id": "43e2a14b-8907-4e69-91a6-68bfd23d05f8",
        "clientMessageId": null,
        "role": "assistant",
        "content": "Estoy aquí para guiarte.",
        "blocks": [
          {
            "type": "paragraph",
            "text": "Estoy aquí para guiarte."
          }
        ],
        "attachments": [],
        "cards": null,
        "createdAt": "2026-07-29T14:10:00.000Z"
      }
    ],
    "createdAt": "2026-07-29T14:10:00.000Z"
  },
  "meta": {
    "nextCursor": null,
    "hasMore": false
  }
}
```

Los mensajes vienen del más antiguo al más reciente. Si no existe conversación,
devuelve `200` con `messages: []`; v2 no usa un `404` como control de flujo.

`content` es el fallback textual completo para accesibilidad y clientes viejos.
`blocks` es la representación canónica para pintar la respuesta y admite:

```ts
type AssistantBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'list'; items: string[] }
  | { type: 'callout'; tone: 'info' | 'warning'; text: string };
```

El backend valida la estructura antes de persistirla. La UI no analiza texto
arbitrario ni divide una respuesta buscando encabezados del prompt como
`1. Saludo`. `cards` sigue siendo un arreglo aparte y una respuesta solo puede
referirse a una card cuando esa card existe.

### 8.3 `POST /cases/:id/conversation/messages`

Fallback REST y soporte para reintentos offline. `Idempotency-Key` obligatorio.

```json
{
  "clientMessageId": "1c15e230-e118-4cc4-90ac-10f34d817832",
  "content": "¿Cómo puedo acercarme sin asustarlo?",
  "attachmentIds": [],
  "generateReply": true
}
```

Respuesta `202`:

```json
{
  "data": {
    "message": {},
    "requestId": "2c8aa9ec-7cc7-44b4-8e36-5fbda0188a16",
    "status": "queued"
  }
}
```

El servidor persiste el mensaje del usuario una sola vez. El mensaje del
asistente siempre lo persiste el servidor; el cliente nunca hace POST con
`role: assistant`.

`content` puede estar vacío solo si existe al menos un `attachmentId`. Los
adjuntos deben pertenecer a la conversación privada del mismo usuario y caso.
El cliente no envía `history[]`; el servidor arma el contexto autorizado.

#### 8.3.1 `POST /cases/:id/conversation/attachments`

`multipart/form-data`, archivo singular bajo `attachment`; `Idempotency-Key`
obligatorio. Acepta JPEG, PNG o WebP, máximo 5 MiB y aplica las mismas reglas de
moderación y EXIF de §5.4.

Respuesta `201`:

```json
{
  "data": {
    "id": "adf51d47-8e50-42ce-9f18-b410168029c6",
    "kind": "image",
    "mimeType": "image/jpeg",
    "widthPx": 1200,
    "heightPx": 900,
    "thumbnailUrl": "https://cdn.lolo.co/private/...",
    "createdAt": "2026-07-30T15:12:00.000Z"
  }
}
```

Las URLs son privadas, firmadas y renovables al volver a consultar la
conversación. Un adjunto del asistente privado nunca aparece en media pública,
coordinación o auditoría de cuerpos.

### 8.4 `POST /ai/analyze-photo`

`multipart/form-data`, archivo bajo `photo` singular.

```json
{
  "data": {
    "species": "perro",
    "urgency": "critico",
    "title": "Perro herido en El Prado",
    "description": "Perro mediano con una herida visible en la pata trasera.",
    "tags": ["herido", "asustado"],
    "confidence": {
      "species": 0.98,
      "urgency": 0.86
    }
  }
}
```

Tags permitidos inicialmente:

```text
herido · asustado · flaco · con_collar · perdido
```

El frontend traduce slugs a labels; nunca envía labels como valor canónico.

**Regla de `title`.** La sesión de campo del 30 de julio mostró que
el cliente fabrica el título recortando `description` a 35 caracteres, lo que
parte palabras y produce un título que no aporta nada
([`hallazgos-campo-rescate.md` §H1](hallazgos-campo-rescate.md)). El análisis
debe devolver además `title`: de 3 a 40 caracteres, sin punto final y que no sea
prefijo literal de `description`. Cuando el modelo no pueda cumplir esas reglas,
devuelve `title: null` y el cliente aplica una plantilla local.

### 8.5 Cards estructuradas

Veterinaria:

```json
{
  "type": "vets",
  "items": [
    {
      "organizationId": 31,
      "name": "Animal Care BAQ",
      "distanceM": 800,
      "tag": "aliado",
      "open": true,
      "phone": "+5751234567",
      "address": "Carrera 52 #72-15"
    }
  ]
}
```

Hogar temporal:

```json
{
  "type": "foster",
  "items": [
    {
      "organizationId": 44,
      "name": "Refugio Patitas",
      "distanceM": 1200,
      "tag": "verificado",
      "phone": "+573000000000"
    }
  ]
}
```

### 8.6 Coordinación grupal del caso

La coordinación es distinta del asistente privado y de los comentarios
públicos. Existe un thread por caso. Son miembros:

- reportante;
- rescatistas activos o completados;
- custodios actuales;
- veterinaria u organización invitada;
- moderación.

El rol `seguidor` no concede acceso automáticamente. Ningún mensaje del thread
se envía al modelo salvo una acción explícita, visible y autorizada.

```text
GET  /cases/:id/coordination/messages?cursor=<opaco>&limit=50
POST /cases/:id/coordination/messages
PUT  /cases/:id/coordination/read
```

Mensaje:

```json
{
  "id": "c4a38daf-e97e-4d2f-b0fb-7ad6dd37ef36",
  "caseId": 42,
  "clientMessageId": "0c22acc1-6752-4a2c-8117-195070707378",
  "author": {
    "id": 15,
    "name": "Carlos R.",
    "avatarUrl": null
  },
  "kind": "text",
  "text": "Ya salimos de la veterinaria. ¿Quién puede recibirlo esta noche?",
  "replyToMessageId": null,
  "mentions": [21],
  "attachments": [],
  "createdAt": "2026-08-01T14:10:00.000Z"
}
```

`POST` exige capacidad `coordinate`, `clientMessageId` e `Idempotency-Key`.
Persiste una sola vez y responde `201`; el socket repite el mismo `message.id`,
por lo que el cliente hace upsert.

`PUT /read` recibe:

```json
{
  "lastReadMessageId": "c4a38daf-e97e-4d2f-b0fb-7ad6dd37ef36"
}
```

El cursor solo avanza. La respuesta incluye `unreadCount` canónico. Al cerrar el
caso, leer continúa permitido y escribir devuelve `409 CASE_CLOSED`; reabrir
vuelve a habilitar el thread.

---

## 9. Socket.IO v2

### 9.1 Conexión

El cliente usa una variable independiente:

```text
EXPO_PUBLIC_SOCKET_URL=https://api.lolo.co
```

No deriva la URL quitando `/api` con una expresión regular.

```ts
io(SOCKET_URL, {
  auth: { token: accessToken, protocolVersion: 2 },
  transports: ['websocket'],
  reconnectionAttempts: Infinity
});
```

El servidor rechaza protocolos no soportados con `connect_error` que incluye
`error = SOCKET_PROTOCOL_UNSUPPORTED`.

### 9.2 Acknowledgement común

Toda orden cliente → servidor recibe ack:

```json
{
  "ok": true,
  "data": {}
}
```

o:

```json
{
  "ok": false,
  "error": {
    "code": "CASE_NOT_FOUND",
    "message": "No encontramos este caso."
  }
}
```

El cliente considera fallida una orden si no recibe ack en 10 segundos.

### 9.3 Cliente → servidor

| Evento | Payload | Resultado |
|---|---|---|
| `auth:refresh` | `{ token }` | reautentica el socket sin perder rooms |
| `case:join` | `{ caseId, afterSeq? }` | une a `case:{id}` y devuelve presencia + eventos faltantes |
| `case:leave` | `{ caseId }` | sale del room |
| `zone:subscribe` | `{ center:{lat,lng}, radiusM }` | el servidor calcula geohashes y vecinos |
| `ai:rescueStart` | `{ caseId, requestId }` | saluda solo si la conversación está vacía |
| `ai:chat` | `{ caseId, requestId, clientMessageId, content, attachmentIds[] }` | persiste, genera y transmite respuesta; el servidor arma el historial |

`zone:subscribe` reemplaza la lista de geohashes calculada por el dispositivo.
Así el borde de una celda no pierde casos y el servidor controla la precisión.

### 9.4 Servidor → cliente

| Evento | Campos obligatorios |
|---|---|
| `case:viewersChanged` | `caseId`, `otherViewersCount`, `observedAt` |
| `case:comingChanged` | `caseId`, `seq`, `version`, `comingCount`, `participants` |
| `case:statusChanged` | `caseId`, `seq`, `version`, `oldStatus`, `newStatus`, `event` |
| `case:mediaAdded` | `caseId`, `seq`, `version`, `media`, `event` |
| `case:updateAdded` | `caseId`, `seq`, `version`, `update`, `event` |
| `case:taskChanged` | `caseId`, `seq`, `version`, `task`, `attention` |
| `case:custodyChanged` | `caseId`, `seq`, `version`, `currentCustody`, `event` |
| `case:coordinationMessage` | `caseId`, `message` |
| `case:coordinationRead` | `caseId`, `userId`, `lastReadMessageId` |
| `case:storyPublished` | `caseId`, `seq`, `version`, `storyId`, `event` |
| `case:closed` | `caseId`, `seq`, `version`, `closureReason`, `event` |
| `case:reopened` | `caseId`, `seq`, `version`, `event` |
| `user:activityAdded` | `activity`, `unreadCount` |
| `user:caseInboxChanged` | `caseId`, `attention`, `nextAction`, `unreadCoordinationCount` |
| `case:donationChanged` | `caseId`, `campaignId`, `raisedCents`, `donorCount`, `observedAt` |
| `zone:caseUpserted` | `case: CaseSummary` |
| `zone:caseRemoved` | `caseId`, `version`, `reason` |
| `ai:start` | `caseId`, `requestId` |
| `ai:chunk` | `caseId`, `requestId`, `index`, `delta` |
| `ai:done` | `caseId`, `requestId`, `messageId`, `reply`, `blocks`, `cards`, `model` |
| `ai:error` | `caseId`, `requestId`, `code`, `message`, `retryable` |
| `ai:history` | `caseId`, `messages[]` ascendentes |
| `ai:planUpdated` | `caseId`, `plan` |
| `auth:reauthRequired` | `reason` |

Ejemplo:

```json
{
  "caseId": 42,
  "seq": 8,
  "version": 11,
  "oldStatus": "en_rescate",
  "newStatus": "rescatado",
  "event": {}
}
```

### 9.5 Orden, huecos y reconexión

El cliente conserva `lastEventSeq` por caso:

- `seq === last + 1`: aplica el evento;
- `seq <= last`: ignora como duplicado;
- `seq > last + 1`: pausa la aplicación incremental, pide
  `GET /cases/:id/events?afterSeq=last` y después continúa;
- al reconectar, `case:join { afterSeq: last }` puede devolver los eventos
  faltantes en el ack.

Los contadores de presencia son efímeros, no usan `seq` y deben expirar en el
cliente cuando el socket se desconecta.

Los eventos `user:*` llegan por un room privado asociado al JWT. No requieren
hacer `case:join` de todos los casos: esa práctica inflaría la presencia y
expondría rooms innecesarios. `case:join` queda reservado al detalle que el
usuario realmente está viendo.

`zone:caseRemoved` elimina el pin de una suscripción activa cuando el caso se
cierra, se resuelve o deja de cumplir sus filtros. No borra el detalle en caché.

### 9.6 Renovación del token

Después de `POST /auth/refresh`, el cliente:

1. actualiza storage y Redux;
2. emite `auth:refresh { token }`;
3. si el ack falla, reconecta con el token nuevo;
4. vuelve a unir rooms y resincroniza por `seq`.

---

## 10. Push notifications

### 10.1 `POST /devices/push-tokens`

Upsert por `(userId, installationId, token)`.

```json
{
  "installationId": "2516f86d-7220-4f0b-82fc-cf531847439b",
  "provider": "expo",
  "token": "ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]",
  "platform": "android",
  "appVersion": "1.0.0",
  "locale": "es-CO",
  "timezone": "America/Bogota"
}
```

Respuesta `200` con el registro. El token se asocia al usuario del JWT, nunca a
un `userId` enviado.

`DELETE /devices/push-tokens/:installationId` desactiva la instalación al
cerrar sesión y responde `204`. Es idempotente: una instalación ya desactivada
también responde `204`.

### 10.2 Payload

```json
{
  "title": "Actualización del rescate",
  "body": "El caso de Perro herido en El Prado cambió a rescatado.",
  "data": {
    "type": "case_status_changed",
    "caseId": 42,
    "route": "/case/42",
    "eventSeq": 8
  }
}
```

Rutas públicas de deep link:

```text
lolo://case/42
lolo://case/42/evolution
lolo://chat?caseId=42
```

El cliente trata la notificación como una pista: al abrir, pide el recurso por
id. Nunca asume que el payload contiene el estado completo.

### 10.3 Eventos que notifican

- caso nuevo crítico en una zona seguida;
- cambio a `en_camino`, `en_rescate` o `rescatado` para reportante y
  participantes;
- nueva foto de evolución;
- mención o respuesta en la coordinación del equipo;
- tarea asignada, vencida o reasignada;
- cambio de custodia;
- solicitud de actualización después de un intervalo configurable;
- historia publicada;
- caso cerrado o reabierto;
- respuesta de IA terminada si la app pasó a segundo plano.

Cada caso permite `inmediata`, `resumen_diario` o `silenciada`. La decisión
inicial de canal es:

| Hecho | Push | Actividad in-app |
|---|---|---|
| mención directa, tarea crítica asignada o vencida | inmediata | sí |
| cambio de custodia, `rescatado`, cierre o reapertura | inmediata para responsables | sí |
| nuevo mensaje sin mención, avance público o recordatorio no crítico | según preferencia o resumen | sí |
| presencia, personas viendo, reacción o cambio menor | no | opcional y agregado |
| acción creada por el mismo destinatario | no | no como no leída |

Una preferencia `silenciada` conserva únicamente alertas de seguridad definidas
por política. El backend deduplica por destinatario, caso y hecho; una misma
transacción no produce push, banner y actividad duplicados con ids distintos.

---

## 11. Derivación de estado

Orden de precedencia:

```text
adoptedAt != null                              -> adoptado
fosteredAt != null                             -> hogar_temporal
rescuedAt != null                              -> rescatado
existe rescatista state=en_sitio               -> en_rescate
existe rescatista state=en_camino              -> en_camino
de lo contrario                                -> avistado
```

`resolution` y `closedAt` controlan visibilidad y cierre, no reemplazan
`status`. Un caso `adoptado` puede continuar abierto durante un seguimiento;
un caso `rescatado` puede cerrarse con custodia estable sin fingir adopción.

| Desde | Acción | Hacia | Reversible |
|---|---|---|---|
| `avistado` | primer `coming` | `en_camino` | sí, al cancelar |
| `en_camino` | último cancelado | `avistado` | derivado |
| `avistado` o `en_camino` | `arrived` | `en_rescate` | sí antes del latch |
| `en_rescate` | `rescue` o último paso `done` | `rescatado` | solo `reopen` autorizado |
| `rescatado` | `foster-home` | `hogar_temporal` | solo `reopen` autorizado |
| `rescatado` u `hogar_temporal` | `adopted` | `adoptado` | solo `reopen` autorizado |

---

## 12. Transacciones e idempotencia

| Operación | Unidad atómica | Segunda ejecución |
|---|---|---|
| crear caso | caso + reportante + cover + evento | replay del `201` |
| `coming` | participante + estado derivado + evento | `200`, sin duplicar |
| cancelar | participante + recompute + evento | `200`, sin duplicar |
| `arrived` | participante implícito + llegada + estado | `200`, sin duplicar |
| `rescue` | latch + participantes + evento | `200`, conserva timestamp |
| paso final `done` | paso + plan + latch opcional + evento | replay del plan |
| media evolución | objeto + fila media + evento | replay del `201` |
| actualización | update + media opcional + tareas + evento | replay del `201` |
| tarea | tarea + atención derivada + outbox | mismo recurso |
| mensaje de coordinación | mensaje + no leídos + outbox | mismo `messageId` |
| relevo de custodia | cierre anterior + custodia nueva + eventos | `200`, sin duplicar |
| hogar/adopción | custodia/adopción + latch + eventos | `200`, sin duplicar |
| historia | media final + historia + evento | replay del `201` |
| cierre | latch + razón + thread en lectura + evento | replay del `200` |
| checkout | sesión del proveedor asociada a la clave | misma URL mientras siga vigente |
| mensaje | mensaje de usuario + job IA | mismo `messageId` y `requestId` |

Los eventos Socket.IO se emiten **después del commit**. Un outbox transaccional
garantiza reintento; nunca se emite un cambio que luego haga rollback.

### 12.1 Auditoría en base de datos

Toda interacción REST, Socket.IO o job obtiene `interactionId`. Para mutaciones,
la fila de auditoría registra:

- `requestId`, `interactionId` e `Idempotency-Key`;
- actor, `caseId`, canal, acción y plantilla de ruta;
- éxito, error o replay, código y duración;
- versión del caso antes/después y rango de `seq`;
- ids y versiones de entidades cambiadas.

`case_events` continúa siendo el timeline de producto. `interaction_audit` es
operativo y tiene retención limitada. No guarda cuerpos completos, passwords,
tokens, texto de mensajes, notas privadas, bytes, URIs locales ni coordenadas
exactas.

Las respuestas incluyen `X-Interaction-Id`; eventos de outbox conservan el
mismo valor. Un error con rollback también se audita, con
`changedEntities: []`.

La traza opcional del cliente correlaciona `clientRunId` y `clientEventId`, pero
nunca sube snapshots completos de Redux. Este contrato permite seguir:

```text
intención del usuario → request → transacción → case version/seq → outbox/socket
```

---

## 13. Catálogo mínimo de errores

| Código | HTTP | Cuándo |
|---|---:|---|
| `AUTH_INVALID_CREDENTIALS` | 401 | email o contraseña incorrectos |
| `AUTH_TOKEN_EXPIRED` | 401 | access token vencido |
| `AUTH_REFRESH_REVOKED` | 401 | refresh inválido |
| `VALIDATION_ERROR` | 422 | body semánticamente inválido |
| `CASE_NOT_FOUND` | 404 | caso inexistente o invisible |
| `CASE_ACTION_FORBIDDEN` | 403 | falta capacidad |
| `CASE_INVALID_TRANSITION` | 409 | estado no permite la acción |
| `CASE_VERSION_CONFLICT` | 409 | `If-Match` obsoleto |
| `IDEMPOTENCY_KEY_REQUIRED` | 400 | falta header obligatorio |
| `IDEMPOTENCY_KEY_REUSED` | 409 | misma clave, contenido distinto |
| `MEDIA_TOO_LARGE` | 413 | supera 5 MiB |
| `MEDIA_TYPE_UNSUPPORTED` | 415 | MIME no permitido |
| `MEDIA_DIMENSIONS_INVALID` | 422 | dimensiones fuera del rango |
| `ATTACHMENT_NOT_FOUND` | 404 | adjunto privado inexistente o no visible |
| `ATTACHMENT_NOT_READY` | 409 | adjunto aún no terminó de procesarse |
| `PLAN_NOT_FOUND` | 404 | plan aún no creado |
| `PLAN_VERSION_CONFLICT` | 409 | versión de plan obsoleta |
| `EVENT_CURSOR_EXPIRED` | 409 | exige snapshot completo |
| `AI_UNAVAILABLE` | 503 | proveedor de IA caído |
| `AI_RATE_LIMITED` | 429 | límite de generación |
| `DONATION_CAMPAIGN_INACTIVE` | 409 | campaña pausada, financiada o cerrada |
| `DONATION_AMOUNT_INVALID` | 422 | monto o moneda fuera de reglas |
| `CASE_CLOSE_BLOCKED` | 409 | faltan destino, custodia o tareas críticas por resolver |
| `CASE_CLOSED` | 409 | la coordinación o mutación requiere un caso abierto |
| `COORDINATION_FORBIDDEN` | 403 | el usuario no pertenece al equipo privado |
| `SOCKET_PROTOCOL_UNSUPPORTED` | 400 | versión de protocolo incompatible |

---

## 14. Autorización

El backend calcula `capabilities` y vuelve a validar al mutar.

Reglas mínimas:

- el reportante puede editar mientras el caso no esté rescatado;
- un usuario no puede marcar `coming` dos veces ni suplantar a otro;
- solo el propio participante puede cancelar su `coming`;
- `arrive` exige ser rescatista activo o reportante autorizado;
- `rescue` exige estar en sitio, ser reportante o moderador;
- hogar temporal y adopción exigen un actor responsable verificable;
- publicar historia exige reportante, rescatista principal, custodio o moderador;
- cerrar el caso exige `close_case`, destino explícito y ausencia de tareas
  críticas abiertas;
- solo miembros operativos ven la coordinación grupal; seguidores y
  comentaristas públicos no entran automáticamente;
- tareas y relevos de custodia exigen un participante responsable;
- donar exige cuenta real y campaña activa; el proveedor confirma el pago;
- `reopen` respeta actor, ventana y rol;
- asistente privado y plan están aislados por usuario; coordinación se aísla
  por membresía del caso;
- ids del body nunca sustituyen la identidad del JWT.

---

## 15. Migración desde el contrato heredado

| Heredado `/api` | V2 | Cambio del cliente |
|---|---|---|
| URL de socket derivada quitando `/api` | `EXPO_PUBLIC_SOCKET_URL` | configuración explícita |
| `{ data: BackendCase }` plano | `CaseSummary` y `CaseDetail` distintos | adapter por endpoint, merge por versión |
| `reporterId` + placeholder | `reporter: UserSummary` | elimina `Usuario #id` |
| `photos[]` + `photoUrls[]` | `cover` y `Media` | una sola entidad |
| `timeline[]` embebido | `recentEvents[]` + `/events` | no confundir con fotos |
| `GET /cases/:id/timeline` para fotos | `GET /cases/:id/media` | renombrar servicio y tipo |
| multipart con campos repetidos + `photos` | `metadata` JSON + `photo` | unificar constructor de form |
| tags como labels | slugs snake_case | separar valor y traducción |
| `radius=5` km | `radiusM=5000` | usar SI explícito |
| `POST /coming` sin body | body opcional con ETA y modo | enviar datos crudos |
| no existe cancelar | `DELETE /coming` | agregar CTA y listener |
| transición devuelve body ignorado | devuelve caso/evento canónicos | reemplazar Redux con respuesta |
| `/ai/plan/:caseId` + fallback local | `/cases/:id/rescue-plan` | `PUT` y backend como autoridad |
| paso fire-and-forget | PATCH devuelve plan | rollback o reemplazo |
| `POST /evolution` | `POST /media` | consumir `Media` devuelta |
| `/close` recibe `file://` en JSON | `/stories` multipart + `/close` JSON | separar publicación y cierre; subir bytes solo en la historia |
| cliente guarda mensajes assistant | servidor guarda ambos roles | eliminar doble escritura |
| `ai:chat.history[]` | request con `content` y `attachmentIds[]` | servidor arma historial |
| presencia total sin destinatario | `otherViewersCount` personalizado | eliminar la resta local |
| no existe seguir | `PUT/DELETE /cases/:id/follow` | separar espectador de rescatista |
| actividad dispersa | `/users/me/activity` + eventos `user:*` | bandeja y avisos sin hacer join global |
| no existe chat de participantes | `/coordination/messages` privado | separar equipo, IA y comentarios públicos |
| un solo caso implícito | `/users/me/cases` por atención | bandeja multi-caso y store normalizado |
| foto de evolución aislada | `/updates` con media opcional | modelar progreso, no solo imagen |
| IA sin `requestId` | todos los chunks correlacionados | filtrar por caso y request |
| `zone:subscribe` con geohash local | centro + radio | servidor expande celdas |
| eventos `case:newComing` / `case:cancelComing` | `case:comingChanged` con snapshot y `seq` | un solo reducer autoritativo |
| no existe evento para retirar un pin | `zone:caseRemoved` | separar ids cercanos de entidades en caché |
| tarjeta de donación fija y sin acción | campaña + checkout + webhook | pintar montos reales y no fingir pago |
| eventos heterogéneos sin secuencia | `seq` + `version` | detectar huecos y duplicados |
| push sin consumidor | `/devices/push-tokens` | registro, retry y deep links |

Compatibilidad temporal recomendada:

1. backend publica `/api/v2` sin retirar `/api`;
2. frontend agrega tipos y adapters v2;
3. se migra una pantalla por vez detrás de una variable de entorno;
4. se ejecutan los escenarios de §16;
5. se retira el fallback v1 y después `/api`.

---

## 16. Pruebas de aceptación

### Auth y sesión

- [ ] Login devuelve una identidad cuyo id coincide en usuario, reportante y participante.
- [ ] Dos refresh concurrentes no expulsan la sesión ni reutilizan indefinidamente el token viejo.
- [ ] Logout manual y forzado desactivan el push token y eliminan datos locales del usuario.
- [ ] Renovar el token reautentica o reconecta Socket.IO y recupera rooms.

### Reporte y mapa

- [ ] Crear con la misma `Idempotency-Key` después de timeout produce un solo caso, una foto y un evento.
- [ ] Crear sin la foto obligatoria devuelve `422` y no produce ningún efecto.
- [ ] Una validación, escritura o evento fallido no deja archivos, casos, puntos ni filas parciales.
- [ ] Foto > 5 MiB devuelve `413 MEDIA_TOO_LARGE`.
- [ ] El caso nuevo aparece por `zone:caseUpserted` con el mismo `version` que el `201`.
- [ ] Un caso al otro lado del borde de geohash llega si está dentro de `radiusM`.
- [ ] Create, detalle, nearby y evento de zona comparten el mismo `CaseSummary` para una versión dada.
- [ ] Nearby difumina `mapLocation` sin sobrescribir `location` canónica del detalle.
- [ ] Resolver o cerrar un caso emite `zone:caseRemoved` y retira el pin sin borrar su detalle.
- [ ] Un listado vacío no borra del caché un detalle abierto.
- [ ] La IA devuelve un título válido o `null`; nunca obliga al cliente a cortar la descripción.
- [ ] Una respuesta tardía de geocodificación o nearby no cambia la dirección canónica del detalle.

### Participantes y estados

- [ ] `coming` tres veces produce un participante y un evento.
- [ ] Cancelar al último rescatista lleva `en_camino → avistado` y contador `0`.
- [ ] `arrived` sin `coming` previo termina en `en_rescate`.
- [ ] Completar el último paso con `done` y llamar `/rescue` produce un solo latch y evento.
- [ ] Saltar el último paso no marca `rescatado` sin confirmación explícita.
- [ ] Hogar temporal y adopción crean custodia/adopción además de cambiar el estado.
- [ ] Resolver no agrega un séptimo valor a `status`.
- [ ] Seguir y dejar de seguir son idempotentes, no cambian el estado ni `comingCount`.

### Plan, chat e IA

- [ ] Dos usuarios en el mismo caso reciben planes y conversaciones aislados.
- [ ] Un conflicto de versión del plan devuelve el plan actual; la UI no conserva avance fantasma.
- [ ] Repetir un mensaje con el mismo `clientMessageId` no duplica burbuja ni generación.
- [ ] Cada chunk y final incluye el mismo `caseId` y `requestId`.
- [ ] El asistente queda persistido una sola vez y `ai:done.messageId` coincide con REST.
- [ ] El mensaje final incluye `blocks` validados y nunca expone encabezados del prompt.
- [ ] Una foto privada puede enviarse al asistente, reintentarse y no aparece en media pública.
- [ ] Abrir chat por deep link con Redux vacío genera respuesta contextual por `caseId`.
- [ ] Dos participantes autorizados ven el mismo thread de coordinación y un
  seguidor no puede leerlo.
- [ ] Repetir un mensaje grupal con el mismo `clientMessageId` produce una sola
  fila y una sola burbuja.
- [ ] Un mensaje del equipo no llega al modelo ni aparece como comentario
  público.
- [ ] El cursor de lectura solo avanza y el contador de no leídos converge
  después de reconectar.

### Evolución y cierre

- [ ] Galería vacía devuelve `[]` real y permite subir la primera foto.
- [ ] Subir media devuelve dimensiones y el mosaico usa la URL real.
- [ ] La fecha “Día N” cambia con `careAnchorAt`, no con un valor fijo.
- [ ] Un fallo de subida conserva un elemento reintentable, no lo presenta como confirmado.
- [ ] Publicar una actualización sin foto crea progreso y completa únicamente
  las tareas declaradas.
- [ ] Publicar una historia no cierra el caso ni cambia por sí solo a `adoptado`.
- [ ] Cerrar usa JSON canónico, no una URI local ni una foto obligatoria.
- [ ] Cerrar con tarea crítica abierta devuelve `CASE_CLOSE_BLOCKED` y no
  navega ni muta parcialmente.
- [ ] Un caso adoptado puede permanecer activo durante seguimiento y cerrarse
  después con `adopcion_confirmada`.
- [ ] Cerrar deja coordinación, actualizaciones y eventos consultables en modo
  lectura.
- [ ] Reabrir dentro de la ventana conserva todos los eventos y habilita de
  nuevo la coordinación.

### Mis casos y seguimiento longitudinal

- [ ] Un usuario con varios casos recibe buckets estables ordenados por atención.
- [ ] Nearby vacío no elimina sus casos activos de `GET /users/me/cases`.
- [ ] Mención, tarea vencida y relevo de custodia actualizan `nextAction` y
  atención sin cambiar `CaseStatus`.
- [ ] Archivar para mí no cierra ni oculta el caso para otro participante.
- [ ] Silenciar un caso respeta el modo elegido y conserva reglas críticas de
  seguridad.
- [ ] La inactividad crea como máximo un recordatorio deduplicado y nunca
  escribe `closedAt`.
- [ ] La actividad personal se deduplica, excluye la acción propia y conserva
  un contador de no leídos canónico.

### Donaciones

- [ ] Un caso sin campaña responde `data: null` y no muestra la tarjeta.
- [ ] Dos requests con la misma clave crean una sola sesión de checkout.
- [ ] Volver por `returnUrl` no aumenta el monto hasta que llegue el webhook.
- [ ] Un webhook repetido no duplica `raisedCents` ni `donorCount`.
- [ ] `case:donationChanged` actualiza la campaña sin convertirla en estado del caso.

### Tiempo real y recuperación

- [ ] Un evento repetido con el mismo `seq` se ignora.
- [ ] Un salto de `seq` dispara `/events?afterSeq=` y termina en el mismo snapshot.
- [ ] Desconectar el socket apaga la indicación de presencia.
- [ ] Reconectar restaura zona, caso, presencia y streaming pendiente cuando corresponda.
- [ ] `comingCount` y `otherViewersCount` pueden bajar a cero.
- [ ] La presencia excluye todas las conexiones del destinatario sin que el
  cliente reste uno.

### Push y deep links

- [ ] El registro de token se reintenta si el dispositivo estaba sin conexión.
- [ ] Abrir `lolo://case/42` carga el caso con store vacío.
- [ ] Una notificación vieja no pisa un snapshot con `version` más alta.
- [ ] Cerrar sesión impide que el siguiente usuario reciba notificaciones de la sesión anterior.
- [ ] Presencia y reacciones no generan push; menciones críticas sí, sin duplicarse.

### Seguridad y operación

- [ ] Los logs redactan contraseñas, refresh tokens, access tokens, mensajes y notas privadas.
- [ ] Una mutación exitosa, un replay y un rollback dejan auditoría correlacionable
  por `interactionId` sin snapshots ni cuerpos sensibles.
- [ ] `case_events` y `interaction_audit` cumplen funciones distintas y una
  depuración no modifica la historia pública.
- [ ] Producción no arranca con `APP_URL` ausente, relativa o insegura.
- [ ] El health/readiness distingue API saludable, base disponible e IA configurada o degradada.
- [ ] Una URL de media devuelta por REST se abre desde un dispositivo físico, no solo desde el host.

---

## 17. Definición de listo

El contrato v2 se considera implementado cuando:

1. los escenarios de §16 pasan en backend y en un build nativo Expo SDK 54;
2. no hay datos de demo en mapa, detalle, rescate, chat ni evolución;
3. todas las operaciones visibles tienen error y reintento comprobables;
4. OpenAPI y tipos Socket.IO generados coinciden con este documento;
5. logs de REST, jobs, outbox y Socket.IO comparten `requestId`;
6. el recorrido `avistado → rescatado → seguimiento → destino estable → cierre`
   y el desenlace alterno se ejecutan de punta a punta sin editar la base;
7. una persona puede coordinar, recibir actualizaciones y distinguir la próxima
   acción en varios casos sin depender de un único `currentCase`;
8. cierre, historia pública y archivo personal se prueban como operaciones
   independientes.
