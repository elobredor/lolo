# Endpoints necesarios para el MVP de Lolo

Fecha: 24 de noviembre de 2026. Base propuesta: `/api/v2`.
Estado: alcance a implementar; no inventario de rutas funcionando hoy.

Este archivo delimita el backend del lanzamiento: OAuth/OIDC, bucket, casos,
rescate, cuidador, avances, posts, comentarios y likes. IA y plan se incluyen
como módulo de entrega porque siguen en el frontend y ya tienen maqueta;
pueden desactivarse explícitamente, pero no omitirse dejando controles activos.
Las [funciones futuras](endpoints-futuro.md) se documentan por separado.

Los nombres nuevos concretan el [modelo MVP](modelo-db-mvp.md). Tienen precedencia
de alcance sobre los módulos ampliados; antes de implementar se deben actualizar
OpenAPI y tipos del cliente. No certifican compatibilidad con el router actual.

## 1. Convenciones comunes

- Público: no exige sesión, pero retorna exclusivamente datos públicos.
- Sesión: token de Lolo o token del servicio de identidad elegido y validado;
  nunca cualquier access token externo recibido del teléfono.
- Cada escritura valida permisos y toma el actor de sesión; no acepta `userId`
  como sustituto del actor autenticado.
- `K`: `Idempotency-Key` UUID requerido. Misma clave y contenido recupera el
  resultado; otra carga con la misma clave produce `409`.
- `V`: `If-Match` requerido, con versión obtenida en lectura; conflicto devuelve
  `409` y recurso vigente permitido. Transiciones validan bajo bloqueo del caso.
- Respuestas `{data}`; listas `{data:[],meta:{nextCursor,hasMore}}`. DELETE
  devuelve `200 {data}` para conservar una sola convención, sin `204`.
- Errores `{error,message,details,requestId}`; mensaje en español. HTTP `401`
  sin sesión válida, `403` sin permiso, `404` no disponible, `409` conflicto,
  `422` validación, `413` tamaño, `415` formato, `429` límite.
- Listados por cursor opaco, `limit=30`, máximo 100. Eventos usan `afterSeq`.
- IDs enteros de usuario/caso; UUID en otros recursos; fechas UTC; radio en
  metros. No devolver datos de presentación como “hace 5 min”.

## 2. OAuth y sesión

No habrá `/auth/register` o `/auth/login` con password en el nuevo MVP. El primer
ingreso externo crea usuario e identidad verificada en una transacción.

| Método y ruta | Acceso | Entrada y respuesta |
|---|---|---|
| `POST /auth/oauth/:provider/start` | Público | Inicia intento breve de autenticación y devuelve datos de autorización para un cliente/redirect registrados |
| `POST /auth/oauth/:provider/exchange` | Público | Consume intento y prueba del flujo elegido; valida identidad y devuelve usuario interno y sesión |
| `POST /auth/refresh` | Refresh válido | Rota credenciales de Lolo; no crea otra identidad |
| `POST /auth/logout` | Sesión | Revoca sesión actual y desconecta su acceso autenticado; `200 {data:{loggedOut:true}}` |
| `GET /auth/me` | Sesión | Usuario interno y estado de cuenta |

Las dos primeras rutas son el adaptador propuesto para autenticación propia:
parámetros exactos dependen del proveedor y del flujo aprobado. Deben cerrar
state/nonce, PKCE, redirects permitidos, expiración y consumo único antes de
implementar. No se permiten URLs de redirección arbitrarias, credenciales en
URLs de retorno ni un endpoint que confíe en email/subject enviado sin verificar.

Si se elige autenticación administrada, su SDK puede sustituir inicio,
intercambio, refresh y logout. La API mantiene lectura del perfil interno y
autorización; no se construyen dos sistemas de sesiones. Proveedor y estrategia
son una dependencia pendiente, no una razón para regresar a passwords.

## 3. Cuenta y bandeja mínima

| Método y ruta | Acceso | Función |
|---|---|---|
| `PATCH /users/me` | Sesión, V | Cambia nombre público; no modifica email externo ni identidad |
| `GET /users/me/cases` | Sesión | Lista casos reportados, con participación, cuidado o seguimiento; filtros `relation` y `status`, cursor |
| `DELETE /users/me` | Sesión y autenticación reciente | Solicita eliminación/anonimización; revoca sesiones y retira datos según política; conserva referencias históricas permitidas |

El perfil editable requiere `users.version` en el modelo; agregarlo junto a
este endpoint. Eliminación requiere política de retención y responsable de
casos activos definidos antes de habilitarse. Respuesta puede ser `202` con
operación durable; nunca declarar borrado total si aún está pendiente.
Bandeja se consulta con joins indexados, sin tabla `user_case_inbox` para MVP.

