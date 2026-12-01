# Recorrido de publicación del animal y creación de sus datos

Fecha: 24 de noviembre de 2026. Documento 1 de 3.

Este recorrido sigue a Ana al reportar un perro y publicar un pedido de ayuda. Continúa en [comentarios y likes](recorrido-02-interacciones-publicacion.md) y en [rescate y avances](recorrido-03-rescate-avances.md). Cada acción distingue entrada del usuario, persistencia, respuesta y cambio visible.

**Estado de la especificación:** propuesta de datos para el nuevo backend. Crear casos toma como base el [contrato v2.3](backend-contract-v2.md); posts múltiples, sus interacciones y rutas `/posts` son ampliaciones propuestas, no endpoints disponibles hoy. Las vistas JSON son proyecciones del estado relevante, no esquemas exhaustivos. Las mutaciones exitosas son atómicas, autorizadas e idempotentes.

## 1. Identidades del ejemplo y relaciones

| Recurso | ID utilizado en los tres documentos | Significado |
|---|---|---|
| Ana | `15` | Reportante y autora de publicaciones |
| Luis | `21` | Otro usuario; ayuda y recibe custodia posteriormente |
| Sofía | `33` | Comenta y da like |
| Caso | `42` | Expediente del mismo animal durante todo el recorrido |
| Foto inicial | `944de198-8045-47da-84fe-b9851b232a6c` | Archivo del reporte |
| Post inicial P1 | `7ce9f91b-d009-4bc0-a9cb-a4489b8658f2` | Pedido público de ayuda |
| Avance U1 | `f11fcaea-9502-46dd-85dd-c1cdff7db5ae` | Registro posterior de cuidados |
| Post de avance P2 | `8d67f63f-e15e-43c2-b155-cd7af8153a32` | Publicación pública derivada de U1 |

Los alias P1, U1 y P2 simplifican las tablas; las rutas reales usan el ID completo. Ana, el servidor y otros usuarios nunca crean un caso distinto para cada avance o publicación.

```mermaid
erDiagram
    CASE ||--o{ CASE_POST : tiene
    CASE ||--o{ CASE_UPDATE : registra
    CASE ||--o{ CASE_EVENT : conserva
    CASE ||--o{ PARTICIPANT : coordina
    CASE_POST ||--o{ POST_COMMENT : recibe
    CASE_POST ||--o{ POST_REACTION : recibe
    CASE_UPDATE ||--o{ UPDATE_MEDIA : adjunta
```

Un post puede referenciar internamente un avance como origen. Esa relación no da acceso público al avance ni copia automáticamente sus datos.

## 2. Ana prepara el reporte

La app muestra foto, descripción y un pin que Ana confirma. El borrador se guarda por cuenta en el dispositivo; aún no existe caso, publicación pública o actividad para seguidores.

```json
{
  "draftId": "local-report-1",
  "ownerUserId": 15,
  "description": "Perro con dificultad para caminar cerca del parque.",
  "species": "perro",
  "urgency": "urgente",
  "location": {
    "lat": 10.9959,
    "lng": -74.7898,
    "accuracyM": 18,
    "capturedAt": "2026-11-24T14:00:00.000Z",
    "coordinateSource": "device",
    "confirmedAddress": "Junto a la entrada del parque"
  },
  "photoLocalUri": "file:///reporte.jpg",
  "status": "draft"
}
```

`coordinateSource`, `capturedAt` y dirección confirmada amplían el schema de ubicación v2 y deben versionarse. La URI es exclusivamente local: el backend recibe bytes multipart. El análisis de IA puede sugerir especie o urgencia, pero Ana revisa el contenido antes de enviar.

## 3. Ana confirma el reporte

Acción: “Publicar reporte”. `POST /cases` envía metadata y archivo según el contrato v2, con `Idempotency-Key`. El backend toma `reporterId` de la sesión, valida coordenadas y archivo, y crea el expediente. No crea todavía un post social.

| Persistencia | Estado después de confirmar |
|---|---|
| `cases` | Caso 42, `status=avistado`, `version=1`, `lastEventSeq=1` |
| `media` | Foto inicial lista, vinculada al caso, `kind=reporte` |
| `case_events` | Evento `reporte`, `seq=1`, actor Ana |
| `case_posts` | Ninguna fila |
| Custodia y avances | Ninguno |

Proyección del caso confirmado:

```json
{
  "id": 42,
  "version": 1,
  "status": "avistado",
  "reporterId": 15,
  "coverMediaId": "944de198-8045-47da-84fe-b9851b232a6c",
  "rescuedAt": null,
  "careAnchorAt": null,
  "closedAt": null,
  "lastEventSeq": 1
}
```

La ubicación exacta queda restringida según permisos. `mapLocation` y la zona pública son proyecciones distintas. Una geocodificación tardía no reemplaza el pin ni la dirección confirmada.

