# Base de datos MVP de Lolo con archivos en bucket

Estado: propuesta simplificada para revisar. Este documento define el alcance
MVP; [modelodb.md](modelodb.md) queda como referencia del diseño ampliado.
No se ejecutan migraciones ni se elige proveedor de bucket con este documento.

Superficie de API: [endpoints MVP](endpoints-mvp.md) y
[endpoints futuros](endpoints-futuro.md). El catálogo MVP señala pequeñas
extensiones de campos necesarias para perfil editable y adjuntos IA;
deben incorporarse al DDL antes de implementar esos endpoints.

## 1. Alcance

El MVP permite registrar una cuenta, reportar un animal, publicar posts,
comentar, dar like, compartir enlaces, participar en el rescate y registrar
avances semanales. Las fotos se guardan en bucket; la DB conserva referencias
y metadatos. No incluye pagos, campañas, checkout ni webhooks de pagos.

El inicio de sesión será externo: OAuth 2.0 con OpenID Connect (OIDC) para
autenticación cuando el proveedor lo soporte. No habrá contraseña local en el
MVP. Proveedores y servicio de identidad administrado, si aplica, están por elegir.

Para reducir el modelo se propone aplazar organizaciones, ofertas de hogar,
adopciones como expediente separado, transferencias formales de custodia,
tareas programadas, historial de revisiones de posts y proyecciones persistidas
de mapa o bandeja. Estas exclusiones son una propuesta de alcance; usar bucket
no obliga a eliminar esos módulos si el producto los necesita en el lanzamiento.

La captura aún contiene cuatro estructuras de ubicación/cierre y varios
módulos ampliados. Quitar pagos ayuda, pero el mayor ahorro para el MVP viene
de guardar una ubicación inicial y el cierre vigente directamente en `cases`,
manteniendo sus cambios relevantes en `case_events`.

## 2. Convenciones

- `?`: campo nullable. `→`: clave foránea. `id` es PK salvo clave compuesta.
- Usuarios y casos conservan IDs enteros actuales; recursos nuevos usan UUID.
- Fechas UTC. El tipo concreto depende del motor que se confirme.
- Tablas mutables incluyen `created_at` y `updated_at`; reacciones, eventos,
  seguimiento y mensajes inmutables requieren solo `created_at`.
- No hay borrado en cascada desde usuario hacia los casos que reportó.
- Las rutas y enums simplificados requieren actualizar el contrato antes de
  migrar el cliente; no se presentan como implementación actual.

## 3. Tablas del núcleo

### Usuarios y caso

| Tabla | Campos mínimos |
|---|---|
| `users` | `id integer`, `name varchar(100)`, `email_normalized varchar(254)?`, `email_verified_at timestamp?`, `status text` |
| `cases` | `id integer`, `reporter_id → users`, `title varchar(200)`, `description text`, `species text`, `urgency text`, `status text`, `location point`, `address text?`, `address_source text?`, `accuracy_m number?`, `location_captured_at timestamp?`, `location_source text`, `area_label text?`, `cover_media_id uuid? → media`, `current_caregiver_id integer? → users`, `rescued_at timestamp?`, `care_anchor_at timestamp?`, `closed_at timestamp?`, `closure_reason text?`, `closed_by integer? → users`, `resolution text?`, `duplicate_case_id integer? → cases`, `version integer`, `last_event_seq bigint` |

`location` es el punto del avistamiento con referencia geográfica explícita;
en PostGIS puede ser `geography(Point,4326)`. API usa `{lat,lng}`, no un array
ambiguo. `location_source`: `device`, `manual_pin`, `import`.
`address_source`: `user` o `reverse_geocoded`; una dirección confirmada por
usuario no se sobrescribe mediante geocodificación. Si no existe, es null.
No se duplica el mismo punto en columnas lat/lng editables y una geometría.

