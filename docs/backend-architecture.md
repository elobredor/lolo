# Arquitectura de backend objetivo

> **Fecha:** 2026-07-29
> **Qué es:** el backend que Lolo debería tener. No es una migración conservadora: donde el contrato actual estorba, se cambia.
> **Qué conserva:** las entidades del dominio, el vocabulario en español, el envelope `{ data }` y el modelo de autenticación. Lo que se rediseña es cómo se representan el estado, las fotos y los participantes.
> **Documentos hermanos:** [`backend-contract.md`](backend-contract.md) (lo que el cliente heredado consume) · [`backend-contract-v2.md`](backend-contract-v2.md) (rutas y payloads normativos) · [`flujo-datos.md`](flujo-datos.md) (recorrido pantalla por pantalla).

> **Regla de precedencia:** este archivo manda sobre tablas, transacciones e
> invariantes del dominio. Cuando una ruta, payload o evento difiera, el contrato
> v2 es la fuente normativa; las tablas de superficie de API de este documento
> son el antecedente de diseño.

---

## 1. Los nueve huecos que este diseño resuelve

| | Hueco | Síntoma para el usuario |
|---|---|---|
| **A** | La máquina de estados se corta en `en_rescate` | Las fotos del animal rescatado son inalcanzables |
| **B** | Las fotos tienen tres mecanismos distintos y ninguna entidad común | El mosaico de evolución es mock; el cierre de ciclo manda una ruta local |
| **C** | Los contadores no pueden decrecer | "3 rescatistas van en camino" aunque todos cancelaron |
| **D** | El servidor manda strings ya formateados | "hace 2 min" durante horas; el ETA nunca cuenta hacia atrás |
| **E** | `rescuers[]` no modela roles ni estados | No se sabe quién es el hogar temporal, la veterinaria ni el adoptante |
| **F** | El plan de rescate vive en el cliente | El usuario B hereda el progreso del usuario A |
| **G** | Solo existe chat privado con la IA | Los participantes no tienen un lugar durable para coordinarse |
| **H** | El cliente presupone un único caso actual | Quien ayuda en varios casos pierde pendientes y mensajes |
| **I** | Cerrar, subir foto y publicar historia son una sola acción | Se fuerza un final feliz inmediato o se dejan casos abiertos para siempre |

---

## 2. Principios

| # | Principio | Consecuencia práctica |
|---|---|---|
| **P1** | El log de eventos es la fuente de verdad. `cases.status` es una materialización recalculable | Una inconsistencia se repara re-derivando, no parchando filas |
| **P2** | Los estados tempranos se **derivan**; los tardíos se **enclavan** | Los contadores bajan solos; los hitos no retroceden por accidente |
| **P3** | El servidor manda dato crudo; el cliente decide la presentación | Los tiempos relativos y las distancias dejan de congelarse |
| **P4** | La idempotencia es estructural, no un header opcional | Entrar y salir de la pantalla de rescate no ensucia nada |
| **P5** | Un identificador de usuario, uno solo, en todo el sistema | Se acaban los falsos "¡Vas en camino!" |
| **P6** | El caso es un espacio de trabajo longitudinal | `rescatado` termina la emergencia, no la coordinación |
| **P7** | Estado, cierre, historia y archivo personal son hechos distintos | Ninguna foto ni preferencia local inventa el final del caso |

### P2 en concreto

```
status(case) =
  adopted_at  IS NOT NULL                      → 'adoptado'        ┐
  fostered_at IS NOT NULL                      → 'hogar_temporal'  ├ ENCLAVADOS
  rescued_at  IS NOT NULL                      → 'rescatado'       ┘
  ∃ participante(rescatista, state='en_sitio')  → 'en_rescate'     ┐
  ∃ participante(rescatista, state='en_camino') → 'en_camino'      ├ DERIVADOS
  else                                          → 'avistado'       ┘
```

**Derivados (1–3):** se recalculan en cada mutación de `case_participants`, dentro de la misma transacción. Bajan solos. Esto es lo que hace que el hueco **C** desaparezca sin heurísticas en el cliente: si los tres rescatistas cancelan, el caso vuelve a `avistado` porque no queda nadie que sostenga el estado.

**Enclavados (4–6):** los declara un actor con un evento explícito y no
retroceden por derivación. Los hitos del animal requieren reapertura autorizada;
un cierre operativo accidental puede revertirlo un responsable durante siete
días, y moderación después.

`recomputeCaseStatus(caseId)` corre dentro de cualquier transacción que toque participantes o latches, y un job nocturno la re-corre sobre casos abiertos como red de seguridad.

---

## 3. Modelo de datos

### 3.1 Qué se conserva, qué se extiende, qué es nuevo

