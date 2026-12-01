# Recorrido de comentarios likes y difusión de una publicación

Fecha: 24 de noviembre de 2026. Documento 2 de 3.

Continúa la [publicación inicial](recorrido-01-publicacion-animal.md): Ana es autora de P1, Luis y Sofía interactúan, y el caso 42 sigue `avistado`. Después continúa el [rescate y los avances](recorrido-03-rescate-avances.md).

**Estado de la especificación:** propuesta para el nuevo backend. El contrato v2 actual ubica comentarios y reacciones en el caso. Aquí se propone ubicarlos **en cada post**, para que cada publicación tenga su conversación y conteos. Requiere actualizar contrato, migración y frontend; estas rutas no existen todavía como entrega comprobada.

## 1. Propiedad de las interacciones

Un comentario pertenece a un post. Un like pertenece al par `(postId,userId)` y es único. La conversación operativa sigue siendo un recurso privado del caso; no se mezcla con comentarios públicos.

Propuesta inicial: like binario representado por `corazon`, en lugar de tres reacciones simultáneas. El resto de reacciones del contrato v2 requiere una decisión de migración si existen datos reales. No se suman contadores heredados del caso a todos sus posts.

| Dato | Fuente de verdad | Presentación |
|---|---|---|
| Comentarios | Filas de `post_comments` publicadas | Lista paginada por post |
| Like propio | Fila de `post_reactions` del solicitante | Corazón activo o inactivo |
| Total de likes | Reacciones activas únicas | `stats.likeCount` |
| Total de comentarios | Comentarios públicos vigentes | `stats.commentCount` |
| Orden de conteos | `stats.version` monotónica por post | Descarta respuestas anteriores |
| Edición del post | `post.version` | No aumenta por cada like |

## 2. Sofía comenta

Acción: escribe “Puedo ayudar con el transporte” y toca enviar. Ruta propuesta: `POST /posts/:postId/comments`, con sesión e `Idempotency-Key`.

```json
{
  "text": "Puedo ayudar con el transporte."
}
```

Autor y fecha vienen del servidor. Texto de 1 a 500 caracteres después de trim. El servidor valida que P1 admita interacción y que no exista bloqueo o restricción aplicable.

Fila creada:

```json
{
  "id": "8265db8d-dff5-48ea-8299-d924fa4c4319",
  "postId": "7ce9f91b-d009-4bc0-a9cb-a4489b8658f2",
  "authorId": 33,
  "text": "Puedo ayudar con el transporte.",
  "status": "published",
  "version": 1,
  "createdAt": "2026-11-24T14:07:00.000Z",
  "editedAt": null
}
```

En una transacción crea comentario, cambia `commentCount:0→1`, incrementa `stats.version:1→2` y registra la notificación pendiente para Ana. Respuesta propuesta `201 {data:{comment,stats}}`. El DTO público de comentario contiene autor resumido, no solo un ID sin nombre.

La app agrega una fila confirmada por su ID, limpia el borrador y aplica los conteos recibidos. Si usa una fila optimista, la marca pendiente y la reemplaza; no conserva dos copias al recibir el socket. Un fallo conserva texto y ofrece reintentar con la misma clave.

**No cambia el caso:** ni estado, ni responsable, ni `Case.version`, ni `lastEventSeq`. Ofrecer transporte en un comentario no marca a Sofía en camino. Se requiere una acción operativa explícita.

## 3. Sofía da like

Ruta propuesta: `PUT /posts/:postId/reactions/me`.

```json
{
  "reaction": "corazon"
}
```

El servidor hace upsert bajo restricción única `(postId,userId)`. Después de la primera llamada:

```json
{
  "postId": "7ce9f91b-d009-4bc0-a9cb-a4489b8658f2",
  "userId": 33,
  "reaction": "corazon",
  "createdAt": "2026-11-24T14:08:00.000Z"
}
```

Respuesta propuesta:

```json
{
  "data": {
    "myReaction": "corazon",
    "changed": true,
    "stats": {
      "version": 3,
      "commentCount": 1,
      "likeCount": 1
    }
  }
}
```

Repetir el PUT deja una sola fila, `changed=false` y los mismos conteos. No incrementa `stats.version` ni vuelve a notificar si no hubo cambio real. La app manda el estado deseado; no manda “sumar uno” ni un total calculado localmente.

Si Luis da like, se agrega su propia fila: `likeCount:1→2`, `stats.version:3→4`. Recibir un like significa que Ana recibe un aviso privado de actividad; el post recibe un nuevo conteo público. El ID de cada persona no necesita emitirse a todos los visitantes.