La vista pública devuelve zona aproximada, sin dirección ni punto exacto.
La proyección se calcula al leer con una política estable por caso; no requiere
tabla propia. No es una garantía absoluta de anonimato. El punto inicial no
se mueve al cambiar cuidador. Si se necesita navegar hacia una ubicación
operativa distinta, se agrega ese dato explícitamente antes de habilitarlo.

`current_caregiver_id` identifica a quien coordina el cuidado, sin guardar
domicilio. No representa una organización ni prueba de adopción. El responsable
confirma su propia aceptación; otro usuario no puede asignárselo unilateralmente.
Una transferencia compara el responsable esperado y registra actor/aceptación
en evento dentro de la misma transacción. Sin ese flujo, la UI no ofrece cambios
arbitrarios de responsable.

### Relaciones y evolución

| Tabla | Campos mínimos |
|---|---|
| `case_participants` | PK `(case_id,user_id,role)`, FKs a caso y usuario, `state text`, `travel_mode text?`, `arrived_at timestamp?`, `completed_at timestamp?`, `cancelled_at timestamp?` |
| `case_follows` | PK `(case_id,user_id)`, FKs a caso y usuario, `created_at` |
| `case_events` | `id uuid`, `case_id → cases`, `seq bigint`, `type text`, `actor_id integer? → users`, `payload json`, `occurred_at timestamp`, `created_at`; UNIQUE `(case_id,seq)` |
| `case_updates` | `id uuid`, `case_id → cases`, `author_id → users`, `kind text`, `text text`, `condition text`, `visibility text`, `occurred_at timestamp`, `version integer`, `withdrawn_at timestamp?` |

El pivot de participantes no necesita ID independiente en esta propuesta.
Rol inicial: `reportante` o `rescatista`; estado: `interesado`, `en_camino`,
`en_sitio`, `completado`, `cancelado`. Seguidor vive solo en `case_follows`.
El cuidado vigente está en el caso; no se duplica como otro rol pivot para MVP.

El avance admite texto sin foto. Su semana se calcula con `occurred_at` y el
ancla, no se guarda un campo `week_number` editable ni una tabla de semanas.
El calendario avanza sin crear filas. Fotos se relacionan como se indica debajo.
Eventos conservan declaraciones de rescate, aceptación de cuidado, cierre y
reapertura; no sustituyen las filas de comentarios o likes.

### Archivos y posts

| Tabla | Campos mínimos |
|---|---|
| `media` | `id uuid`, `case_id → cases`, `update_id uuid? → case_updates`, `uploaded_by → users`, `storage_key text UNIQUE`, `mime_type text`, `bytes bigint`, `width integer?`, `height integer?`, `visibility text`, `status text`, `position integer?`, `deleted_at timestamp?` |
| `case_posts` | `id uuid`, `case_id → cases`, `author_id → users`, `caption text`, `purpose text`, `cover_media_id → media`, `source_update_id uuid? → case_updates`, `status text`, `version integer`, `published_at timestamp?`, `withdrawn_at timestamp?` |
| `post_comments` | `id uuid`, `post_id → case_posts`, `author_id → users`, `text varchar(500)`, `edited_at timestamp?`, `withdrawn_at timestamp?`, `version integer` |
| `post_reactions` | PK `(post_id,user_id)`, FKs a post y usuario, `created_at` |

Una fila `media` representa un objeto del bucket. `update_id` vincula una foto
a un avance; un avance puede tener muchas fotos, por lo que no hace falta
`update_media` para esta cardinalidad. La portada de un post puede reutilizar
una foto ya pública del mismo caso. Una foto privada que se quiera publicar
genera una copia pública saneada; su original y avance permanecen privados.
Si luego un mismo archivo necesita pertenecer a varios avances, se incorpora
la tabla de unión, sin duplicar bytes por esa razón.

El like es binario: existe fila o no existe. No hace falta campo `reaction`
si no habrá varios tipos. Para MVP, conteos se consultan con agregaciones
indexadas; no existe `post_stats`. Si hay un problema medido de rendimiento,
se añade una proyección transaccional y reconciliación. No se calculan totales
descargando todos los comentarios al teléfono ni se actualizan con `count+1`
en el cliente. Al recibir un cambio social se refrescan conteos canónicos.