| Tabla | Estado | Nota |
|---|---|---|
| `users` | se conserva | `id` es el identificador único de P5 |
| `cases` | **se extiende** | columnas nuevas abajo |
| `conversations`, `conversation_messages` | se conservan | asistente privado por `(case,user)` |
| `conversation_attachments` | **nueva** | fotos privadas del asistente; no reutiliza media pública |
| `case_events` | **nueva** | reemplaza `timeline[]` embebido |
| `case_media` | **nueva** | reemplaza `photos[]` + `/evolution` + `finalPhoto` |
| `case_participants` | **nueva** | reemplaza `rescuers[]` |
| `rescue_plans`, `rescue_plan_steps` | **nuevas** | normalizan el plan, keyed por `(case, user)` |
| `organizations`, `case_custodies`, `vet_visits`, `adoptions` | **nuevas** | fase post-rescate |
| `case_threads`, `case_thread_members`, `case_messages`, `case_message_reads` | **nuevas** | coordinación privada del equipo, separada de la IA |
| `case_updates`, `case_update_media`, `case_tasks` | **nuevas** | progreso y pendientes durante días o semanas |
| `case_closures` | **nueva** | razón, actor, resumen y reaperturas sin borrar historial |
| `user_case_preferences`, `user_case_inbox`, `user_activity_items` | **nuevas** | preferencias, `Mis casos` y feed personal deduplicado |
| `case_stories`, `case_reactions`, `case_comments` | **nuevas** | comunidad |
| `request_idempotency` | **nueva** | soporte de P4 para multipart |
| `interaction_audit` | **nueva** | trazabilidad operativa redactada por interacción |

### 3.2 `cases` — extensión

Se usa `TEXT + CHECK` en vez de `ENUM` de Postgres: los tipos van a cambiar y `ALTER TYPE` no permite quitar valores.

```sql
ALTER TABLE cases
  ADD COLUMN urgency        TEXT NOT NULL DEFAULT 'observacion'
       CHECK (urgency IN ('critico','urgente','observacion')),
  ADD COLUMN species        TEXT NOT NULL DEFAULT 'perro'
       CHECK (species IN ('perro','gato','otro')),
  ADD COLUMN tags           TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN address        TEXT,
  ADD COLUMN address_source TEXT
       CHECK (address_source IN ('device','reverse_geocoded','user')),
  ADD COLUMN location_accuracy_m INTEGER,

  -- Materialización derivable (§2). La verdad está en case_events.
  ADD COLUMN status         TEXT NOT NULL DEFAULT 'avistado'
       CHECK (status IN ('avistado','en_camino','en_rescate',
                         'rescatado','hogar_temporal','adoptado')),

  -- Desenlace: eje INDEPENDIENTE de status (ver §4.2)
  ADD COLUMN resolution     TEXT
       CHECK (resolution IN ('no_encontrado','fallecido','falsa_alarma','duplicado')),

  -- Latches: timestamps, no booleanos
  ADD COLUMN rescued_at     TIMESTAMPTZ,
  ADD COLUMN fostered_at    TIMESTAMPTZ,
  ADD COLUMN adopted_at     TIMESTAMPTZ,
  ADD COLUMN closed_at      TIMESTAMPTZ,
  ADD COLUMN closure_reason TEXT
       CHECK (closure_reason IN (
         'adopcion_confirmada','custodia_estable','traslado_organizacion',
         'reintegrado_con_tutor','no_encontrado','fallecido',
         'falsa_alarma','duplicado'
       )),
  ADD COLUMN closed_by      BIGINT REFERENCES users(id),

  -- Origen del "Día N": el servidor da el ancla, el cliente calcula
  ADD COLUMN care_anchor_at TIMESTAMPTZ,
  ADD COLUMN last_activity_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  ADD COLUMN cover_media_id UUID,
  ADD COLUMN coming_count   INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN last_event_seq BIGINT  NOT NULL DEFAULT 0,
  ADD COLUMN geog           geography(Point,4326)
       GENERATED ALWAYS AS (ST_SetSRID(ST_MakePoint(lng, lat),4326)::geography) STORED;

CREATE INDEX ix_cases_geog    ON cases USING GIST (geog);
CREATE INDEX ix_cases_geohash ON cases (geohash);
CREATE INDEX ix_cases_open    ON cases (status, urgency, created_at DESC)
  WHERE status IN ('avistado','en_camino','en_rescate');

-- Invariantes de la máquina de estados, a nivel de datos
ALTER TABLE cases
  ADD CONSTRAINT ck_case_latch_order CHECK (
    (fostered_at IS NULL OR rescued_at IS NOT NULL) AND
    (adopted_at  IS NULL OR rescued_at IS NOT NULL) AND
    (closed_at   IS NULL OR rescued_at IS NOT NULL OR resolution IS NOT NULL)
  ),
  ADD CONSTRAINT ck_case_closure_fields CHECK (
    (closed_at IS NULL AND closure_reason IS NULL AND closed_by IS NULL) OR
    (closed_at IS NOT NULL AND closure_reason IS NOT NULL AND closed_by IS NOT NULL)
  );
```

La presencia no se materializa en `cases`: vive en un store efímero por
conexión/dispositivo. Al responder a un usuario se calcula
`otherViewersCount`, excluyendo todas sus conexiones. `coming_count`, en cambio,
sí es una proyección durable de participantes activos.

### 3.3 `case_events` — fuente de verdad

```sql
CREATE TABLE case_events (
  id              BIGSERIAL PRIMARY KEY,
  case_id         BIGINT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  seq             BIGINT NOT NULL,          -- monótono POR CASO
  type            TEXT   NOT NULL,
  actor_user_id   BIGINT REFERENCES users(id) ON DELETE SET NULL,
  actor_role      TEXT,
  status_before   TEXT,
  status_after    TEXT,
  payload         JSONB  NOT NULL DEFAULT '{}'::jsonb,
  visibility      TEXT   NOT NULL DEFAULT 'publico'
                  CHECK (visibility IN ('publico','participantes','interno')),
  idempotency_key TEXT,
  occurred_at     TIMESTAMPTZ NOT NULL DEFAULT now(),

  UNIQUE (case_id, seq),
  UNIQUE (case_id, type, actor_user_id, idempotency_key)
);

CREATE INDEX ix_events_case_seq  ON case_events (case_id, seq DESC);
CREATE INDEX ix_events_public    ON case_events (case_id, seq) WHERE visibility = 'publico';
```

