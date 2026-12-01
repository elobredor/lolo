# Recorrido del rescate los avances y sus cambios de datos

Fecha: 24 de noviembre de 2026. Documento 3 de 3.

Continúa la [publicación inicial](recorrido-01-publicacion-animal.md) y las [interacciones sociales](recorrido-02-interacciones-publicacion.md). El caso sigue siendo 42, Ana es reportante y P1 es el pedido de ayuda. Un avance no crea otro animal ni reemplaza el post inicial.

**Estado de la especificación:** el seguimiento toma como base v2.3 §6.15. La custodia aceptada, los posts derivados, las ofertas y los retornos de adopción son propuestas que amplían el contrato. Los JSON muestran campos relevantes del dominio. Las versiones de la traza cuentan solo las acciones indicadas; otros eventos reales pueden intercalarse.

## 1. Luis pasa de leer a ayudar

Luis abrió P1 y dio like; eso no creó compromiso. Ahora toca “Puedo ayudar”, revisa el estado actual y confirma “Voy en camino”.

`POST /cases/42/coming`, con sesión de Luis, crea o reactiva su participación. El backend entrega caso, evento y `changed`. El cliente no envía su propio `userId` como autoridad.

```json
{
  "case": {
    "id": 42,
    "status": "en_camino",
    "version": 3,
    "lastEventSeq": 3,
    "comingCount": 1
  },
  "participant": {
    "id": 123,
    "userId": 21,
    "role": "rescatista",
    "state": "en_camino",
    "arrivedAt": null
  }
}
```

P1 conserva texto y contenido, pero su lectura pública muestra el estado actualizado del caso. Cambiar el resumen del caso no edita el texto histórico ni aumenta `post.version`.

## 2. Luis llega y confirma el rescate

| Acción | Cambio persistido | Estado visible |
|---|---|---|
| `POST /cases/42/arrived` | Participante `en_sitio`, `arrivedAt`; evento de llegada | Caso `en_rescate`, versión 4, seq 4 |
| `POST /cases/42/rescue` con nota | `rescuedAt`, `careAnchorAt`; evento con nota, participación completada y puntos una vez | Caso `rescatado`, versión 5, seq 5 |

Ancla del ejemplo:

```json
{
  "id": 42,
  "status": "rescatado",
  "rescuedAt": "2026-11-24T15:00:00.000Z",
  "careAnchorAt": "2026-11-24T15:00:00.000Z",
  "currentCustody": null,
  "closedAt": null,
  "version": 5,
  "lastEventSeq": 5
}
```

La nota “Está a salvo y necesita un lugar para recuperarse” queda en el evento, no solo en el request. Tener rescate confirmado no acredita hogar ni cierre. La UI muestra que falta definir responsable. No ejecuta coming o arrived automáticamente para forzar la transición.

## 3. Ana propone custodia y Luis la acepta

La propuesta de handoff necesita un recurso distinto de la custodia vigente. Este flujo amplía el handoff inmediato de v2.

```json
{
  "handoff": {
    "id": "28feb40a-1868-4c10-ab70-2f273a7b5bb1",
    "caseId": 42,
    "proposedByUserId": 15,
    "recipientUserId": 21,
    "kind": "hogar_temporal",
    "status": "pending",
    "acceptedAt": null
  },
  "currentCustody": null
}
```

Crear la propuesta registra actividad y evento, versión 6 y seq 6. Luis recibe aviso privado. Mientras esté pendiente no aparece como cuidador confirmado.

Al aceptar, una transacción valida la propuesta vigente y crea custodia, cambia el caso a `hogar_temporal`, conserva el ancla y crea una tarea de seguimiento. En esta traza crea dos eventos: `custodia_asignada` y `hogar_temporal`; el caso queda en versión 7 y `lastEventSeq=8`. Versión de snapshot y seq de eventos no son el mismo contador.

```json
{
  "handoffStatus": "accepted",
  "currentCustody": {
    "id": "fda86e54-c1e7-468f-a407-b913e590b99d",
    "holderType": "user",
    "holderId": 21,
    "kind": "hogar_temporal",
    "startedAt": "2026-11-24T16:00:00.000Z"
  },
  "followUpTask": {
    "id": "9241156d-36db-43f0-937f-a06bb953ce80",
    "type": "actualizar_progreso",
    "assignedToUserId": 21,
    "status": "pendiente",
    "dueAt": "2026-12-01T16:00:00.000Z"
  }
}
```