## 4. Sofía quita el like

Ruta propuesta: `DELETE /posts/:postId/reactions/me`. Elimina su reacción activa y devuelve `200 {data:{myReaction:null,changed:true,stats}}`.

```json
{
  "version": 5,
  "commentCount": 1,
  "likeCount": 1
}
```

Repetir DELETE es válido y no vuelve a decrementar. El like de Luis permanece. La implementación no debe usar un toggle porque repetirlo tras un timeout invertiría la intención.

Propuesta de notificaciones: retirar un like no genera un aviso adicional; reactivarlo no debe producir spam. Definir ventana de agrupación y deduplicación por destinatario, post y tipo antes de activar push. Los conteos siempre reflejan reacciones vigentes, independientemente de cómo se agrupen avisos.

## 5. Sofía edita o elimina su comentario

Rutas propuestas `PATCH /posts/:postId/comments/:commentId` y `DELETE` sobre el mismo recurso. Editar exige versión con `If-Match` y sesión autorizada; texto y `editedAt` cambian, `commentCount` permanece en 1. El contenido anterior no sigue expuesto por lecturas públicas.

Eliminar marca el comentario como retirado: `commentCount:1→0`, `stats.version:5→6`. El registro interno puede conservarse según política de retención; la respuesta pública no revela el texto retirado. Un DELETE repetido no modifica el conteo. Moderación necesita permisos explícitos y auditoría.

Esta primera propuesta no incluye respuestas anidadas. Si se desean, deben definirse `parentCommentId`, profundidad, conteos y qué muestra un hilo con padre retirado. No simular respuestas con menciones de texto sin identidad.

## 6. Ana recibe la interacción y el resto ve los conteos

Eventos propuestos:

| Evento | Destinatario y contenido |
|---|---|
| `post:commentAdded` | Suscriptores autorizados a la lectura pública: `eventId`, `postId`, comentario público y stats |
| `post:commentChanged` | Mismo alcance: ID, versión, estado y contenido visible si corresponde |
| `post:statsChanged` | `eventId`, `postId` y snapshot completo de stats; no lista privada de usuarios |
| `user:activityAdded` | Room privado de Ana: actor público permitido, tipo, postId y estado de lectura |

Estos eventos se tipan aparte del `seq` de eventos del caso. Para recuperar comentarios se propone `GET /posts/:postId/comments` por cursor; para conteos se refresca el post. Un evento de stats viejo no sobrescribe uno con mayor versión.

Un aviso privado se guarda antes de intentar push. La app recibe o consulta la actividad incluso si push falla. Se propone no avisar al autor por sus propias interacciones. Leer la actividad cambia su lectura privada; no resta comentarios ni likes.

## 7. Ana comparte y luego edita el post

Compartir conserva P1 y sus conteos. Si se mide apertura del selector, se registra como analítica separada y opcional; no significa publicación en otra red ni se suma a likes.

Editar P1 exige `If-Match` e incrementa `post.version:1→2`. El permalink, comentarios y likes permanecen. La imagen derivada de versión 1 deja de ser el resultado vigente para nuevas solicitudes. El contenido que ya salió de Lolo no puede actualizarse retroactivamente.

Retirar P1 cambia `publicationStatus` a `withdrawn`, incrementa versión y bloquea nuevas interacciones. La URL muestra un aviso neutral. Caso y avances siguen existiendo. Sus stats no implican que el contenido retirado siga siendo público.

## 8. Traza completa de los datos sociales

| Acción, en orden | Comentarios visibles | Likes activos | stats.version | post.version | Case.version |
|---|---:|---:|---:|---:|---:|
| P1 publicado | 0 | 0 | 1 | 1 | 2 |
| Sofía comenta | 1 | 0 | 2 | 1 | 2 |
| Sofía da like | 1 | 1 | 3 | 1 | 2 |
| Repite su PUT | 1 | 1 | 3 | 1 | 2 |
| Luis da like | 1 | 2 | 4 | 1 | 2 |
| Sofía quita like | 1 | 1 | 5 | 1 | 2 |
| Sofía edita comentario | 1 | 1 | 5 | 1 | 2 |
| Sofía retira comentario | 0 | 1 | 6 | 1 | 2 |
| Ana comparte | 0 | 1 | 6 | 1 | 2 |
| Ana edita P1 | 0 | 1 | 6 | 2 | 2 |

La traza principal termina después de editar; retirar P1 es un escenario alternativo. El siguiente documento conserva P1 publicado. No se agrega actividad social al expediente clínico ni se infiere prioridad operativa por popularidad.