**Asignación de `seq`:** dentro de la transacción, `SELECT last_event_seq + 1 FROM cases WHERE id = $1 FOR UPDATE`. Serializa las escrituras por caso —aceptable para este volumen— y regala orden total para el realtime: el cliente puede pedir "dame todo desde `seq > N`" tras una reconexión.

**Catálogo de tipos y su icono:**

| `type` | `icon` | Qué registra |
|---|---|---|
| `reporte` | `flag` | Alguien reportó el avistamiento |
| `en_camino` | `walking` | Un rescatista se postuló |
| `cancelo_camino` | `walking` | Un rescatista canceló |
| `llegada` | `check` | Un rescatista llegó al sitio |
| `rescatado` | `check` | El animal está a salvo |
| `custodia_asignada` | `home` | Entró a hogar temporal o refugio |
| `hogar_temporal` | `home` | Transición de estado |
| `atencion_vet` | `med` | Visita veterinaria registrada |
| `foto_evolucion` | `eye` | Se subió una foto de seguimiento |
| `adoptado` | `home` | Adopción completada |
| `historia_publicada` | `home` | Se publicó una historia opcional |
| `caso_reabierto` | `flag` | Se revirtió un latch |
| `caso_cerrado` | `flag` | Terminó la coordinación operativa |