`source_update_id` solo puede apuntar a un avance del mismo caso; no es público.
Se permite más de un post por caso, incluso desde `avistado`.

## 4. Bucket sin sobrecargar el modelo

La configuración del backend define proveedor, bucket, región y dominio de
entrega; no hay columnas repetidas por cada objeto si todo usa el mismo bucket.
DB guarda una clave estable:

```text
storage_key = cases/42/media/944de198-8045-47da-84fe-b9851b232a6c.jpg
```

No guardar `cover_url` como fuente canónica ni una URL temporal firmada.
`cover_media_id` permite conocer archivo, autor, dimensiones y permisos.
La API sí devuelve una URL utilizable, generada al consultar. El proveedor
puede cambiar sin editar todas las filas si se conservan las claves.

Flujo inicial propuesto, sin uploads directos firmados:

1. Frontend manda multipart al backend con clave idempotente.
2. Backend valida sesión, caso, MIME real y límite propuesto de 5 MiB.
3. Procesa imagen, retira metadatos sensibles y sube con clave no reutilizable.
4. Confirma media y recurso de negocio en DB; responde solo tras persistir.
5. Si falla, limpia el objeto provisional. Un barrido periódico elimina
   huérfanos tras una ventana de seguridad: bucket y DB no comparten transacción.

`media.status`: `uploading`, `ready`, `failed`. El contenido no se publica
antes de estar listo. `visibility`: `public`, `team`, `private`. Un prefijo
llamado `private/` no implementa permisos: acceso se controla en backend y
políticas del proveedor. Lectura privada puede usar URL firmada de corta vida;
no es un permalink para compartir en redes.