## 4. Reporte y consulta del caso

| Método y ruta | Acceso | Entrada y resultado |
|---|---|---|
| `POST /cases` | Sesión, K | Multipart `metadata` y `photo`; crea caso, foto y evento; `201 {data:CaseDetail}` |
| `GET /cases/nearby` | Público | `lat,lng,radiusM`; resumen y punto público aproximado |
| `GET /cases/:caseId` | Público/personalizado | Detalle público o ampliado según sesión; incluye versión y capacidades vigentes |
| `PATCH /cases/:caseId` | Sesión autorizada, V | Corrige título/descripción y datos permitidos; no cambia estado por PATCH genérico |
| `GET /cases/:caseId/events` | Público/personalizado | `afterSeq`; eventos autorizados ascendentes, `meta.lastEventSeq` y señal de necesidad de refetch |

Metadata inicial: `title`, `description`, `species`, `urgency`, `location`
con `lat,lng,source,capturedAt,accuracyM,address,addressSource` según nulabilidad
del modelo. Foto inicial obligatoria propuesta, hasta 5 MiB, MIME real validado.
Campos de estado, actor y timestamps del servidor no los controla el cliente.

Una corrección autorizada de ubicación preserva el valor anterior en evento;
no mueve el pin por cambios del GPS del observador. Dirección confirmada no
se sobrescribe con reverse geocoding tardío. Ubicación exacta solo para roles
autorizados y lecturas públicas sin dirección precisa.

Eventos privados no se muestran al visitante: el cursor avanza sobre el flujo
del caso aunque filtre entradas, y la respuesta informa progreso. Por ello el
cliente no interpreta un hueco de seq como permiso para consultar datos privados.
Un socket con cambio invalida recursos; REST reconstruye el snapshot permitido.

## 5. Rescate responsable y cierre

| Método y ruta | Acceso | Efecto |
|---|---|---|
| `POST /cases/:caseId/coming` | Sesión, K | Declara intención propia de ir; `travelMode?`; no inventa llegada |
| `DELETE /cases/:caseId/coming` | Sesión, K | Cancela intención propia y recalcula estado temprano |
| `POST /cases/:caseId/arrived` | Sesión, K | Confirma llegada propia; puede existir sin coming previo |
| `POST /cases/:caseId/rescue` | Sesión autorizada, K | `{note?}`; confirma seguridad, fija rescate/ancla una sola vez |
| `PUT /cases/:caseId/caregiver/me` | Sesión autorizada, K | Acepta cuidado para sí; solo cuando no hay responsable. Repetir para el mismo actor no duplica efecto |
| `DELETE /cases/:caseId/caregiver/me` | Cuidador actual, K | Declara que deja de asumir cuidado con motivo; deja pendiente explícito y bloquea cierre estable sin destino |
| `POST /cases/:caseId/foster-home` | Responsable autorizado, K | Confirma hogar temporal con cuidador vigente y nota; no asigna otro usuario unilateralmente |
| `POST /cases/:caseId/adopted` | Responsable autorizado, K | Declara adopción con resumen privado de verificación y destino; registra evidencia en evento, no publica datos del adoptante |
| `POST /cases/:caseId/resolve` | Responsable autorizado, K | `{resolution,note,duplicateCaseId?}`; desenlace alternativo y cierre |
| `POST /cases/:caseId/close` | Responsable autorizado, K | `{reason,summary,finalUpdateId?}`; cierre sin foto obligatoria ni publicación automática |
| `POST /cases/:caseId/reopen` | Responsable/moderación según plazo, K | `{reason}`; conserva historial y ancla |
| `PUT /cases/:caseId/follow` | Sesión | Seguir, sin convertirse en rescatista |
| `DELETE /cases/:caseId/follow` | Sesión | Dejar de seguir idempotentemente |

Transición responde `200 {data:{case,event,changed}}`; `event=null` cuando no
hubo efecto nuevo. Replays y llegada no retroceden hitos confirmados. Cancelar
no borra al otro rescatista. Cambiar cuidador exige aceptación propia y control
de concurrencia; entrega formal a otra persona queda para futuro.

La adopción MVP es una declaración responsable con evidencia resumida, no un
expediente verificado externamente. El schema de esa evidencia y capacidades
deben aprobarse antes de habilitarla. No cambia `currentCaregiverId` sin la
aceptación del nuevo responsable. Si no hay continuidad confirmada, la UI lo
muestra y no permite cerrar solo porque se declaró adopción.

## 6. Fotos y bucket