⚠️ **Regla de compatibilidad:** el cliente mapea `eventType → icono` con un diccionario cerrado y cae a `BACKEND_ICON_MAP[icon]` si no hay match ([caseAdapter.ts:40-49](../src/services/api/adapters/caseAdapter.ts#L40-L49)). Todo tipo nuevo **debe** venir con un `icon` dentro de `{flag, walking, run, eye, check, home, med, shield}`, o el evento aparece con la banderita de "reporte" y ensucia la bitácora.

### 3.4 `case_media` — una sola entidad de fotos

```sql
CREATE TABLE case_media (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id         BIGINT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,

  kind            TEXT NOT NULL
                  CHECK (kind IN ('reporte','evolucion','historia','evidencia_vet')),

  event_id        BIGINT REFERENCES case_events(id) ON DELETE SET NULL,

  storage_key     TEXT NOT NULL,
  url             TEXT NOT NULL,            -- absoluta, pública, sin auth (expo-image)
  thumb_url       TEXT,
  mime_type       TEXT NOT NULL
                  CHECK (mime_type IN ('image/jpeg','image/png','image/webp')),

  -- Dimensiones intrínsecas: REEMPLAZAN a big/wide
  width_px        INTEGER,
  height_px       INTEGER,
  bytes           INTEGER,

  caption         TEXT,
  label           TEXT,                     -- 'Primer día', 'Vet' — contenido, no layout
  sort_index      INTEGER NOT NULL DEFAULT 0,
  uploaded_by     BIGINT NOT NULL REFERENCES users(id),
  captured_at     TIMESTAMPTZ,              -- EXIF si existe
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),

  status          TEXT NOT NULL DEFAULT 'listo'
                  CHECK (status IN ('pendiente','listo','rechazado')),
  moderation_note TEXT,
  idempotency_key TEXT,

  UNIQUE (case_id, idempotency_key)
);

ALTER TABLE cases ADD CONSTRAINT fk_cases_cover
  FOREIGN KEY (cover_media_id) REFERENCES case_media(id) ON DELETE SET NULL;

CREATE INDEX ix_media_case_kind ON case_media (case_id, kind, sort_index, created_at);
CREATE UNIQUE INDEX ux_media_one_story ON case_media (case_id) WHERE kind = 'historia';
```

Los tres mecanismos colapsan:

| Hoy | Objetivo |
|---|---|
| `POST /cases` multipart `photos` | `case_media(kind='reporte')` + evento `reporte` |
| `POST /cases/:id/evolution` | `case_media(kind='evolucion')` + evento `foto_evolucion` |
| `POST /cases/:id/stories` con foto real | `case_media(kind='historia')` + evento `historia_publicada` |
| `cases.photos[]` / `photoUrls[]` | proyección de `kind='reporte'` ordenada por `sort_index` |

**Por qué `width_px`/`height_px` en vez de `big`/`wide`:** `big` y `wide` son decisiones de layout de un mosaico concreto. Si mañana el diseño cambia a tres columnas, la API queda mintiendo. Las dimensiones son un hecho de la imagen; el cliente decide qué hacer con ellas.

### 3.5 `case_participants` — roles y estados

```sql
CREATE TABLE case_participants (
  id            BIGSERIAL PRIMARY KEY,      -- este es el `rescuers[].id` del payload
  case_id       BIGINT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  user_id       BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,

  role          TEXT NOT NULL CHECK (role IN
                ('reportante','rescatista','hogar_temporal',
                 'veterinaria','adoptante','seguidor')),

  state         TEXT NOT NULL DEFAULT 'interesado' CHECK (state IN
                ('interesado','en_camino','en_sitio','completado','cancelado')),

  -- CRUDOS: segundos y metros
  eta_seconds   INTEGER,
  eta_source    TEXT CHECK (eta_source IN ('declarado','estimado')),
  travel_mode   TEXT CHECK (travel_mode IN ('a_pie','bici','moto','carro','otro')),
  distance_m    INTEGER,

  joined_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  coming_at     TIMESTAMPTZ,
  arrived_at    TIMESTAMPTZ,
  completed_at  TIMESTAMPTZ,
  cancelled_at  TIMESTAMPTZ,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),

  UNIQUE (case_id, user_id, role)           -- idempotencia natural de /coming
);

CREATE INDEX ix_part_active ON case_participants (case_id, role, state)
  WHERE state IN ('en_camino','en_sitio');
CREATE UNIQUE INDEX ux_part_reportante ON case_participants (case_id)
  WHERE role = 'reportante';
```

⚠️ **Trampa de identidad (hueco E).** El cliente hace `userId: r.userId ?? r.id` ([caseAdapter.ts:77](../src/services/api/adapters/caseAdapter.ts#L77)). Si `userId` falta, compara el **id de la fila de participante** contra el id del usuario autenticado y da falsos positivos: el botón dice "¡Vas en camino!" en el caso de otra persona. `rescuers[].userId` es **obligatorio siempre** y debe ser el mismo identificador que devuelve `/auth/me`.

### 3.6 Plan de rescate

```sql
CREATE TABLE rescue_plans (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id          BIGINT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  user_id          BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  template_version TEXT NOT NULL DEFAULT 'v1',
  source           TEXT NOT NULL DEFAULT 'plantilla' CHECK (source IN ('plantilla','ia')),
  current_step     INTEGER NOT NULL DEFAULT 0,     -- índice base 0
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (case_id, user_id)                        -- ← resuelve el hueco F
);

CREATE TABLE rescue_plan_steps (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id             UUID NOT NULL REFERENCES rescue_plans(id) ON DELETE CASCADE,
  step_key            TEXT NOT NULL,              -- 'approach', 'assess', …
  title               TEXT NOT NULL,
  description         TEXT NOT NULL,
  icon                TEXT NOT NULL
                      CHECK (icon IN ('hand','eye','shield','vet','run')),
  status              TEXT NOT NULL DEFAULT 'pending'
                      CHECK (status IN ('done','active','next','pending','skipped')),
  sort_index          INTEGER NOT NULL,
  triggers_transition TEXT,                       -- 'rescatado' en el último paso
  completed_at        TIMESTAMPTZ,
  UNIQUE (plan_id, step_key)
);
```

`triggers_transition` es la pieza que cierra el hueco **A** sin depender de que el cliente se acuerde: al marcar `done` el último paso, el servidor dispara la transición a `rescatado` en la misma transacción.

### 3.7 Post-rescate y comunidad

Resumen —el DDL completo sigue el mismo patrón:

| Tabla | Claves | Para qué |
|---|---|---|
| `organizations` | `kind ∈ (veterinaria, refugio, fundacion, tienda)`, `geog`, `hours JSONB`, `is_ally` | Alimenta las cards de la IA con datos reales y el `open` calculado server-side |
| `case_custodies` | `kind`, `holder_user_id` \| `organization_id`, `started_at`, `ended_at`, `end_reason` | Quién tiene al animal ahora. Índice único parcial sobre custodia activa |
| `vet_visits` | `visit_at`, `diagnosis`, `cost_cents`, `invoice_media_id` | Historia clínica y base de las donaciones |
| `adoptions` | `status ∈ (solicitada…completada)`, único parcial sobre `completada` | Solicitudes de adopción |
| `case_updates` | `kind`, `condition`, `text`, `visibility`, `occurred_at`, `author_id` | Avance longitudinal; puede existir sin foto |
| `case_update_media` | `(update_id, media_id)` único | Agrupa cero o más fotos/evidencias en un avance |
| `case_tasks` | `type`, `assigned_to`, `due_at`, `status`, `completed_by_update_id` | Siguiente acción y recordatorios; nunca cambia `status` por sí sola |
| `case_threads` | `case_id` único, `mode ∈ (writable,read_only)` | Conversación privada del equipo |
| `case_thread_members` | `(thread_id,user_id)` único, `participant_id`, `joined_at`, `left_at` | Acceso por membresía, no por conocer el id |
| `case_messages` | `client_message_id`, `author_id`, `text`, `reply_to`, `created_at` | Mensajes deduplicables que no se mandan a la IA |
| `case_message_reads` | `(thread_id,user_id)` único, `last_read_message_id` | Cursor monotónico y no leídos |
| `case_closures` | `reason`, `summary`, `closed_by`, `closed_at`, `reopened_at` | Auditoría de cada cierre y reapertura |
| `user_case_preferences` | `(user_id,case_id)` único, `notification_mode`, `archived_at` | Silenciar o archivar solo para una persona |
| `user_case_inbox` | `(user_id,case_id)` único, `attention`, `next_action`, `unread_count` | Proyección reconstruible para `Mis casos` |
| `user_activity_items` | `(user_id,dedupe_key)` único, `type`, `priority`, `read_at`, `route` | Actividad relevante por destinatario; no duplica todos los eventos |
| `case_stories` | `case_id` único, `cover_media_id`, `published_at` | Historia pública opcional; no cierra el caso |
| `case_reactions`, `case_comments` | apuntan al **caso**, con `media_id` opcional | La gente reacciona durante la evolución, antes del cierre; la historia solo lo agrega |

`case_events`, custodias, tareas, mensajes y actualizaciones son fuente de verdad.
`user_case_inbox` y `user_activity_items` son proyecciones actualizadas por
outbox: si se corrompen se reconstruyen sin perder información de dominio.

La conversación privada con Lolo continúa en `conversations`; el thread del
equipo usa tablas propias. Esta separación impide que una nota sensible del
equipo termine en el prompt o en comentarios públicos por accidente.
`conversation_attachments` pertenece a `(conversation,user,case)`, usa objetos
privados y URLs firmadas; nunca apunta implícitamente a `case_media`.

### 3.8 Auditoría operativa por interacción

`case_events` explica la historia del animal y se conserva como dato de
producto. `interaction_audit` explica qué request, socket o job intentó mutar
datos; tiene retención operativa y acceso restringido. No son la misma tabla.

Campos mínimos:

```sql
CREATE TABLE interaction_audit (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  interaction_id        UUID NOT NULL UNIQUE,
  request_id            UUID,
  idempotency_key       TEXT,
  channel               TEXT NOT NULL
                        CHECK (channel IN ('rest','socket','job','client')),
  action                TEXT NOT NULL,
  method                TEXT,
  route_template        TEXT,
  actor_user_id         BIGINT REFERENCES users(id),
  case_id               BIGINT REFERENCES cases(id),
  result                TEXT NOT NULL
                        CHECK (result IN ('success','error','replayed')),
  http_status           INTEGER,
  error_code            TEXT,
  duration_ms           INTEGER,
  case_version_before   BIGINT,
  case_version_after    BIGINT,
  event_seq_from        BIGINT,
  event_seq_to          BIGINT,
  changed_entities      JSONB NOT NULL DEFAULT '[]',
  metadata              JSONB NOT NULL DEFAULT '{}',
  occurred_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at            TIMESTAMPTZ NOT NULL
);

CREATE INDEX ix_audit_case_time
  ON interaction_audit (case_id, occurred_at DESC);
CREATE INDEX ix_audit_request
  ON interaction_audit (request_id);
```

`changed_entities` guarda ids, tipos y versiones, no snapshots completos.
`metadata` usa allowlist. Nunca almacena contraseñas, tokens, texto de mensajes,
notas clínicas completas, bytes de fotos ni coordenadas exactas. Un error y su
rollback también producen una fila con la misma correlación.

El frontend puede enviar en desarrollo `runId`, `eventId`, versión de app,
pantalla y nombre de intención. No envía estados Redux completos. La correlación
queda:

```text
client eventId → requestId → interactionId → idempotencyKey
               → case version/seq → outbox/socket
```

Así es posible comprobar una mutación de extremo a extremo sin convertir la
base de auditoría en una segunda fuente de verdad ni duplicar información
sensible.

---

## 4. Máquina de estados

### 4.1 Tabla de transiciones

| # | Transición | Endpoint | Quién | Efecto | Evento | Socket |
|---|---|---|---|---|---|---|
| **T0** | ∅ → `avistado` | `POST /cases` | autenticado | crea caso + participante `reportante` + media `reporte` | `reporte` | `zone:caseUpserted` |
| **T1** | → `en_camino` | `POST /cases/:id/coming` | cualquiera, **incluido el reportante** | upsert participante `(rescatista, en_camino)` | `en_camino` (solo la 1ª vez del usuario) | `case:comingChanged` · `case:statusChanged` |
| **T2** | → `avistado` | `DELETE /cases/:id/coming` ⭐ | el propio usuario | `state='cancelado'` + recompute | `cancelo_camino` | `case:comingChanged` · `case:statusChanged` solo si no queda nadie |
| **T3** | → `en_rescate` | `POST /cases/:id/arrived` | cualquiera | **auto-crea el `coming`** si falta; `state='en_sitio'` | `llegada` | `case:statusChanged` · `case:comingChanged` |
| **T4** | → `rescatado` | `POST /cases/:id/rescue` | quien está en sitio, el reportante o moderador | `rescued_at`, `care_anchor_at`, participantes → `completado` | `rescatado` | `case:statusChanged` |
| **T5** | → `hogar_temporal` | `POST /cases/:id/foster-home` | quien rescató, reportante o el propio hogar | crea custodia + `fostered_at` | `custodia_asignada` · `hogar_temporal` | `case:statusChanged` |
| **T6** | → `adoptado` | `POST /cases/:id/adopted` | custodio, rescatista, reportante o moderador | `adoptions='completada'`, `adopted_at`, cierra custodia | `adoptado` | `case:statusChanged` |
| **T7** | historia publicada | `POST /cases/:id/stories` **multipart** | reportante, rescatista principal, custodio o moderador | media `historia` + `case_stories`; no toca cierre | `historia_publicada` | `case:storyPublished` |
| **T8** | desenlace alterno | `POST /cases/:id/resolve` ⭐ | reportante o moderador | escribe `resolution` + cierre auditado | `caso_cerrado` | `case:closed` |
| **T9** | revertir cierre | `POST /cases/:id/reopen` ⭐ | responsable durante 7 días o moderador | anula el cierre activo, conserva auditoría y habilita thread | `caso_reabierto` | `case:reopened` |
| **T10** | cerrar coordinación | `POST /cases/:id/close` ⭐ | actor con `close_case` | valida destino/custodia/tareas, sella cierre y thread read-only | `caso_cerrado` | `case:closed` |

**Precondición general:** T1–T3 solo aplican si el caso no está cerrado. T4–T7
exigen los hitos previos correspondientes. T10 no exige una foto ni una
historia; exige un destino o desenlace explícito, custodia cuando aplique y
ninguna tarea crítica abierta.

`rescatado` no es cierre: T4 abre la fase longitudinal. Desde ese momento se
pueden crear actualizaciones, tareas, mensajes, custodias e historias sin
forzar T10.

### 4.2 Por qué `resolution` no es un `status`

`no_encontrado`, `fallecido`, `falsa_alarma` y `duplicado` **no son estados del rescate**: son desenlaces. Un caso puede estar `rescatado` y semanas después tener resolución `fallecido`; son dos preguntas distintas sobre el mismo caso.

Mezclarlas en un solo enum obligaría a inventar estados que no ordenan nada (`rescatado_pero_fallecido`) y rompería el cliente: `adaptBackendCase` degrada cualquier valor desconocido a `'avistado'` ([caseAdapter.ts:68-70](../src/services/api/adapters/caseAdapter.ts#L68-L70)), así que un caso marcado "no encontrado" **reviviría en el mapa** con la barra de "Yo lo rescato" activa.

**Los seis valores de `status` no se amplían.** Nunca.

### 4.3 Quién dispara `rescatado` — doble camino a propósito

1. **Server-side:** el `PATCH` que marca `done` el último paso del plan dispara T4, porque ese paso lleva `triggers_transition='rescatado'`.
2. **Explícito:** el cliente llama `POST /cases/:id/rescue` al completar el plan.

Ambos son idempotentes, así que ejecutar los dos no duplica nada. La redundancia es deliberada: el plan se puede saltar entero, y el rescate igual tiene que poder declararse.

### 4.4 Idempotencia (P4)

| Tipo de operación | Mecanismo | Resultado de la 2ª llamada |
|---|---|---|
| Participantes (`coming`, `arrived`, cancelar) | `UNIQUE (case_id, user_id, role)` | `200` con el mismo cuerpo. **Nunca `409`** |
| Latches (`rescue`, `foster-home`, `adopted`, `close`) | timestamp o cierre activo ya seteado | `200` con el estado actual, sin evento nuevo |
| Eventos | `UNIQUE (case_id, type, actor_user_id, idempotency_key)` | se descarta el duplicado |
| Multipart (`POST /cases`, media, updates, stories) | header `Idempotency-Key`, cacheado 24 h | replay de la respuesta original |
| Mensajes de coordinación | `UNIQUE (thread_id, client_message_id)` | mismo `messageId` |

**Caso concreto:** la pantalla de rescate llama `coming` + `arrived` en cada montaje. Entrar, salir y volver tres veces produce **3 × `200`, un participante, dos eventos** (`en_camino` y `llegada`).

**Orden invertido:** `arrived` sin `coming` previo **crea el `coming` implícitamente** en la misma transacción. El cliente los llama en secuencia y el primero puede fallar por red.

---

## 5. Superficie de API

Envelope `{ data: T }` en todo éxito. Errores `{ message, error? }` con `message` legible en español neutro: el interceptor lo muestra tal cual al usuario.

### 5.1 Sin cambios

| Método | Ruta |
|---|---|
| POST | `/auth/login` · `/auth/register` · `/auth/refresh` · `/auth/logout` |
| GET | `/auth/me` — unificado en `{ data }`; `id` debe coincidir con `reporterId` y `rescuers[].userId` |
| POST | `/cases/:id/coming` · `/arrived` · `/rescue` · `/foster-home` · `/adopted` |
| GET | `/cases/:id/conversation` · POST `/cases/:id/conversation/messages` |

### 5.2 Cambian de contrato

| Ruta | Cambio |
|---|---|
| `GET /cases/:id` | Agrega `distanceM`, `tags[]`, `reporter{id,name,avatarUrl}`, `presence.otherViewersCount`, `comingCount`, `careAnchorAt`, `lastEventSeq`, `capabilities[]`. `timeline[].t` → `occurredAt` ISO. `rescuers[].eta` → `etaSeconds` + `travelMode` |
| `GET /cases/nearby` | Devuelve `mapLocation` separada de la ubicación canónica, además de `distanceM` y `comingCount`. Acepta filtros `urgency` y `status` |
| `POST /cases` | `multipart` con `metadata` JSON y `photo` singular. `tags` en snake_case. Devuelve el caso completo |
| `POST /cases/:id/coming` | Acepta body `{ etaSeconds?, travelMode? }` |
| `POST /cases/:id/close` | Pasa a JSON con razón y resumen; valida destino, custodia y tareas. Se acabó la URI local |
| `GET /cases/:id/timeline` | **Se reemplaza** por `GET /cases/:id/media`. Devuelve `Media[]` sin `day`/`big`/`wide` |
| `PATCH /ai/plan/:caseId/:stepId` | Pasa a `PATCH /cases/:id/rescue-plan/steps/:stepId`; acepta `skipped` y puede confirmar `rescatado` |

### 5.3 Nuevos

| Método | Ruta | Para qué |
|---|---|---|
| DELETE | `/cases/:id/coming` | Cancelar "voy por él" — cierra el hueco C |
| POST | `/cases/:id/resolve` | Desenlace sin rescate |
| POST | `/cases/:id/reopen` | Revertir un latch |
| GET | `/cases/:id/events?afterSeq=<seq>` | Bitácora paginada y resincronización tras reconexión |
| POST | `/cases/:id/media` | Subida unificada con `kind` |
| GET | `/cases/:id/media?kind=` | Galería filtrable |
| GET/POST | `/cases/:id/updates` | Avances longitudinales con media opcional |
| GET/POST/PATCH | `/cases/:id/tasks` | Pendientes, responsables y vencimientos |
| POST | `/cases/:id/custody-handoffs` | Relevo atómico de custodia |
| GET/POST | `/cases/:id/coordination/messages` | Chat privado del equipo |
| PUT | `/cases/:id/coordination/read` | Cursor de lectura y no leídos |
| GET | `/users/me/cases` | Bandeja multi-caso por atención |
| PATCH | `/users/me/cases/:id/preferences` | Archivo y notificaciones por usuario |
| GET | `/users/me/activity` | Feed personal agregado, deduplicado y paginado |
| PUT | `/users/me/activity/read` | Lectura idempotente de actividad |
| PUT/DELETE | `/cases/:id/follow` | Seguir sin asumir responsabilidad ni sumar `comingCount` |
| POST | `/cases/:id/conversation/attachments` | Foto privada para el asistente |
| POST | `/cases/:id/stories` | Historia pública sin cerrar el caso |
| POST | `/cases/:id/vet-visit` | Registrar atención veterinaria |
| GET/POST | `/cases/:id/comments` · `/reactions` | Comunidad real en vez de mocks |
| GET | `/stories?cursor=` | Feed público de historias |
| POST | `/devices/push-tokens` | Registro de Expo Push Token |

### 5.4 `capabilities` — qué puede hacer *este* usuario en *este* caso

`GET /cases/:id` devuelve la lista de acciones permitidas, calculada server-side:

```json
"capabilities": ["coming", "cancel_coming", "chat", "coordinate"]
```

Así el cliente deja de reimplementar las reglas de autorización con comparaciones de id, que es justo donde hoy se equivoca. La UI muestra u oculta CTAs leyendo esta lista.

---

## 6. Socket.IO

### 6.1 Intenciones que se conservan

`case:join` · `case:leave` · `zone:subscribe` · `ai:chat` · `ai:rescueStart` ·
`case:statusChanged` · `ai:start` · `ai:chunk` · `ai:done` · `ai:error` ·
`ai:history`. Los nombres heredados restantes se normalizan en §6.2.

### 6.2 Payloads que cambian

| Evento | Cambio |
|---|---|
| `case:newComing` / `case:cancelComing` | Se reemplazan por un único `case:comingChanged` autoritativo |
| `case:statusChanged` | Agrega `seq` para ordenar contra `GET /events?afterSeq=` |
| `case:viewersCount` | Se reemplaza por `case:viewersChanged { otherViewersCount }`; el destinatario no se resta a sí mismo |
| `ai:chat` | Agrega `attachmentIds[]` y elimina `history[]`; el servidor arma el contexto |
| `ai:done` | `messageId` pasa a **obligatorio**; `blocks` y `cards` se declaran en el tipo |
| `zone:newCase` | Se reemplaza por `zone:caseUpserted` con `CaseSummary` |

### 6.3 Nuevos

| Evento | Payload | Para qué |
|---|---|---|
| `case:comingChanged` | `{ caseId, seq, version, comingCount, participants[] }` | Contador que **sí puede bajar a 0** |
| `case:storyPublished` | `{ caseId, storyId }` | Historia pública; no implica cierre |
| `case:mediaAdded` | `{ caseId, media }` | Foto de evolución sin refetch |
| `case:updateAdded` | `{ caseId, update, seq, version }` | Progreso sin refetch |
| `case:taskChanged` | `{ caseId, task, attention }` | Próxima acción multi-caso |
| `case:coordinationMessage` | `{ caseId, message }` | Mensaje privado deduplicable |
| `case:custodyChanged` | `{ caseId, currentCustody, seq, version }` | Responsable actual |
| `case:closed` | `{ caseId, closureReason, seq, version }` | Coordinación pasa a lectura |
| `user:activityAdded` | `{ activity, unreadCount }` | Actividad fuera de la pantalla del caso |
| `user:caseInboxChanged` | `{ caseId, attention, nextAction, unreadCoordinationCount }` | Actualiza `Mis casos` sin simular presencia |
| `zone:caseUpserted` | `{ case: CaseSummary }` | Crea o actualiza el pin sin recargar el mapa |
| `ai:planUpdated` | `{ caseId, plan }` | La IA ajusta el plan durante la conversación |
| `auth:reauthRequired` | `{ reason }` | El token del handshake expiró — hoy el realtime muere en silencio |

`auth:reauthRequired` va acompañado de un `auth:refresh { token }` en sentido cliente → servidor, para reautenticar sin tumbar la conexión.

Los eventos `user:*` usan un room privado creado desde el JWT. El cliente no
hace `case:join` global de todos sus casos: `case:join` significa que el detalle
está visible y por eso participa en presencia.

⚠️ **`caseId` debe ser `number` en todos los eventos.** El cliente compara con `===` contra un `Number(id)`; un `"42"` string nunca matchea y la UI no se entera de nada.

---

## 7. Datos crudos: la regla y el porqué

**Regla:** si un valor depende del reloj, de la ubicación del observador o del layout, el servidor manda el insumo y el cliente calcula el resultado.

| Se elimina del contrato | Se manda | Quién formatea |
|---|---|---|
| `t: "hace 4 min"` | `occurredAt` ISO | cliente, en cada render |
| `ago: "2 h"` | `createdAt` ISO | cliente |
| `eta: "4 min"` | `etaSeconds: 240` | cliente, con cuenta regresiva |
| `distance: ""` | `distanceM: 800` | cliente |
| coordenada nearby mezclada con el detalle | `mapLocation` y `location` separadas | reducer por campo |
| `day: 3` | `careAnchorAt` + `createdAt` de la foto | cliente |
| `big` / `wide` | `widthPx` / `heightPx` | cliente |
| `open: true` (vet card) | `hours` + `timezone` | servidor, pero recalculable |

**Los tres argumentos:**

1. **Se congela.** Un string se calcula una vez y no vuelve a cambiar. Con la pantalla abierta 40 minutos, "hace 2 min" sigue diciendo lo mismo, y "llega en 4 min" nunca cuenta hacia atrás. Con un ISO, cualquier render recalcula.
2. **Depende del observador.** `distance` no es propiedad del caso: es la distancia entre el caso **y quien mira**. Servirla precalculada obliga al servidor a conocer la posición del cliente en cada request, y a invalidar cache por usuario.
3. **`big`/`wide` es la API dictando layout.** Cambia el diseño del mosaico y la API queda mintiendo. Las dimensiones de la imagen son un hecho; la disposición es una decisión de quien pinta.

**Excepción deliberada:** `open` en las cards de veterinarias se calcula server-side, porque depende de la zona horaria del negocio y de feriados locales — datos que el cliente no tiene.

---

## 8. Orden de construcción

| Bloque | Backend | Cliente |
|---|---|---|
| **B1 · Núcleo** | `case_events`, `case_media`, `case_participants`, columnas de `cases`, backfill desde `timeline[]`/`photos[]`/`rescuers[]` | Tipos y adapter nuevos |
| **B2 · Estados** | T4–T9 completas, `DELETE /coming`, `capabilities` | Retargeting de rescate y evolución |
| **B3 · Crudos** | `distanceM`, `etaSeconds`, `occurredAt`, `/evolution` canónico | Timestamps en el dominio, formateo en render |
| **B4 · Caso longitudinal** | Coordinación, updates, tareas, custodia, cierre separado e inbox | Workspace y `Mis casos` |
| **B5 · Comunidad** | Adopciones, historias, comentarios, reacciones, plan real y push | Evolución pública y recordatorios |
| **B6 · Donaciones** | `donation_campaigns` + `donations` + webhooks con idempotencia por `provider_ref` | Reemplaza los montos inventados |

**Gate de B2 — el que cierra el hueco que motivó este diseño:** un caso recorre
`avistado → rescatado` end-to-end por API, el timeline lo refleja y el cliente
entra al workspace longitudinal.

**Gate de B4:** dos participantes conversan, publican un avance, completan una
tarea y relevan custodia; ambos ven la misma fuente canónica. Un usuario con
dos casos recibe `nextAction` y no leídos correctos para cada uno. Publicar una
historia no cierra; cerrar no exige historia.

### Backfill de B1

| Origen | Destino |
|---|---|
| `timeline[]` embebido | `case_events`, con `seq` reasignado por `occurred_at` |
| `photos[]` / `photoUrls[]` | `case_media(kind='reporte')`, `sort_index` por posición |
| `rescuers[]` | `case_participants(role='rescatista')`, `state` inferido del status del caso |
| `reporter_id` | `case_participants(role='reportante')` |
| `status` actual | latches: si es `rescatado`+, se sella `rescued_at = updated_at` |
| — | `last_event_seq = max(seq)` por caso |

---

## 9. Errores del diseño actual que este documento no repite

Para que no se reintroduzcan:

1. **Un endpoint que devuelve fotos llamándose `timeline`** cuando ya existe un `timeline` de eventos.
2. **Campos de layout en la API** (`big`, `wide`).
3. **Strings ya formateados** donde debería ir el dato crudo.
4. **`rescuers[].userId` opcional.** Es el eje de las decisiones de autorización del cliente.
5. **Ampliar el enum de `status`** para meter desenlaces.
6. **404 como error** en `/conversation` y `/ai/plan`: son caminos soportados y deben seguir documentados como tales.
7. **Contadores que solo suben.** Si un contador no puede llegar a cero, está mal modelado.
8. **Usar el chat privado con la IA como chat del equipo.** Tienen membresía,
   retención, privacidad y destinatarios distintos.
9. **Cerrar por inactividad.** La falta de novedades crea atención o una tarea,
   nunca un desenlace.
10. **Hacer obligatoria una foto feliz.** Los finales difíciles también deben
    poder documentarse y cerrarse con honestidad.
11. **Confundir cerrar el caso con archivarlo para mí.** Una preferencia
    personal no muta la responsabilidad de los demás.