Referencia de comportamiento: las [URLs firmadas de S3](https://docs.aws.amazon.com/AmazonS3/latest/userguide/ShareObjectPreSignedURL.html)
otorgan acceso temporal. Se cita como ejemplo, sin seleccionar AWS para Lolo.
La página pública HTTPS del post usa una URL estable y una portada pública
aprobada para preview; no depende de una firma vencida.

## 5. Seguridad y continuidad mínimas

Además de las 10 tablas de dominio anteriores, mantener:

| Tabla técnica | Datos mínimos |
|---|---|
| `auth_identities` | `id uuid`, `user_id → users`, `provider text`, `issuer text`, `subject text`, `created_at`, `last_login_at timestamp?`; UNIQUE `(issuer,subject)` |
| `auth_sessions` | `id uuid`, `user_id → users`, `refresh_token_hash text`, `expires_at timestamp`, `revoked_at timestamp?`; rotación y concurrencia definidas en auth |
| `request_idempotency` | `id uuid`, `actor_id → users`, `scope text`, `key uuid`, `request_hash text`, `status text`, `response_status integer?`, `response_body json?`, `expires_at timestamp`; UNIQUE `(actor_id,scope,key)` |

El inventario es de **10 tablas de dominio y 3 técnicas**, trece en
total. Suprimir pagos no implica suprimir idempotencia, autorización o logout.
Una misma clave con diferente payload falla; una repetición concurrente no
crea dos recursos. La respuesta original y el cambio de dominio deben
confirmarse de forma coordinada antes de declarar éxito.

Para este alcance, REST permite reconstruir estado y Socket.IO avisa cuando
hay cambios. Sin outbox, no se promete entrega durable de cada aviso en vivo;
se refresca al reconectar o volver al primer plano. No hay push obligatorio
en esta variante. Si push y resúmenes siguen siendo parte del lanzamiento,
añadir dispositivos, actividad y cola durable como un módulo explícito.

### Inicio de sesión OAuth y vínculo con Lolo

OAuth autoriza acceso; OIDC incorpora identidad verificable. La identidad
estable se reconoce por `(issuer,subject)`, no por email o nombre. Estos datos
se toman de una autenticación validada, nunca de un JSON del teléfono que
declare quién es el usuario. `provider` es una etiqueta operativa, no sustituye
al emisor verificado.

Flujo propuesto para proveedor OIDC:

1. La app abre el inicio de sesión del proveedor mediante navegador o SDK
   oficial. Para autorización mediante navegador se usa Authorization Code
   con PKCE y redirect registrado; no se incorpora un client secret en la app.
2. Se valida la transacción de autenticación, incluyendo state y nonce donde
   correspondan, con vigencia y consumo único. No reutilizar un callback.
3. El backend o servicio de identidad verifica firma, issuer, audience,
   expiración y nonce del ID token según el flujo aprobado. Solo permite
   emisores y clientes registrados; no acepta cualquier token bien firmado.
4. Si existe `(issuer,subject)`, obtiene el `user_id` interno. Si no existe,
   crea usuario e identidad en una transacción. La unicidad resuelve intentos
   simultáneos del primer login sin crear cuentas duplicadas.
5. Con sesión propia, Lolo emite sus credenciales y registra `auth_sessions`.
   `/auth/me`, permisos y sockets usan siempre el ID interno. El token externo
   no se interpreta automáticamente como un token de acceso a la API de Lolo.
6. La app vuelve al caso o post que originó el ingreso. Ayudar o aceptar cuidado
   requiere confirmación explícita posterior, no un efecto del login.

No se guardan passwords, ID tokens ni tokens del proveedor como credencial
permanente. Para un login básico no se necesita guardar refresh tokens de
Google, Apple u otro proveedor. El hash de refresh de `auth_sessions` pertenece
a la sesión de Lolo; se revoca en logout. Credenciales móviles se guardan en
almacenamiento seguro, no como texto persistido en Redux o logs.

El email puede ser ausente, cambiar o estar oculto mediante relay. Se permite
null y no se usa como clave única de identidad ni para unir cuentas sin una
prueba adicional. Vincular otra identidad exige una sesión vigente y verificar
la segunda identidad. En primera versión se puede aplazar esa UI; dos emails
iguales no autorizan fusionar usuarios. Eliminar el último método de acceso
no debe dejar una cuenta activa irrecuperable.

Ejemplo conceptual, una vez validado el proveedor:

```text
users:           id=15, name=Ana
auth_identities: user_id=15, issuer=<emisor permitido>, subject=<id del proveedor>
cases:           reporter_id=15
```

Si se elige autenticación administrada, validar sus tokens en backend y mapear
su emisor/subject al usuario interno. Las sesiones y rotación pueden quedar
en ese servicio en lugar de una tabla local `auth_sessions`; no mantener ambos
sistemas sin necesidad. Logout, revocación y expiración deben documentarse de
acuerdo con el servicio elegido, incluidos los sockets abiertos.

Referencias: [OpenID Connect Core](https://openid.net/specs/openid-connect-core-1_0.html)
y [OAuth para aplicaciones nativas](https://www.rfc-editor.org/rfc/rfc8252.html).

Pruebas mínimas: primer login concurrente, identidad existente, cancelación,
token de otro cliente, issuer no permitido, callback repetido, sesión revocada,
email ausente y retorno al post tras login. La migración de cuentas existentes
requiere vínculo verificado; no se crean usuarios nuevos perdiendo sus casos.

## 6. IA y plan que ya usa la app

El frontend actual usa asistente y plan. Este núcleo social no los reemplaza
ni autoriza eliminarlos de la app. Si deben seguir en MVP, agregar módulo:

- `rescue_plans`, aislado por usuario y caso, con pasos JSON validados.
- `ai_messages`, agrupados por caso y propietario; no requiere tabla adicional
  de conversaciones mientras solo exista un chat por ese ámbito.
- Adjuntos privados en `media` con `ai_message_id` opcional, del mismo caso
  y propietario. Una foto del chat no aparece en galería pública por ese vínculo.
- `coordination_messages` solo si se habilita chat entre participantes;
  no mezclarlo con el chat privado del asistente.
- `operations` para generaciones aceptadas, con estado, intentos y reserva
  recuperable. El asistente se guarda una sola vez en servidor.

La [maqueta de tools y tarjetas](tools-ia-mvp.md) define consultas, borradores,
revisión y confirmación. Generar una propuesta no ejecuta una transición del caso.
Al habilitar IA se agrega esa FK a `media` y se exige exclusión con `update_id`:
una misma fila no es a la vez adjunto privado de chat y foto de un avance.

Sin esos recursos no se habilita el recorrido IA/plan del cliente migrado.
No responder `queued` con una tarea únicamente en memoria. Puede mantenerse
el módulo existente mediante una migración definida, pero no mediante mezclar
escrituras heredadas y nuevas del mismo caso sin garantías.

## 7. Índices y reglas indispensables

- UNIQUE de `(issuer,subject)`, claves pivot, secuencia de caso y clave idempotente.
- Índice espacial del punto; filtro de radio en metros, no solo por geohash.
- Posts por `(case_id,published_at,id)` y feed de publicados.
- Comentarios por `(post_id,created_at,id)`; likes por `(post_id,user_id)`.
- Avances por `(case_id,occurred_at,id)`; media por `(update_id,position)`.
- FK compuesta o validación de integridad que impida portada o avance de otro caso.
- Transiciones y secuencias bajo bloqueo del caso; rescate repetido conserva ancla.
- Versión para editar post/avance; controles contra modificación de otro usuario.
- No inferir adopción de likes, comentarios, fotos o cuidado vigente.
- Estado de animal, resolución y cierre son campos separados. Retirar post no
  elimina el expediente. Resolver duplicado no permite apuntar al mismo caso.

Los estados base y motivos de cierre siguen el contrato v2; reducir tablas no
elimina precondiciones como destino verificable o autorización para cerrar.
En MVP, motivo, actor y evidencia resumida se registran en evento; las funciones
que exijan expedientes especializados deben esperar a su módulo.

## 8. Qué cambia frente al diagrama ampliado

| Diseño ampliado | Variante MVP |
|---|---|
| locations + map projections + custody locations | Punto inicial y metadatos en cases; proyección pública al leer |
| closures | Campos de cierre en cases e historia en eventos |
| organizaciones y membresías | Módulo opcional; personas y cuidador actual cubren el núcleo |
| ofertas, handoffs y custodias históricas | Se aplazan; aceptación de cuidador y sus cambios quedan en eventos |
| tags y catálogo | Se aplazan si no hay filtros por etiquetas en lanzamiento |
| media + variantes + tablas de unión | media con update_id opcional, portada por FK |
| post_stats | Agregaciones indexadas; no contadores duplicados |
| revisiones y share assets | Sin historial editorial ni tarjetas generadas por servidor; compartir enlace |
| pagos y webhooks de pagos | Fuera de alcance |
| tareas, inbox, push y resúmenes | Módulos posteriores salvo requisito expreso de lanzamiento |

Compartir imagen puede usar la foto pública descargada mediante el selector
del sistema, sin servicio de renderizado de tarjetas. Compartir enlace requiere
página pública. La difusión sigue dentro del MVP, aunque se reduzca la infraestructura.

## 9. Decisiones a confirmar antes de SQL

Confirmar proveedor OAuth/OIDC o servicio administrado, redirects registrados
por plataforma y migración de identidades; proveedor de bucket y DB, si organizaciones entran en lanzamiento,
si IA/plan y push son obligatorios y si se necesita una ubicación operativa
distinta al avistamiento. El modelo no requiere resolver pagos porque quedan
excluidos. Aprobar también límites y política de retiro de imágenes públicas.

Esta versión es una base de revisión. No elimina datos ni tablas del backend
actual y no marca funciones aplazadas como implementadas.
