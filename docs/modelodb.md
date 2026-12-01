# Modelo de base de datos futuro de Lolo

> Para el alcance simplificado sin pagos y con archivos en bucket, revisar
> [Modelo DB MVP](modelo-db-mvp.md). Este documento conserva el diseño ampliado;
> sus módulos no son todos requisitos del lanzamiento.

> Decisión de autenticación para MVP: OAuth/OIDC sin passwords locales, según
> [el modelo simplificado](modelo-db-mvp.md#inicio-de-sesión-oauth-y-vínculo-con-lolo).
> Las tablas de contraseñas y recuperación local de este diseño ampliado no
> forman parte del MVP.

Fecha: 24 de noviembre de 2026. Versión de diseño: 0.1. Estado: propuesta para revisión; no es una migración ejecutada.

La base de datos conserva el expediente del animal, coordinación, cuidados y publicaciones como recursos relacionados pero distintos. Un comentario o like cambia una publicación; un avance registra cuidados; una transición autorizada cambia el caso. Compartir un enlace no confirma una publicación externa.

Este modelo desarrolla los [requisitos del nuevo backend](entrega-nuevo-backend.md) y los tres recorridos: [publicación](recorrido-01-publicacion-animal.md), [interacciones](recorrido-02-interacciones-publicacion.md) y [avances](recorrido-03-rescate-avances.md). Propone reemplazar las tablas sociales de historia única por múltiples posts. Las diferencias con [arquitectura previa](backend-architecture.md) y [contrato v2](backend-contract-v2.md) requieren una revisión conjunta antes de generar migraciones.

## 1. Decisiones de diseño

| Tema | Propuesta |
|---|---|
| Motor de referencia | PostgreSQL con PostGIS. Elección propuesta, no compromiso de infraestructura. Si se conserva MySQL se traducen tipos, índices parciales y restricciones; no se copia este diseño como SQL compatible |
| Identidades | Usuarios, organizaciones y casos: `integer` generado, positivo, compatible con IDs actuales. Otros recursos: UUID. Secuencias internas grandes no salen como números JSON sin validar rango seguro |
| Fechas | `timestamptz`, API ISO UTC; ninguna columna `hace_5_min` |
| Dinero | `bigint` en centavos y moneda separada; nunca flotante |
| Enums | `text` con `CHECK` o catálogo referenciado; valores explícitos, no strings arbitrarios |
| JSON | `jsonb` para payload de evento, bloques IA y datos variables de integración; relaciones y campos consultables tienen columnas propias |
| Archivos | Bytes en almacenamiento de objetos; DB guarda clave, metadatos y permisos. No guardar URI local ni URLs firmadas como fuente canónica |
| Autoridad | Tablas de dominio son el estado actual; eventos registran historia en la misma transacción. No se promete reconstrucción completa por replay de payloads incompletos |
| Concurrencia | Versión de recurso, bloqueo transaccional del caso, unicidad e idempotencia; sin depender de Redux para confirmar hechos |
| Borrado | Sin cascada destructiva de usuarios hacia casos. Separar retiro público, revocación, anonimización y eliminación física según política aprobada |

El uso de `geography` permite consultar radios en metros mediante `ST_DWithin`; requiere índices espaciales y pruebas de consulta. Los índices parciales permiten garantizar, por ejemplo, una sola custodia activa. Referencias: [PostGIS](https://postgis.net/docs/ST_DWithin.html), [restricciones PostgreSQL](https://www.postgresql.org/docs/current/ddl-constraints.html), [índices parciales](https://www.postgresql.org/docs/current/indexes-partial.html).

### Convenciones para el diccionario

`?` significa nullable; los demás campos son obligatorios. `→` identifica una FK. Todos los `id` son PK salvo que se indique clave compuesta. Las tablas mutables incluyen `created_at` y `updated_at`; los logs inmutables solo `created_at`, además de sus fechas de negocio. Se señalan tablas sin estas columnas. Los campos `version` comienzan en 1 y son enteros positivos. Defaults de arrays vacíos o contadores cero solo se aplican a información conocida y vacía.

Las FK usan `RESTRICT` salvo decisión explícita. Las relaciones de unión puramente técnicas pueden borrarse con su propietario durante una eliminación autorizada; no se elimina historia del dominio por retirar una publicación. Los nombres de API se convierten a camelCase y se documentan por separado.

## 2. Relaciones principales

```mermaid
erDiagram
    USERS ||--o{ CASES : reporta
    CASES ||--o{ CASE_LOCATIONS : conserva
    CASES ||--o{ CASE_PARTICIPANTS : coordina
    CASES ||--o{ CASE_EVENTS : registra
    CASES ||--o{ CASE_UPDATES : documenta
    CASES ||--o{ CASE_POSTS : publica
    CASES ||--o{ CASE_CUSTODIES : tiene
    CASES ||--o{ CUSTODY_HANDOFFS : propone
    CASES ||--o{ CASE_TASKS : organiza
    CASE_POSTS ||--o{ POST_COMMENTS : recibe
    CASE_POSTS ||--o{ POST_REACTIONS : recibe
    CASE_POSTS ||--|| POST_STATS : resume
    CASE_UPDATES ||--o{ CASE_UPDATE_MEDIA : adjunta
    MEDIA ||--o{ CASE_UPDATE_MEDIA : referencia
    USERS ||--o{ AUTH_SESSIONS : inicia
    USERS ||--o{ USER_ACTIVITY : recibe
    OPERATIONS ||--o{ OPERATION_ATTEMPTS : ejecuta
    OUTBOX_EVENTS ||--o{ EVENT_DELIVERIES : distribuye
```

No se crea todavía una tabla global `animals`: el expediente representa un animal reportado y no existe un flujo definido de identidad permanente entre casos. Duplicados se vinculan explícitamente. Si luego hay perfiles de animales, debe diseñarse su identidad, fusión y pertenencia antes de relacionarlos.

## 3. Usuarios organizaciones y autenticación

| Tabla | Campos |
|---|---|
| `users` | `id integer`, `display_name varchar(100)`, `email_normalized varchar(254) UNIQUE`, `password_hash text?`, `avatar_media_id uuid? → media`, `email_verified_at timestamptz?`, `status text`, `deleted_at timestamptz?` |
| `auth_sessions` | `id uuid`, `user_id integer → users`, `installation_id uuid?`, `expires_at timestamptz`, `revoked_at timestamptz?`, `last_seen_at timestamptz?` |
| `refresh_tokens` | `id uuid`, `session_id uuid → auth_sessions`, `token_hash text UNIQUE`, `parent_token_id uuid? → refresh_tokens`, `expires_at timestamptz`, `consumed_at timestamptz?`, `revoked_at timestamptz?` |
| `auth_action_tokens` | `id uuid`, `user_id integer → users`, `purpose text`, `token_hash text UNIQUE`, `expires_at timestamptz`, `consumed_at timestamptz?` |
| `organizations` | `id integer`, `name varchar(200)`, `status text`, `verified_at timestamptz?` |
| `organization_members` | PK `(organization_id,user_id)`, FKs a organizaciones y usuarios, `role text`, `status text` |
| `user_blocks` | PK `(blocker_user_id,blocked_user_id)`, ambas FK a usuarios, `created_at`; sin `updated_at` |

Estados de usuario: `active`, `suspended`, `anonymized`; organización: `pending`, `verified`, `suspended`; membresía: `active`, `revoked`. Rol de organización: `member`, `coordinator`, `admin`. Token de acción: `verify_email`, `reset_password`. No puede haber bloqueo de sí mismo.

No se guardan passwords, refresh tokens o tokens de recuperación en texto plano. Rotación y reutilización de refresh se resuelven con transacción por sesión; el plazo de tolerancia de solicitudes concurrentes se define en auth. Cuenta suspendida no puede iniciar nuevas escrituras. Cuenta anonimizada conserva un autor histórico neutral donde la política lo permita.

Índices: sesiones por `(user_id,revoked_at,expires_at)`, tokens por sesión y vencimiento, miembros por `(user_id,status)`. Índices únicos sobre token hash y email normalizado. `auth_action_tokens` es extensión del alcance de recuperación de cuenta, no una pantalla ya implementada.

## 4. Caso ubicación y eventos

### `cases`

| Campo | Tipo | Regla |
|---|---|---|
| `id` | integer | Identidad del expediente |
| `reporter_id` | integer → users | Autor inicial; no se reasigna al cambiar custodia |
| `title` | varchar(200) | 1–200 caracteres tras trim |
| `description` | text | 1–5000 caracteres propuestos |
| `species` | text | `perro`, `gato`, `otro` |
| `urgency` | text | `critico`, `urgente`, `observacion` |
| `status` | text | `avistado`, `en_camino`, `en_rescate`, `rescatado`, `hogar_temporal`, `adoptado` |
| `resolution` | text? | `no_encontrado`, `fallecido`, `falsa_alarma`, `duplicado` |
| `cover_media_id` | uuid? → media | Debe pertenecer al caso y estar lista |
| `version` | integer | Cambios del expediente, no cada like |
| `last_event_seq` | bigint | Secuencia monotónica por caso |
| `last_activity_at` | timestamptz | Actividad operativa o publicación, no lecturas |
| `rescued_at` | timestamptz? | Primer rescate confirmado |
| `care_anchor_at` | timestamptz? | Igual al primer rescate; no se reinicia por hogar/adopción |
| `fostered_at` | timestamptz? | Primer hito de hogar temporal, dato histórico |
| `adopted_at` | timestamptz? | Primera adopción confirmada, dato histórico; no determina por sí solo estado actual |
| `closed_at` | timestamptz? | Cierre operativo vigente |
| `closure_reason` | text? | Motivo del cierre vigente |
| `closed_by` | integer? → users | Actor del cierre |
| `duplicate_case_id` | integer? → cases | Solo para resolución duplicado; distinto de sí mismo |

Motivos estables: `adopcion_confirmada`, `custodia_estable`, `traslado_organizacion`, `reintegrado_con_tutor`; resoluciones alternativas también pueden ser motivo de cierre. `closed_at`, `closure_reason` y `closed_by` se completan juntos. `resolution` requiere cierre; un cierre estable no requiere resolución alternativa.

No derivar permanentemente `adoptado` de `adopted_at IS NOT NULL`: impediría registrar una adopción fallida. Un retorno autorizado crea historia y cambia estado explícitamente, sin borrar el primer hito. Esto modifica la derivación histórica de arquitectura previa y debe reflejarse en v2.

### Ubicaciones

| Tabla | Campos |
|---|---|
| `case_locations` | `id uuid`, `case_id integer → cases`, `purpose text`, `point geography(Point,4326)`, `coordinate_source text`, `accuracy_m double precision?`, `captured_at timestamptz?`, `confirmed_address text?`, `geocoded_address text?`, `geocoding_status text`, `geocoding_provider text?`, `version integer`, `recorded_by integer → users`, `reason text?`, `valid_from timestamptz`, `valid_to timestamptz?` |
| `case_map_projections` | PK `case_id → cases`, `source_location_id uuid → case_locations`, `point geography(Point,4326)`, `geohash varchar(12)`, `area_label text?`, `precision text`, `policy_version integer`, `updated_at`; sin `created_at` obligatorio |
| `case_tags` | PK `(case_id,tag_key)`, `case_id → cases`, `tag_key → tag_catalog`, `created_at`; sin `updated_at` |
| `tag_catalog` | PK `key varchar(50)`, `label_es varchar(100)`, `active boolean` |

`purpose`: `sighting`, `coordination`. Un punto inicial del avistamiento permanece histórico. El punto operativo puede cambiar con autor y motivo, cerrando vigencia anterior. Cada propósito admite solo una ubicación vigente por caso. La dirección de custodia se guarda aparte y nunca mueve el avistamiento.

`coordinate_source`: `device`, `manual_pin`, `import`; geocoding: `pending`, `resolved`, `failed`, `not_requested`. Precisión es no negativa o null; `captured_at` desconocida es null para importaciones. Coordenadas ausentes o vacías se rechazan antes de crear el punto. Orden de construcción: longitud y latitud; API recibe campos nombrados. `precision`: `aproximada` o `exacta`, controlada por política. Geohash es una derivación para zonas, no otra ubicación editable.

Índices: GiST sobre puntos; único parcial `(case_id,purpose) WHERE valid_to IS NULL`; B-tree de vigencia por caso. La relación de proyección con una ubicación del mismo caso se garantiza por FK compuesta. Las direcciones calculadas pueden actualizarse con versión; no reemplazan `confirmed_address`.

### Historia

| Tabla | Campos |
|---|---|
| `case_events` | `id bigint` interno, `case_id → cases`, `seq bigint`, `type text`, `actor_user_id integer? → users`, `status_before text?`, `status_after text?`, `description text`, `payload jsonb`, `schema_version integer`, `occurred_at timestamptz`, `interaction_id uuid`; log inmutable |
| `case_closures` | `id uuid`, `case_id → cases`, `reason text`, `summary text`, `final_update_id uuid? → case_updates`, `closed_by → users`, `closed_at timestamptz`, `reopened_by integer? → users`, `reopened_at timestamptz?`, `reopen_reason text?` |

Único `(case_id,seq)`; índice de lectura por ese mismo par. Payload validado por tipo y versión; ningún secreto. Un evento automático puede tener actor null. Un solo cierre vigente por caso. El cierre vigente y campos resumidos del caso cambian en la misma transacción.

## 5. Participación seguimiento y ofertas

| Tabla | Campos |
|---|---|
| `case_participants` | `id uuid`, `case_id → cases`, `user_id → users`, `role text`, `state text`, `eta_seconds integer?`, `eta_updated_at timestamptz?`, `travel_mode text?`, `joined_at timestamptz`, `arrived_at timestamptz?`, `completed_at timestamptz?`, `cancelled_at timestamptz?` |
| `case_follows` | PK `(case_id,user_id)`, FKs correspondientes, `created_at`; sin `updated_at` |
| `case_offers` | `id uuid`, `case_id → cases`, `offered_by → users`, `kind text`, `message text`, `status text`, `reviewed_by integer? → users`, `reviewed_at timestamptz?`, `expires_at timestamptz?`, `version integer` |
| `user_case_preferences` | PK `(user_id,case_id)`, FKs correspondientes, `notification_mode text`, `archived_at timestamptz?` |

Participante: rol `reportante`, `rescatista`, `hogar_temporal`, `veterinaria`, `adoptante`; estado `interesado`, `en_camino`, `en_sitio`, `completado`, `cancelado`. Único `(case_id,user_id,role)`; viajes no negativos. Cancelar y reactivar actualiza el vínculo; eventos conservan el historial. El rol `seguidor` del API se proyecta desde `case_follows`, no se duplica físicamente como participante.

Oferta: `transport`, `foster_home`, `adoption`, `supplies`, `other`; estado `pending`, `accepted`, `rejected`, `cancelled`, `expired`. Único parcial `(case_id,offered_by,kind)` para ofertas pendientes. Aceptar oferta de hogar habilita una propuesta de custodia; no entrega el animal ni confirma adopción. Modos de aviso: `inmediata`, `resumen_diario`, `silenciada`.

Índices para participantes por `(user_id,state,case_id)` y `(case_id,state)`; ofertas por `(case_id,status,created_at)`; seguimiento por `(user_id,case_id)`. Cancelar al último participante temprano recalcula estado; si alguien continúa en sitio no regresa a avistado.

## 6. Custodia adopción y atención veterinaria

| Tabla | Campos |
|---|---|
| `custody_handoffs` | `id uuid`, `case_id → cases`, `from_custody_id uuid? → case_custodies`, `proposed_by → users`, `recipient_user_id integer? → users`, `recipient_organization_id integer? → organizations`, `kind text`, `note text?`, `status text`, `expires_at timestamptz`, `responded_by integer? → users`, `responded_at timestamptz?`, `version integer` |
| `case_custodies` | `id uuid`, `case_id → cases`, `holder_user_id integer? → users`, `holder_organization_id integer? → organizations`, `responsible_user_id → users`, `kind text`, `handoff_id uuid? → custody_handoffs`, `started_at timestamptz`, `ended_at timestamptz?`, `ended_reason text?` |
| `custody_locations` | `id uuid`, `custody_id → case_custodies`, `point geography(Point,4326)?`, `address text?`, `recorded_by → users`, `valid_from timestamptz`, `valid_to timestamptz?` |
| `adoptions` | `id uuid`, `case_id → cases`, `adopter_user_id integer? → users`, `adopter_organization_id integer? → organizations`, `verified_by → users`, `verified_at timestamptz`, `note text?`, `status text`, `ended_at timestamptz?`, `ended_reason text?` |
| `vet_visits` | `id uuid`, `case_id → cases`, `recorded_by → users`, `organization_id integer? → organizations`, `occurred_at timestamptz`, `summary text`, `visibility text`, `follow_up_at timestamptz?` |
| `vet_visit_media` | PK `(visit_id,media_id)`, FKs a visita y media; sin timestamps obligatorios |

En titulares o receptores, exactamente uno de usuario u organización debe existir. Si es organización, el actor que acepta debe ser miembro con permiso; la responsabilidad operativa queda en un usuario verificable. Índice único parcial en `case_custodies(case_id) WHERE ended_at IS NULL`. Handoff único por custodia recibida; única propuesta pendiente por caso para esta primera versión. Estados de propuesta: `pending`, `accepted`, `rejected`, `cancelled`, `expired`.

Custodia: tipo `veterinaria`, `hogar_temporal`, `organizacion`, `adoptante`, `tutor`; fechas finales posteriores al inicio. Una adopción verificada cierra la custodia temporal y crea custodia de adoptante, de manera que siga existiendo un responsable durante el acompañamiento. Esta decisión amplía v2 y requiere actualizar sus efectos de adopción. Adopción: `active`, `ended`; única activa por caso.

Retorno por adopción fallida termina adopción y custodia vigente, registra motivo, propone nuevo responsable y cambia el estado autorizado sin borrar hitos. Si nadie acepta todavía, queda responsable pendiente explícito. La dirección privada de hogar/adoptante nunca aparece en DTO público. La visita documenta atención; no debe presentar automáticamente al autor como veterinario acreditado.

## 7. Avances tareas y cierre

| Tabla | Campos |
|---|---|
| `case_updates` | `id uuid`, `case_id → cases`, `author_id → users`, `kind text`, `text text`, `condition text`, `visibility text`, `occurred_at timestamptz`, `version integer`, `withdrawn_at timestamptz?` |
| `case_update_media` | PK `(update_id,media_id)`, `update_id → case_updates`, `media_id → media`, `position integer` |
| `case_tasks` | `id uuid`, `case_id → cases`, `type text`, `title varchar(200)`, `assigned_to_user_id integer? → users`, `status text`, `is_critical boolean`, `due_at timestamptz?`, `completed_at timestamptz?`, `completed_by_update_id uuid? → case_updates`, `deduplication_key text?`, `version integer` |

Avance: texto 1–2000 tras trim; tipo `estado_general`, `atencion_veterinaria`, `tratamiento`, `custodia`, `busqueda_hogar`, `adopcion`; condición `mejorando`, `estable`, `requiere_atencion`; visibilidad `equipo`, `publica`. La visibilidad nunca se deduce de la presencia de foto. Una actualización pública puede mostrarse sin crear un post social.

**No hay tabla de semanas ni columna editable `week_number`.** Se calcula por intervalos de 168 horas desde `care_anchor_at`, usando `occurred_at`. El número que devuelve la API es derivado. Índice de avances `(case_id,occurred_at DESC,id DESC)` filtrado por visibilidad cuando corresponda.

Tarea: `pendiente`, `en_progreso`, `completada`, `cancelada`; tipo `actualizar_progreso`, `asignar_custodia`, `consulta_veterinaria`, `tratamiento`, `otro`. Índice por `(assigned_to_user_id,status,due_at)`. Único parcial `(case_id,deduplication_key)` para tareas abiertas con clave no nula. Recordatorio de avance usa una clave por caso, responsable vigente y finalidad, sin crear uno por cada worker.

Completar tarea y crear avance es una transacción. La tarea referenciada debe ser del mismo caso y estar autorizada. Un cierre valida pendientes críticos, destino y adopción según motivo; cancela recordatorios no críticos. Historia de cierre se conserva en `case_closures`.

## 8. Media y publicación pública

### Almacenamiento

| Tabla | Campos |
|---|---|
| `media` | `id uuid`, `case_id integer? → cases`, `owner_user_id → users`, `kind text`, `access_scope text`, `storage_key text UNIQUE`, `mime_type text`, `bytes bigint`, `width_px integer?`, `height_px integer?`, `checksum_sha256 text`, `captured_at timestamptz?`, `caption text?`, `label text?`, `processing_status text`, `moderation_status text`, `derived_from_media_id uuid? → media`, `deleted_at timestamptz?` |
| `media_variants` | `id uuid`, `media_id → media`, `variant text`, `storage_key text UNIQUE`, `mime_type text`, `bytes bigint`, `width_px integer`, `height_px integer`, `processing_status text` |

`kind`: `reporte`, `evolucion`, `post_cover`, `evidencia_vet`, `avatar`, `share_image`. `access_scope`: `public`, `team`, `private`; procesamiento `pending`, `ready`, `failed`; moderación `pending`, `approved`, `rejected`. Tamaños positivos y dimensiones positivas cuando existan. Único `(media_id,variant)`; el checksum sirve para integridad, no convierte un archivo privado en público por coincidencia.

Los bytes viven fuera de la DB. URL CDN pública se construye desde la clave aprobada; URL privada se firma al consultar. Un post derivado de un avance privado obtiene una copia pública aprobada y sin metadatos sensibles. No cambia `access_scope` del original. Acceso exige además contexto: `team` verifica el caso y `private` el propietario.

### Posts

| Tabla | Campos |
|---|---|
| `case_posts` | `id uuid`, `case_id → cases`, `author_id → users`, `purpose text`, `caption text`, `cover_media_id → media`, `source_update_id uuid? → case_updates`, `publication_status text`, `version integer`, `published_at timestamptz?`, `withdrawn_at timestamptz?` |
| `post_revisions` | PK `(post_id,version)`, `post_id → case_posts`, `caption text`, `cover_media_id → media`, `changed_by → users`, `change_reason text?`, `created_at`; sin `updated_at` |
| `post_stats` | PK `post_id → case_posts`, `comment_count bigint DEFAULT 0`, `like_count bigint DEFAULT 0`, `version bigint DEFAULT 1`, `updated_at` |
| `post_share_assets` | `id uuid`, `post_id → case_posts`, `post_version integer`, `format text`, `media_id uuid? → media`, `operation_id uuid? → operations`, `status text` |

Objetivos: `pedir_ayuda`, `buscar_hogar_temporal`, `buscar_adopcion`, `contar_avance`, `contar_resultado`. Estado: `draft`, `processing`, `pending_review`, `published`, `rejected`, `withdrawn`. Texto propuesto 1–2000 caracteres; portada obligatoria para publicar. Muchos posts por caso, incluso antes del rescate. Borrador inicial puede permanecer solo en dispositivo; fila `draft` se usa únicamente si se implementa guardado remoto autenticado.

`source_update_id` debe ser del caso, es privado y no se serializa públicamente. `published_at` se fija al publicar por primera vez; editar no lo reinicia. Permalink se deriva del UUID y configuración del dominio, no se duplica como texto editable. Compartir imagen no exige QR en DB; un QR es una variante derivada de la URL.

Índices de posts `(case_id,published_at DESC,id DESC)` y de feed sobre publicados. Único `(post_id,post_version,format)` para assets; FK compuesta a revisión asegura correspondencia. Versión del post cambia por contenido o publicación; stats tiene su propio reloj. Revisiones y originales retirados son internos, sujetos a retención; no sirven de bypass público.

## 9. Comentarios likes y moderación

| Tabla | Campos |
|---|---|
| `post_comments` | `id uuid`, `post_id → case_posts`, `author_id → users`, `text text`, `status text`, `version integer`, `edited_at timestamptz?`, `withdrawn_at timestamptz?` |
| `post_reactions` | PK `(post_id,user_id)`, FKs a post y usuario, `reaction text`, `created_at`; sin `updated_at` obligatorio |
| `content_reports` | `id uuid`, `reporter_id → users`, `post_id uuid? → case_posts`, `comment_id uuid? → post_comments`, `reason text`, `details text?`, `status text`, `reviewed_by integer? → users`, `reviewed_at timestamptz?` |
| `moderation_actions` | `id uuid`, `report_id uuid? → content_reports`, `actor_id → users`, `post_id uuid? → case_posts`, `comment_id uuid? → post_comments`, `action text`, `reason text`, `created_at`; inmutable |

Comentario 1–500 caracteres; estado `published`, `withdrawn`, `hidden`. Primera versión sin respuestas anidadas. Reacción inicial única `corazon`; quitarla elimina la fila activa. PUT repetido no suma y DELETE repetido no resta. Si se agregan reacciones distintas, mantener una reacción activa por usuario/post y versionar API.

Reporte y acción de moderación apuntan exactamente a un post o comentario, con `CHECK` de exclusión entre ambas FK. Reporte: `pending`, `reviewed`, `dismissed`; razón de catálogo inicial `spam`, `harassment`, `privacy`, `graphic_content`, `misinformation`, `other`. Acción: `hide`, `restore`, `withdraw`, `warn`; permisos de moderador explícitos. Reporte pendiente único por actor y destino mediante índices parciales separados para cada FK.

Índice de comentarios `(post_id,created_at,id)`; stats no negativos. Mutación de comentario/reacción y cambio real de conteos se guardan juntos con bloqueo del registro de stats. Cambios sin efecto no incrementan versión ni notifican otra vez. Un job de reconciliación compara conteos con filas visibles, no inventa cifras. Likes y comentarios no incrementan `cases.version` ni el seq del expediente.

## 10. Plan asistente y coordinación

| Tabla | Campos |
|---|---|
| `rescue_plans` | `id uuid`, `case_id → cases`, `user_id → users`, `version integer`; único `(case_id,user_id)` |
| `rescue_plan_steps` | PK `(plan_id,step_key)`, `plan_id → rescue_plans`, `position integer`, `title text`, `description text`, `icon text`, `status text`, `triggers_transition text?`; único `(plan_id,position)` |
| `ai_conversations` | `id uuid`, `case_id → cases`, `user_id → users`; único `(case_id,user_id)` |
| `ai_messages` | `id uuid`, `conversation_id → ai_conversations`, `seq bigint`, `role text`, `content text`, `blocks jsonb`, `client_message_id uuid?`, `generation_id uuid? → ai_generations`, `model text?`; log |
| `ai_attachments` | `id uuid`, `conversation_id → ai_conversations`, `owner_user_id → users`, `storage_key text UNIQUE`, `mime_type text`, `bytes bigint`, `width_px integer?`, `height_px integer?`, `status text` |
| `ai_message_attachments` | PK `(message_id,attachment_id)`, FKs respectivas; sin timestamps obligatorios |
| `ai_generations` | `id uuid`, `conversation_id → ai_conversations`, `user_message_id uuid → ai_messages`, `operation_id uuid → operations`, `assistant_message_id uuid? → ai_messages`, `provider_request_id text?`, `context_version integer` |
| `coordination_messages` | `id uuid`, `case_id → cases`, `seq bigint`, `author_id → users`, `client_message_id uuid`, `text text`, `edited_at timestamptz?`, `withdrawn_at timestamptz?` |
| `coordination_reads` | PK `(case_id,user_id)`, FKs respectivas, `last_read_seq bigint`, `updated_at` |

Plan: estados `done`, `active`, `next`, `pending`, `skipped`; iconos `hand`, `eye`, `shield`, `vet`, `run`. `currentStep` es derivado de pasos validados, no otra columna editable. Completar paso con transición comparte la transacción de rescate; omitirlo no confirma rescate.

IA: roles persistidos `user`, `assistant`, `system`; mensajes system nunca se exponen al cliente y no admiten entrada directa del usuario. Índices únicos de conversación/seq y conversación/client_message_id no nulo. Una generación por mensaje de usuario en primera versión; único `assistant_message_id` no nulo. La FK circular se resuelve insertando mensaje, generación y vínculo en transacción, con columnas nullable donde corresponda.

El adjunto pertenece a la misma conversación que el mensaje; FK compuesta o trigger lo garantiza. No se mezcla con media pública. `blocks` usa schema validado; cards se derivan para API heredada si se necesita, sin guardar dos versiones independientes. Un chunk no es una fila de mensaje confirmada; el resultado final se persiste una vez.

Coordinación: único `(case_id,seq)` y `(case_id,author_id,client_message_id)`; lectura solo avanza hasta una secuencia existente del caso. Acceso a mensajes depende de roles vigentes. Seguir un caso no otorga acceso al equipo ni a la IA de otro usuario.

## 11. Actividad push y consultas personales

| Tabla | Campos |
|---|---|
| `user_activity` | `id uuid`, `recipient_id → users`, `actor_id integer? → users`, `type text`, `case_id integer? → cases`, `post_id uuid? → case_posts`, `event_id uuid → outbox_events`, `group_key text?`, `read_at timestamptz?`, `created_at` |
| `device_installations` | `id uuid`, `user_id integer? → users`, `platform text`, `provider text`, `token_ciphertext text?`, `token_fingerprint text?`, `enabled boolean`, `last_seen_at timestamptz`, `disabled_at timestamptz?` |
| `notification_deliveries` | `id uuid`, `activity_id uuid? → user_activity`, `installation_id → device_installations`, `deduplication_key text`, `status text`, `attempt_count integer`, `next_attempt_at timestamptz?`, `provider_receipt_id text?`, `last_error_code text?`, `sent_at timestamptz?` |
| `digest_batches` | `id uuid`, `user_id → users`, `period_start timestamptz`, `period_end timestamptz`, `status text` |
| `digest_items` | PK `(batch_id,activity_id)`, FKs respectivas; único `activity_id` para no repetir la misma actividad entre resúmenes; sin timestamps obligatorios |
| `user_case_inbox` | PK `(user_id,case_id)`, FKs respectivas, `attention text`, `next_action_type text?`, `next_action_due_at timestamptz?`, `unread_coordination_count integer`, `last_activity_at timestamptz`, `projection_version bigint`, `updated_at` |

Único `(recipient_id,event_id)` en actividad y `(installation_id,deduplication_key)` en entregas. Batches únicos `(user_id,period_start,period_end)`. Antes de enviar se revalidan preferencias, sesión del dispositivo y visibilidad actual. Logout desactiva token de esa instalación; cambiar cuenta no entrega avisos de la cuenta anterior. El token se protege en reposo y no se imprime en logs.

Estados de entrega: `pending`, `running`, `sent`, `failed`, `cancelled`; `sent` significa aceptación por proveedor, no lectura humana. Recibos actualizan fallos definitivos y desactivan tokens inválidos. Inbox es proyección reconstruible, no autoridad de custodia o permisos. El dato personalizado `myReaction` se consulta por usuario; no se persiste dentro del post compartido.

## 12. Trabajos webhooks idempotencia y auditoría

| Tabla | Campos |
|---|---|
| `operations` | `id uuid`, `owner_user_id integer? → users`, `type text`, `status text`, `input_schema_version integer`, `input jsonb`, `result jsonb?`, `error_code text?`, `error_message text?`, `retryable boolean`, `attempt_count integer`, `max_attempts integer`, `next_attempt_at timestamptz?`, `lease_owner text?`, `lease_until timestamptz?`, `resource_type text?`, `resource_id text?`, `resource_version integer?`, `parent_operation_id uuid? → operations` |
| `operation_attempts` | `id uuid`, `operation_id → operations`, `attempt_number integer`, `started_at timestamptz`, `finished_at timestamptz?`, `outcome text?`, `error_code text?`; único `(operation_id,attempt_number)` |
| `outbox_events` | `id uuid`, `type text`, `schema_version integer`, `aggregate_type text`, `aggregate_id text`, `aggregate_version bigint?`, `payload jsonb`, `interaction_id uuid`, `created_at`; inmutable |
| `event_deliveries` | `id uuid`, `event_id → outbox_events`, `destination text`, `deduplication_key text`, `status text`, `attempt_count integer`, `next_attempt_at timestamptz?`, `lease_until timestamptz?`, `delivered_at timestamptz?`, `last_error_code text?` |
| `webhook_receipts` | `id uuid`, `provider text`, `provider_event_id text`, `type text`, `external_resource_id text?`, `occurred_at timestamptz?`, `received_at timestamptz`, `payload jsonb`, `processing_status text`, `operation_id uuid? → operations`, `processed_at timestamptz?`, `last_error_code text?` |
| `request_idempotency` | `id uuid`, `actor_scope text`, `operation_scope text`, `key uuid`, `request_hash text`, `status text`, `response_status integer?`, `response_body jsonb?`, `operation_id uuid? → operations`, `expires_at timestamptz` |
| `interaction_audit` | `id uuid`, `interaction_id uuid`, `actor_id integer? → users`, `action text`, `resource_type text?`, `resource_id text?`, `outcome text`, `request_id uuid?`, `metadata_redacted jsonb`, `created_at`; inmutable |

Operaciones: `pending`, `running`, `succeeded`, `failed`, `cancelled`. Recepción webhook: `pending`, `processing`, `processed`, `failed`, `ignored`. Idempotencia: `processing`, `completed`, `failed`; una operación inválida no se convierte en replay exitoso. El tratamiento de errores reintentables y expiración debe ser uniforme por endpoint.

Unicidad: `(actor_scope,operation_scope,key)`, `(provider,provider_event_id)`, `(event_id,destination,deduplication_key)`. Índices de trabajos por `(status,next_attempt_at)` y reservas por vencimiento. El worker reclama trabajo con exclusión transaccional; las reservas no sustituyen idempotencia del efecto externo.

`resource_type/resource_id` y `aggregate_type/aggregate_id` son referencias polimórficas de operación y mensajería, no FK de negocio. Se validan con catálogo y reconciliación. Las relaciones de dominio sí usan FK reales. Una operación interna puede tener propietario null; el endpoint de usuario no expone operaciones internas ni devuelve todo el input.

La firma webhook se verifica antes de encolar o confiar en payload. Se persiste recepción antes de confirmar `2xx`. Un evento desordenado no retrocede el recurso. Outbox se crea con la transacción de dominio, no después como llamada vulnerable a caída. Restaurar conexión no garantiza entrega al cliente; REST recupera snapshots.

## 13. Donaciones como módulo separado

Se incluye para reservar un diseño coherente, sin bloquear el flujo inicial por no tener proveedor de pagos elegido.

| Tabla | Campos |
|---|---|
| `donation_campaigns` | `id uuid`, `case_id → cases`, `title text`, `currency char(3)`, `goal_cents bigint`, `minimum_cents bigint`, `status text`, `version integer` |
| `checkout_sessions` | `id uuid`, `campaign_id → donation_campaigns`, `donor_user_id integer? → users`, `provider text`, `provider_session_id text?`, `amount_cents bigint`, `currency char(3)`, `status text`, `expires_at timestamptz?` |
| `payments` | `id uuid`, `campaign_id → donation_campaigns`, `checkout_session_id uuid? → checkout_sessions`, `provider text`, `provider_payment_id text`, `donor_user_id integer? → users`, `amount_cents bigint`, `currency char(3)`, `status text`, `confirmed_at timestamptz?` |
| `payment_adjustments` | `id uuid`, `payment_id → payments`, `provider text`, `provider_adjustment_id text`, `type text`, `amount_cents bigint`, `status text`, `occurred_at timestamptz` |

Campaña: `draft`, `active`, `paused`, `closed`; checkout: `pending`, `completed`, `expired`, `cancelled`; pago: `pending`, `confirmed`, `failed`, `cancelled`; ajuste: `refund`, `chargeback`, con estado `pending`, `confirmed`, `failed`, `reversed`. Importes positivos, moneda coherente por campaña. Únicos `(provider,provider_payment_id)` y `(provider,provider_adjustment_id)`; sesión externa única cuando exista. Una campaña activa por caso y moneda en primera versión.

El webhook verificado crea o actualiza pagos y ajustes. Volver desde checkout no confirma pago. El monto recaudado se calcula desde pagos confirmados menos ajustes confirmados según política, no se incrementa ciegamente por recepción de callbacks. Definir donantes anónimos y conteo de donantes antes de exponer `donorCount`; no se adivina identidad por email ni se almacena tarjeta.

## 14. Restricciones que cruzan tablas

Una FK simple no evita vincular una foto o tarea de otro caso. Cada tabla hija que necesite comprobar pertenencia debe incluir `case_id`, con FK compuesta a `(case_id,id)` único del padre, o un trigger de integridad equivalente. La API valida permisos y la DB protege pertenencia también en escrituras internas.

| Regla | Protección propuesta |
|---|---|
| Cover, avance, tarea y post del mismo caso | FK compuesta o trigger; validación transaccional |
| Una custodia vigente | Índice único parcial por caso |
| Un cierre vigente | Índice único parcial por caso con reapertura null |
| Una adopción activa | Índice único parcial por caso y estado |
| Receptor usuario u organización | CHECK de exactamente una FK no nula |
| Secuencias de caso o conversación | Incremento bajo bloqueo y UNIQUE del ámbito |
| Acciones sin permisos | Servicio autenticado y consultas autorizadas; opcionalmente RLS como defensa adicional con contexto correcto |
| Fecha futura de avance | Validación al escribir usando reloj servidor; no CHECK dependiente de `now()` |
| Rescate y ancla coherentes | CHECK de nulabilidad/igualdad; servicio evita cambios después del primer rescate |
| Cierre con tareas críticas | Validación y bloqueo del caso; escritores de tareas siguen el mismo protocolo |
| Cambio de custodia y tareas | Cerrar/crear custodia, eventos, tarea y outbox en transacción |
| Stats de post | Mutación bajo bloqueo de stats y reconciliación |

No se implementan CHECK que consulten otras tablas: la pertenencia usa FK, trigger o servicio según el caso. La responsabilidad y el control de concurrencia deben estar documentados para scripts, workers y endpoints, no solo para una ruta.

## 15. Datos derivados y datos que no deben duplicarse

| Dato | Cómo se obtiene |
|---|---|
| Día y semana de cuidados | Ancla, `occurred_at` o instante de consulta; cierre congela contador actual |
| Distancia | Punto del observador y ubicación autorizada; no se guarda por usuario en el caso |
| ETA visible | `eta_seconds` y `eta_updated_at`; dato estimado, no promesa de llegada |
| Coming count | Participantes activos en camino según política, no todos los roles |
| Current custody | Custodia con `ended_at IS NULL` |
| Capacidades y nextAction | Roles, estado, custodia, tareas y política; no array editable en cases |
| URL pública del post | Dominio configurado más UUID; alias si migra una URL anterior |
| URL firmada de media | Autorización y clave de almacenamiento |
| Current step | Pasos del plan |
| Presencia de viewers | Store efímero compartido con TTL, no DB histórica ni contador persistido |
| Inbox y stats | Proyecciones reconstruibles con reglas de consistencia |

No almacenar arrays de comentarios, likes, participantes o fotos dentro de `cases`. No guardar nombre del autor como sustituto de su ID. Si se necesita preservar una atribución histórica, definir un snapshot redactable separado; no mezclarlo con el perfil vigente.

## 16. Ejemplo de escrituras por acción

| Acción | Escrituras de dominio | Contadores e historia |
|---|---|---|
| Reportar animal | cases, ubicación, media, vínculo reportante, tags | evento reporte, versión inicial, outbox |
| Publicar pedido de ayuda | case_posts, revisión, media pública autorizada, post_stats | evento post_publicado, versión del caso, outbox |
| Comentar | post_comments | comment_count y stats.version; actividad y outbox; sin cambiar caso |
| Dar like | post_reactions si no existía | like_count y stats.version solo si cambia; aviso deduplicado |
| Confirmar rescate | cases y participantes | evento, puntos si aplica, ancla única, outbox |
| Proponer entrega | custody_handoffs | caso versionado, evento y aviso al receptor |
| Aceptar entrega | handoff, cierre custodia previa, nueva custodia, tarea | eventos y versión; ubicación original intacta |
| Subir avance | case_updates, media, unión, tareas | evento y versión; sin cambiar adopción o custodia |
| Publicar avance como post | nuevo post, revisión y copia pública de media | stats propios; avance original mantiene permisos |
| Confirmar adopción | adoptions, custodia de adoptante, cases, tareas | eventos, outbox; no cierra por sí solo |
| Cerrar | case_closures, cases, cancelación de recordatorios | evento y outbox; no exige publicar |
| Compartir | opcional operación de imagen y asset | analítica separada; no like ni evento de rescate |

Si se conserva gamificación, agregar `user_point_ledger(id uuid,user_id,event_case_id,case_event_seq,reason,points,created_at)` con FK al evento y unicidad por usuario/evento/motivo. El saldo es una proyección; repetir rescate no suma puntos nuevamente. No bloquear el núcleo por no haber aprobado gamificación.

## 17. Migración desde la DB actual

1. Inspeccionar esquema, migraciones aplicadas y filas reales; hacer respaldo verificable. No asumir que archivos TS y JS representan la DB desplegada.
2. Preservar IDs de usuarios y casos; ajustar secuencias después de importar. Mapear IDs nuevos de recursos en una tabla temporal de migración.
3. Convertir punto MySQL validando SRID y orden de ejes con puntos conocidos. No transformar por intuición ni reemplazarlo por dirección geocodificada.
4. Importar fotos como media identificable; conservar referencias antiguas mediante alias controlados si están compartidas. No declarar aprobados archivos sin revisión de política.
5. Mapear rescuers a participantes con identidad de usuario verificada. No usar el ID de participación como ID de usuario cuando falta la relación.
6. Importar timeline ordenado y generar seq estable; conservar fecha y tipo, no strings “hace N minutos”. Marcar lo que no tenga actor verificable.
7. Importar hitos disponibles sin inventar `rescued_at` desde la primera foto. Ancla desconocida queda pendiente de reparación explícita, no fecha estimada presentada como cierta.
8. Si hay historias reales, migrarlas como posts con alias permanente; comentarios de caso requieren una política de asociación, nunca copiarlos a cada post.
9. Comparar conteos, FKs, archivos faltantes, duplicados y permisos con muestreo de casos completos. Ensayar corte de escrituras y reversión antes de producción.
10. Activar frontend contra una sola superficie coherente por caso y retirar adaptadores cuando no haya consumidores heredados.

No inferir adopción, custodia o consentimiento de publicación porque una foto o descripción sugiera que ocurrieron.

## 18. Decisiones pendientes antes de generar SQL

- Confirmar motor y versión administrada, PostGIS, proveedor de almacenamiento y estrategia de respaldos/restauración.
- Aprobar la custodia de adoptante y retornos; actualizar contrato de transiciones y precedencia de esta propuesta frente a arquitectura anterior.
- Aprobar límites de textos/archivos, moderación previa o posterior y controles para fotos sensibles.
- Definir plazos de retención para borradores, adjuntos IA, revisiones, webhooks, auditoría, idempotencia y datos de usuarios que eliminan su cuenta.
- Definir permisos de organizaciones, datos de adoptantes sin cuenta y cómo confirmar identidad sin inventar un usuario.
- Confirmar si los comentarios solo viven en posts o también habrá discusión pública del caso; no implementar ambas sin alcance claro.
- Definir catálogo cerrado de notificaciones y nextAction, además de fallback para versiones futuras.
- Elegir proveedor de pagos si se activa donación y política de reembolsos/conteos.
- Generar migraciones y pruebas de restricciones, carreras de concurrencia, recuperación de workers y serialización pública/privada.

El siguiente entregable es el DDL y las migraciones revisadas contra este modelo y el contrato actualizado. Este archivo no modifica la base actual.