| Método y ruta | Acceso | Entrada y resultado |
|---|---|---|
| `POST /cases/:caseId/media` | Sesión autorizada, K | Multipart foto y metadata de visibilidad; crea archivo independiente, no un avance; `201 {data:Media}` |
| `GET /cases/:caseId/media` | Público/personalizado | Lista media lista y autorizada; filtros por contexto y cursor |
| `GET /media/:mediaId` | Público/personalizado | Metadata y URL de lectura permitida; privada con vencimiento |
| `GET /media/:mediaId/content` | Según acceso del archivo | Entrega o redirige a bytes autorizados; para público debe ser estable y apto para portada web |
| `DELETE /media/:mediaId` | Autor/responsable autorizado, K | Retira archivo si no rompe una portada o referencia vigente; si la rompe devuelve conflicto |

El servidor sube al bucket; el teléfono no recibe credenciales del bucket.
La DB guarda clave estable, no `file://` ni URL firmada permanente. Si una foto
de equipo se publica como portada, el backend crea copia pública saneada y
deja el original privado. Solo IDs del mismo caso y accesibles al actor.

No hay endpoints MVP para configurar buckets, firmar uploads directos ni
recibir webhooks de almacenamiento. Limpieza de huérfanos es un job interno.
Retiro del contenido exige controlar lectura futura y política de caché;
no promete borrar copias previamente distribuidas fuera de Lolo.

## 7. Avances y semanas

| Método y ruta | Acceso | Entrada y resultado |
|---|---|---|
| `GET /cases/:caseId/updates` | Público/personalizado | Cursor, `weekNumber?`; solo entradas permitidas |
| `POST /cases/:caseId/updates` | Equipo autorizado, K | Multipart `metadata` y `photos[]` opcional; texto obligatorio; `201 {data:CaseUpdate}` |
| `PATCH /cases/:caseId/updates/:updateId` | Autor/responsable autorizado, V | Corrige texto, condición o fecha según reglas; no transforma equipo en público silenciosamente |
| `DELETE /cases/:caseId/updates/:updateId` | Autor/responsable autorizado, K | Retira avance con motivo, sin romper una publicación pública independiente |
| `GET /cases/:caseId/progress` | Equipo autorizado | Proyección semanal, incluyendo semanas vacías; `beforeWeek`, `limit` |

Metadata: `kind,text,condition,visibility,occurredAt`; máximo 2000 caracteres y
hasta 5 fotos por avance, cada una hasta 5 MiB. Sin tareas ni
`completedTaskIds` en esta variante MVP. `visibility=equipo` es el default
propuesto. El servidor calcula `weekNumber`; fechas anteriores al rescate o
futuras se rechazan para este flujo. Antes del rescate no hay semana ficticia.

Una corrección usa versión y evento, sin reescribir silenciosamente historia.
No cambia el estado del animal ni publica post automáticamente.

## 8. Posts públicos y compartir

| Método y ruta | Acceso | Entrada y resultado |
|---|---|---|
| `GET /posts` | Público | Feed de publicados por cursor |
| `GET /cases/:caseId/posts` | Público/personalizado | Publicados del caso; borradores propios solo con permisos |
| `POST /cases/:caseId/posts` | Sesión autorizada, K | `{purpose,caption,coverMediaId,sourceUpdateId?}`; `201 {data:Post}` |
| `GET /posts/:postId` | Público/personalizado | Post, conteos agregados, reacción propia si hay sesión y resumen público actual del caso |
| `PATCH /posts/:postId` | Autor autorizado, V | Edita caption/portada compatibles; mantiene permalink |
| `DELETE /posts/:postId` | Autor/moderación autorizada, K | Retira publicación; enlace conserva aviso neutral |

Portada lista, mismo caso y permiso de publicar obligatorios. Texto 1–2000.
`sourceUpdateId` es referencia interna, no habilita lectura del avance privado.
Propósitos y revisión siguen [tools IA](tools-ia-mvp.md); no necesita pasar por
IA para publicar. Caso y post siguen siendo recursos distintos.

**Fuera de `/api/v2`:** `GET /posts/:postId` en el origen web público devuelve
HTML con título, portada, estado actual, enlace canónico y apertura en app.
La ruta API devuelve JSON y no reemplaza esta página. Un origen distinto o un
prefijo de API evita colisión; dominio por confirmar.

Compartir usa la URL web ya existente y el selector del teléfono. No hay
`POST /share` ni endpoint para publicar automáticamente en otras redes.
Copiar enlace y compartir foto pública tampoco crean otro post.

## 9. Comentarios y likes