La app reemplaza el borrador con el caso confirmado y ofrece “Ver caso” y “Crear publicación”. Ante timeout conserva clave y borrador, consulta o reintenta; no crea otro reporte por asumir que falló.

## 4. Ana prepara un post para pedir ayuda

Desde el caso, selecciona “Crear publicación”, objetivo “Pedir ayuda”. La app construye un borrador público y muestra una vista previa. Crear el reporte no autoriza publicar datos privados o subir contenido a otra red.

Campos propuestos para crear un post:

```json
{
  "purpose": "pedir_ayuda",
  "caption": "Este perro necesita ayuda para llegar a una veterinaria. Está cerca del parque.",
  "coverMediaId": "944de198-8045-47da-84fe-b9851b232a6c",
  "sourceUpdateId": null
}
```

El cliente no envía autor, conteos, estado clínico, URL pública ni coordenadas exactas del post. El servidor valida acceso al caso y permiso de reutilización pública de la foto. La portada no se vuelve pública únicamente por conocer su ID.

El post mostrará una zona aproximada derivada del caso. En esta propuesta no admite un campo independiente de ubicación exacta. Ana revisa también el texto y la imagen para evitar exponer contactos o domicilios.

## 5. Ana publica el post

Ruta propuesta: `POST /cases/42/posts`, autenticada y con clave idempotente. Para este ejemplo la portada ya está lista y aprobada: devuelve `201`. Si requiere revisión o procesamiento, devuelve una operación durable y la UI muestra pendiente; todavía no afirma que el post está disponible públicamente.

Proyección del post P1 publicado:

```json
{
  "id": "7ce9f91b-d009-4bc0-a9cb-a4489b8658f2",
  "caseId": 42,
  "authorId": 15,
  "purpose": "pedir_ayuda",
  "caption": "Este perro necesita ayuda para llegar a una veterinaria. Está cerca del parque.",
  "coverMediaId": "944de198-8045-47da-84fe-b9851b232a6c",
  "publicationStatus": "published",
  "version": 1,
  "publishedAt": "2026-11-24T14:05:00.000Z",
  "updatedAt": "2026-11-24T14:05:00.000Z",
  "publicUrl": "https://lolo.co/posts/7ce9f91b-d009-4bc0-a9cb-a4489b8658f2",
  "stats": {
    "version": 1,
    "commentCount": 0,
    "likeCount": 0
  },
  "myReaction": null
}
```

El dominio `lolo.co` sigue el ejemplo del contrato; el dominio de producción debe confirmarse. `stats.version` ordena cambios de conteos; `post.version` ordena ediciones del contenido. `myReaction` depende del solicitante y no pertenece a un caché público compartido.

| Entidad | Cambio de esta acción |
|---|---|
| Post | Se crea P1 con versión 1 |
| Caso | Conserva `status=avistado`; registra actividad de publicación |
| Evento del caso | Se propone `post_publicado`, `seq=2` |
| Versión del caso | Sube a 2 al incorporar esa actividad |
| Participación, custodia y avances | Sin cambios |
| Outbox | Registra aviso durable de publicación tras confirmar transacción |

El evento `post_publicado` y sus destinatarios son ampliaciones a tipar. El evento de dominio conserva referencia al post; el contenido público completo se obtiene de su recurso. Repetir la misma operación devuelve P1 sin otra fila, evento o notificación.

## 6. Ana comparte y otra persona abre el enlace

“Compartir” usa el permalink del post publicado. No crea otra publicación, avance o evento de rescate. Preparar una imagen puede requerir una operación aparte; si falla, el enlace sigue disponible. Una imagen derivada corresponde a una versión específica del post.

El visitante sin sesión abre `GET /posts/:postId`, propuesto como lectura pública, y una página web equivalente. La respuesta combina contenido de P1 con una proyección pública actual del caso 42; no expone custodia, participantes privados o coordenadas exactas. Los conteos se complementan con `myReaction=null` para visitantes.

La acción sugerida depende del caso actual, no de un botón congelado en la fecha del post. Si la persona se registra para ayudar, la app conserva el destino y solicita confirmación antes de registrar su compromiso.

## 7. Resumen de cambios

| Acción | Crea | Modifica | No representa |
|---|---|---|---|
| Preparar borrador | Estado local por cuenta | Texto, pin y archivo local | Un reporte publicado |
| Publicar reporte | Caso, foto y evento | Listado de casos | Un post social |
| Preparar post | Borrador público | Selección de contenido | Un cambio de estado del animal |
| Publicar post | P1, evento y entrega pendiente | Actividad y versión del caso | Rescate o cierre |
| Compartir | Opcionalmente un trabajo de imagen | Estado local del selector | Publicación externa acreditada |
| Abrir enlace | Lectura pública | Nada obligatorio en dominio | Compromiso de ayuda |

El siguiente documento parte de P1 con cero comentarios y cero likes, caso en versión 2 y `lastEventSeq=2`.
