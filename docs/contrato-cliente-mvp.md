# Contrato del cliente MVP

Estado: implementación del cliente, propuesta pendiente de conformidad del nuevo backend.
Fuente de alcance: `endpoints-mvp.md`. Reemplaza el consumo heredado, no certifica un servidor disponible.
Los DTO del cliente están en `src/types/mvp.ts`; el contrato OpenAPI está en `openapi-mvp.json`.

- API base `/api/v2`; Socket tiene configuración independiente y permanece desactivado hasta acordar su protocolo.
- Casos: proyección pública `mapLocation`, punto exacto `location` solo si está autorizado; `cover`, `reporter`, `version`, `lastEventSeq`. Participante contiene `user.id`, `role` y `state`; el pivot no exige ID independiente. Estados: `interesado`, `en_camino`, `en_sitio`, `completado`, `cancelado`.
- Detalle conserva `capabilities`, `currentCaregiverId`, `careAnchorAt`, `rescuedAt`, `closedAt` y `resolution`. Listados no conceden permisos.
- Respuestas `{data}` y listas `{data,meta:{nextCursor,hasMore}}`. Radio `radiusM=5000`.
- Transición `{data:{case,event,changed}}`; la UI aplica el snapshot confirmado. Toda escritura K conserva UUID y carga al reintentar; una carga editada inicia otra operación. PATCH usa `If-Match` con versión entre comillas.
- Reporte multipart `metadata` y `photo`; avance `metadata` y `photos[]`. Límites: foto 5 MiB, hasta 5 fotos y texto 1–2000 en avance; comentario 1–500. La ubicación conserva origen, fecha, precisión y origen de dirección.
- Media: `id,url,thumbnailUrl?,status,visibility`. Avance: `id,caseId,version,author,kind,text,condition,visibility,occurredAt,createdAt,weekNumber,media`. Visibilidad de avance `equipo|publica`; media `public|team|private`.
- Progreso: `{data:{careAnchorAt,weeks:[{weekNumber,startsAt,endsAt,updateCount}],meta:{hasMore,nextBeforeWeek}}}`. El backend calcula semanas; cero avances no implica ausencia de cuidado.
- Post: `id,caseId,version,author,purpose,caption,cover,status,publishedAt,publicUrl,likeCount,commentCount,myReaction,case`. `case` es resumen público actual; `publicUrl` HTTPS del origen web. Estado `draft|published|withdrawn`, reacción `like|null`. Compartir no publica ni modifica el caso.
- Capacidades nuevas propuestas: `accept_care`, `release_care`, `publish_post`. Se conservan `coming,cancel_coming,arrive,rescue,follow,unfollow,add_update,assign_foster_home,mark_adopted,close_case,resolve,reopen,edit_case` del contrato previo. El nuevo backend debe confirmarlas.
- El cliente requiere permiso vigente antes de mostrar acciones; backend valida siempre al ejecutarlas. Ante 409 conserva formulario, refresca snapshot y exige reintento explícito.

## Dependencias pendientes

OAuth requiere proveedor y estrategia de sesión. El cliente ofrece una interfaz de adaptador; no crea rutas start/exchange con parámetros inventados ni reintroduce contraseñas. Eliminación espera política de retención y autenticación reciente.
Adopción permanece desactivada hasta aprobar evidencia y continuidad del cuidador.
IA y plan se entregan desactivados explícitamente: no se envía `role:assistant`, contexto del teléfono ni eventos heredados. Se reactivan al acordar el contrato de operación, polling/stream y proveedor.
Origen web, asociación de enlaces universales y HTML con metadatos sociales se configuran en la entrega del nuevo backend web. El frontend abre `/posts/:postId` públicamente y permite autenticación conservando el destino.

## Validación pendiente externa

Ejecutar los recorridos en Android/iOS con el servicio nuevo: OAuth y callback repetido, aislamiento por cuenta, doble toque, timeout con replay, cuidador concurrente, privacidad de fotos y enlace sin app. Pruebas locales del contrato no sustituyen estas verificaciones.

## Uso local y entrega

- Configurar `EXPO_PUBLIC_API_URL` con el origen del servicio nuevo y `/api/v2`. La dirección del backend anterior no es compatible.
- Copiar `.env.example` como referencia; en un teléfono físico se requiere una dirección alcanzable desde su red.
- Implementar `identityProvider` en `src/services/identityProvider.ts` con el SDK del proveedor OAuth elegido. No hay proveedor seleccionado todavía.
- `npm run test:mvp`: pruebas de contrato, reintentos, doble toque, paginación y aislamiento de sesión.
- `npm run typecheck` y `npm run lint`: verificaciones estáticas.
- `npm run openapi:mvp`: regenera el contrato; confirmar sus nombres y schemas con el nuevo backend antes de habilitar producción.
- Android se puede empaquetar con `npx expo export --platform android --output-dir output/mvp-android`.
- La exportación no prueba GPS, permisos nativos, acceso real al bucket, autenticación ni el servidor.