| Método y ruta | Acceso | Entrada y resultado |
|---|---|---|
| `GET /posts/:postId/comments` | Público | Comentarios visibles, cursor |
| `POST /posts/:postId/comments` | Sesión, K | `{text}` de 1–500; `201 {data:Comment}` |
| `PATCH /posts/:postId/comments/:commentId` | Autor autorizado, V | `{text}`; conserva identidad, agrega fecha de edición |
| `DELETE /posts/:postId/comments/:commentId` | Autor/moderación, K | Retira comentario; no afecta el caso |
| `PUT /posts/:postId/like` | Sesión | Body vacío; establece like propio, sin duplicar |
| `DELETE /posts/:postId/like` | Sesión | Quita like propio, sin decrementar dos veces |

Like responde `200 {data:{liked,likeCount}}`. Reacción única binaria; no hay
enum de tres reacciones ni tabla stats MVP. GET post incluye `commentCount`,
`likeCount` y `myReaction`. El frontend refresca conteos, no suma sobre
respuestas concurrentes. Los cambios sociales no aumentan la versión del caso.

No se incluye respuesta anidada, lista pública de quién dio like o notificación
push por interacción. Rate limits y retiro administrativo son obligatorios;
un sistema ampliado de reportes/moderación tiene su módulo futuro.

## 10. IA y plan del lanzamiento

| Método y ruta | Acceso | Función |
|---|---|---|
| `POST /ai/analyze-photo` | Sesión, K | Multipart foto para borrador previo al caso; operación privada de análisis con expiración de archivos provisionales |
| `GET /cases/:caseId/conversation` | Sesión | Mensajes solo del propietario actual; cursor o `afterSeq`; orden ascendente |
| `POST /cases/:caseId/conversation/messages` | Sesión autorizada, K | `{clientMessageId,content,attachmentIds,generateReply}`; `202` con mensaje persistido y operationId si genera |
| `POST /cases/:caseId/conversation/attachments` | Sesión autorizada, K | Multipart `attachment`; archivo privado del actor, no galería pública |
| `GET /cases/:caseId/rescue-plan` | Sesión | Plan del actor o `404` si no existe |
| `PUT /cases/:caseId/rescue-plan` | Sesión autorizada, K | Confirma pasos JSON revisados; crea o reemplaza con versión exigida si ya existe |
| `PATCH /cases/:caseId/rescue-plan/steps/:stepKey` | Sesión autorizada, V | Cambia estado de paso; no declara rescate sin confirmación real |
| `GET /operations/:operationId` | Propietario autorizado | Estado recuperable de generación/análisis; resultado permitido o error seguro |

En el primer PUT no hay versión previa; backend comprueba ausencia. Dos
creaciones concurrentes resuelven con unicidad, nunca sobrescriben el plan
recién creado. Reemplazar uno existente exige `If-Match`.

Adjuntos pueden subirse antes del mensaje: el módulo añade a media
`ai_owner_user_id` y `ai_message_id` nullable. La propiedad existe antes de
vincularlos; un tercero no puede adjuntarlos por conocer UUID. Archivo
provisional de análisis previo al caso no crea un caso ficticio ni hace pública
la imagen. Su retención y operación privada se agregan al módulo técnico.

Tools internas como `get_case_context` y `draft_case_post` no requieren rutas
HTTP por cada función. Respuestas de IA se persisten solo en servidor. Usuario
confirma plan, avance o post mediante endpoints normales, sin escritura
automática por texto generado. Consulta externa de veterinarias puede ser
interna; no obliga a exponer todo `/geo/*` para el MVP.

## 11. Tiempo real y disponibilidad

Socket.IO es una conexión, no una lista de endpoints REST. Auth, join/leave
de caso y eventos tipados se documentan en el contrato de socket. Para MVP,
avisos de caso, avance, post/comentario y streaming IA respetan permisos; la
falta de un aviso se recupera con las lecturas anteriores. Tokens renovados
requieren reautenticación/reconexión y no conservan acceso de otra cuenta.

`GET /health` fuera del prefijo devuelve estado mínimo del servicio sin
credenciales o detalles internos. Jobs de limpieza, workers y administración
de secretos no se vuelven rutas públicas por existir en la infraestructura.

## 12. Condiciones para entregar

Auth aún requiere elegir proveedor y estrategia de sesión. Completar DTOs,
permisos por rol, política de eliminación y límites en OpenAPI antes del código.
No migrar solo cambiando URL: los endpoints `/timeline`, `/evolution`, login
con contraseña, comentarios del caso y `role:assistant` no forman parte de
este objetivo. Probar publicación y avance con timeout, doble like, acceso
privado, callback repetido, cuidador concurrente y enlace abierto sin app.