Rechazar no crea custodia. Si ya existía un cuidador, mantiene su responsabilidad hasta aceptar la entrega válida. Cancelar, vencer o aceptar una propuesta requiere control de concurrencia y reglas de permisos completas en el nuevo contrato.

## 4. Luis sube el primer avance

El 26 de noviembre, Luis toca “Registrar avance”. Escribe cómo sigue el animal, marca condición y visibilidad, y agrega una foto opcional. `POST /cases/42/updates` envía multipart con `metadata` y `photos[]`.

```json
{
  "kind": "estado_general",
  "text": "Está comiendo por su cuenta y descansa bajo supervisión.",
  "condition": "mejorando",
  "visibility": "equipo",
  "occurredAt": "2026-11-26T15:00:00.000Z",
  "completedTaskIds": ["9241156d-36db-43f0-937f-a06bb953ce80"]
}
```

El backend obtiene autor de sesión y semana del ancla. No acepta `weekNumber`, estado del animal o contadores como autoridad del cliente. Caso abierto, acceso y tarea completada se validan dentro de la operación.

Datos creados o modificados:

| Recurso | Efecto |
|---|---|
| `case_updates` | Crea U1 con `authorId=21`, `weekNumber=1`, texto, condición, visibilidad y fechas |
| Media | Crea foto de evolución `75f0c1f1-a2e2-4f58-bd2c-23f9568a7a7e`, con acceso de equipo |
| Relación avance–media | Une U1 y la foto, con orden de presentación |
| Tarea anterior | `pendiente→completada`, referenciada a U1 |
| Próxima tarea | Una nueva tarea abierta para Luis, vencimiento siete días después de `createdAt` |
| Caso | Versión 8, `lastActivityAt` actualizado; estado sigue `hogar_temporal` |
| Eventos | `actualizacion_publicada` en seq 9; publicación durable de avisos |
| Posts | No se crea P2 todavía; P1 conserva sus conteos |

Si falla un archivo o una validación de tarea, no queda medio avance confirmado. La UI conserva borrador y reintenta con la misma clave. Un upload de foto aislado a `/media` no se contabiliza automáticamente como avance ni completa tarea.

## 5. La pantalla organiza el avance por semana

Vista del equipo después de U1:

```json
{
  "caseId": 42,
  "caseVersion": 8,
  "asOf": "2026-11-26T15:01:00.000Z",
  "careAnchorAt": "2026-11-24T15:00:00.000Z",
  "dayNumber": 3,
  "weekNumber": 1,
  "weeks": [
    {
      "weekNumber": 1,
      "updateCount": 1,
      "latestUpdateId": "f11fcaea-9502-46dd-85dd-c1cdff7db5ae"
    }
  ]
}
```

El 1 de diciembre a las 15:00 UTC empieza semana 2. El reloj cambia sin crear eventos, incrementar versión o duplicar tareas. Una semana sin entradas se muestra vacía. Si se registra tarde un cuidado de la semana 1, se agrupa por `occurredAt`, conservando la fecha real de registro en `createdAt`.

`condition=mejorando` describe U1, no un diagnóstico ni una transición a adoptado. El expediente conserva el estado operativo por separado.

## 6. Luis convierte el avance en un post público

Desde U1 toca “Crear publicación”. Selecciona texto y foto, revisa portada y zona aproximada, y confirma. U1 sigue `visibility=equipo`.

Request propuesto para P2:

```json
{
  "purpose": "contar_avance",
  "caption": "Ya está comiendo por su cuenta. Gracias por acompañar su recuperación.",
  "sourceUpdateId": "f11fcaea-9502-46dd-85dd-c1cdff7db5ae",
  "coverMediaId": "75f0c1f1-a2e2-4f58-bd2c-23f9568a7a7e"
}
```

El request selecciona contenido; no hace pública la URL privada original. El backend valida permiso de publicación y genera una media pública independiente, aprobada y sin metadatos sensibles. Si requiere procesamiento, no confirma P2 como publicado hasta terminar.

Al publicar P2 queda una referencia interna opcional a U1 y una nueva portada pública. La proyección pública no expone `sourceUpdateId` ni las tareas, custodia exacta o adjuntos no seleccionados.

| Dato | Después de publicar P2 |
|---|---|
| U1 | Igual, privado para equipo |
| P2 | Nuevo ID, `version=1`, autor Luis, URL propia |
| Stats P2 | `version=1`, comentarios 0, likes 0 |
| Stats P1 | Siguen comentarios 0, likes 1, `stats.version=6` |
| Caso | Versión 9, seq 10 por `post_publicado`; estado y ancla iguales |
| Semana 1 | Sigue con un avance; publicar un post no aumenta `updateCount` |

Comentar y dar like en P2 sigue el documento 2, usando el ID de P2. No modifica los conteos de P1 ni la condición registrada en U1. Compartir P2 reutiliza su URL; no duplica U1.

## 7. Más avances adopción y cierre

La traza continúa con un segundo avance U2 el 2 de diciembre, en semana 2, sin foto. Se guarda igual que U1, con un nuevo ID y sin copiar sus archivos. Caso versión 10, seq 11. Esta acción no crea automáticamente un post.

Posteriormente, la adopción requiere un flujo explícito de verificación y permiso. No se produce por un comentario “quiero adoptarlo” ni por recibir likes. Al confirmar mediante la transición correspondiente, registra adoptante y fecha, termina la custodia temporal y conserva su historial. La política de cuidados o responsabilidad después de la adopción debe definirse antes de activar ese flujo.

Para el ejemplo, se confirma una adopción verificada el 5 de diciembre. El caso pasa a `adoptado`, versión 11, seq 12 y sigue abierto para acompañamiento. El 8 de diciembre, con destino verificado y sin pendientes críticos, el responsable autorizado solicita cierre con JSON:

```json
{
  "reason": "adopcion_confirmada",
  "summary": "Adopción verificada y seguimiento finalizado con el equipo.",
  "finalUpdateId": null
}
```

Cerrar deja `status=adoptado`, sella `closedAt`, registra motivo y actor, cancela recordatorios y pone coordinación en lectura. Caso versión 12, seq 13. No necesita foto ni publica un post automáticamente.

Si Ana o Luis publican después un resultado, necesitan permiso específico para crear un post sobre un caso cerrado. Esa publicación aumenta actividad y versión, pero no reabre coordinación. Los enlaces anteriores muestran el estado actual y una acción compatible.

## 8. Traza del expediente y sus publicaciones

| Acción | Case.version | lastEventSeq | Estado | Avances | Posts |
|---|---:|---:|---|---:|---:|
| Reporte inicial | 1 | 1 | avistado | 0 | 0 |
| Publicar P1 | 2 | 2 | avistado | 0 | 1 |
| Comentarios, likes y edición de P1 | 2 | 2 | avistado | 0 | 1 |
| Luis va en camino | 3 | 3 | en_camino | 0 | 1 |
| Luis llega | 4 | 4 | en_rescate | 0 | 1 |
| Confirmar rescate | 5 | 5 | rescatado | 0 | 1 |
| Proponer hogar temporal | 6 | 6 | rescatado | 0 | 1 |
| Aceptar custodia y hogar temporal | 7 | 8 | hogar_temporal | 0 | 1 |
| Registrar U1 | 8 | 9 | hogar_temporal | 1 | 1 |
| Publicar P2 desde U1 | 9 | 10 | hogar_temporal | 1 | 2 |
| Entrar a semana 2 por tiempo | 9 | 10 | hogar_temporal | 1 | 2 |
| Registrar U2 sin foto | 10 | 11 | hogar_temporal | 2 | 2 |
| Confirmar adopción | 11 | 12 | adoptado | 2 | 2 |
| Cerrar seguimiento | 12 | 13 | adoptado | 2 | 2 |

## 9. Escenarios alternativos y garantías

| Situación | Datos que cambian | Datos que se conservan |
|---|---|---|
| Fallo al subir avance | Borrador y error locales; limpieza provisional | Último estado confirmado del servidor |
| Like o comentario en post de avance | Reacción/comentario y stats de ese post | Estado, ancla, tareas y número de avances |
| Entrega de custodia rechazada | Propuesta pasa a rechazada; actor y fecha | Custodia vigente y ancla |
| Adopción falla | Nueva transición con motivo y responsabilidad, pendiente de schema | Adopción histórica, publicaciones y avances anteriores |
| Caso no encontrado o fallecido | Resolución explícita según contrato; comunicación opcional | Historial; no inventa rescate o adopción |
| Retirar P2 | Estado de publicación y visibilidad pública | U1 privado, P1 y expediente |
| Reabrir | Cierre reversible y tareas según reglas; nuevo evento | Ancla original e historial |
| Perder evento de socket | Refetch de caso, avances, tareas y posts | Identidades; no recrea recursos para recuperar pantalla |

Cada acción debe poder reconstruirse por ID después de reiniciar la app. Las pruebas de aceptación deben verificar snapshots, filas creadas, conteos, destinatarios y reintentos, además de lo que pinta la pantalla.
