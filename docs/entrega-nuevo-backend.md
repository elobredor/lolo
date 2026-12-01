# Contrato del frontend y requisitos del nuevo backend

Fecha: 24 de noviembre de 2026. Destinatarios: producto, frontend y equipo del nuevo backend.

El nuevo backend debe permitir reportar un animal, coordinar el rescate, dar continuidad a sus cuidados y publicar posts que puedan compartirse fuera de Lolo. La migración exige corregir también el frontend: conservar sus tipos actuales trasladaría ambigüedades de identidad, tiempos, permisos y estado al nuevo servicio.

Este documento conecta el consumo actual con las carencias de los escenarios y los requisitos de entrega. **Actual** identifica código del cliente; **objetivo v2** remite al contrato existente; **propuesta pendiente** identifica decisiones que aún requieren un schema completo. Una ruta consumida no significa que exista en el backend o funcione en producción.

## 1. Fuentes y precedencia

Los recorridos de ejemplo detallan acciones, datos y persistencia con el mismo
caso: [publicación inicial](recorrido-01-publicacion-animal.md),
[comentarios y likes](recorrido-02-interacciones-publicacion.md) y
[rescate y avances](recorrido-03-rescate-avances.md). Incluyen ampliaciones
propuestas y no certifican rutas implementadas.

| Documento o código | Función |
|---|---|
| `src/services/api/*.ts` | Requests y respuestas que consume hoy la app |
| `src/types/backendCase.ts`, `src/types/case.ts` | Tipos de transporte y representación actual |
| `src/services/api/adapters/caseAdapter.ts` | Transformaciones, pérdida de datos y valores por defecto |
| `src/realtime/socketClient.ts` | Eventos tipados actuales; no garantiza que todas las pantallas los escuchen |
| `src/store/slices/casesSlice.ts`, `rescuePlanSlice.ts` | Persistencia y autoridad local actuales |
| [Contrato v2.3](backend-contract-v2.md) | Rutas y reglas normativas ya definidas para el objetivo v2 |
| [Simulación de escenarios, sección M](flujo-datos.md#m-simulación-de-recorridos-publicaciones-y-difusión) | Recorridos propuestos; simulación de escritorio, sin certificación en dispositivos |

Este documento es el índice de entrega y análisis de brechas. No reemplaza los payloads normativos del contrato v2. Las propuestas de posts, aceptación de custodia, ofertas y retorno de adopción deben incorporarse a una siguiente versión del contrato antes de implementarlas. El nuevo backend no debe deducir esos payloads de nombres tentativos de rutas.

## 2. Contrato que consume hoy el frontend

Para el nuevo MVP se decidió OAuth/OIDC sin contraseña local; el
[modelo MVP](modelo-db-mvp.md#inicio-de-sesión-oauth-y-vínculo-con-lolo) describe
identidades y sesiones. La tabla siguiente conserva el consumo actual, que
requiere reemplazar formularios y endpoints de login/registro por el flujo
externo acordado. OAuth no implica que esa migración ya esté implementada.

Las rutas son relativas a `BASE_URL_API`, cuyo valor por defecto termina en `/api`. HTTP usa un timeout de 15 segundos; uploads, 60; análisis de foto, 30. La URL de Socket.IO se obtiene retirando `/api` de la base: cambiarla directamente a `/api/v2` requiere corregir también esa derivación.

### 2.1 Autenticación

| Operación | Request actual | Respuesta consumida |
|---|---|---|
| `POST /auth/login` | JSON `{email, password}` | `{data:{accessToken, refreshToken}}` |
| `POST /auth/register` | JSON `{name, email, password}` | Mismos tokens; existe servicio, falta pantalla de registro |
| `GET /auth/me` | Token de sesión | Sin tipo de respuesta declarado en `authApi` |
| `POST /auth/refresh` | JSON `{refreshToken}` | Tokens según `AuthResponse` |
| `POST /auth/logout` | Sin body en el servicio | El servicio no declara respuesta tipada |

### 2.2 Casos y evolución

| Operación | Request actual | Consumo o limitación |
|---|---|---|
| `GET /cases/nearby` | `lat`, `lng`, `radius=5` por defecto, variable local `radiusKm` | `{data:BackendCase[]}`; sin paginación en el servicio |
| `GET /cases/:id` | ID string en la app | `{data:BackendCase}`, convertido a `RescueCase` |
| `POST /cases` | Multipart descrito debajo | Devuelve `BackendCase`, luego se adapta |
| `POST /cases/:id/coming` | Sin body | No tipa snapshot, participante ni evento de respuesta |
| `POST /cases/:id/arrived` | Sin body | Igual limitación |
| `POST /cases/:id/rescue` | Sin body | No envía nota ni declara respuesta de transición |
| `POST /cases/:id/foster-home` | Sin body | No identifica quién recibe; no tiene pantalla consumidora |
| `POST /cases/:id/adopted` | Sin body | No identifica adoptante; no tiene pantalla consumidora |
| `GET /cases/:id/timeline` | Sin filtros | Espera `{data:EvolutionPhoto[]}`; ruta ausente en backend revisado |
| `POST /cases/:id/evolution` | Multipart `photo` y `caption` opcional | Retorna `void`; no conserva ID de media; ruta ausente |
| `POST /cases/:id/close` | JSON `{finalPhoto, caption}` | `finalPhoto` es URI local, inaccesible al servidor; ruta ausente |

`POST /cases` agrega `title`, `urgency`, `species` y `location` como JSON string `{lat,lng}`. Agrega `description` y `address` solo si tienen contenido, repite `tags` por valor y adjunta `photo` si existe. El servicio permite foto opcional; el objetivo v2 debe acordar y validar su obligatoriedad en ambos extremos. No es correcto asumir que el objeto TypeScript se envía como JSON completo.

El servicio actual no expone cancelación de traslado, bandeja, seguimiento semanal, tareas, custodia, posts públicos, comentarios o reacciones. Eso no demuestra que sus equivalentes estén ausentes en el backend heredado.

### 2.3 IA y plan

| Operación | Request actual | Consumo o limitación |
|---|---|---|
| `POST /ai/analyze-photo` | Multipart `photo` | `{data:{species, urgency, description, tags}}` |
| `GET /ai/plan/:caseId` | Sin body | `{data:{caseId,userId,currentStep,steps,updatedAt}}`; el adaptador descarta `userId` y `updatedAt` |
| `PATCH /ai/plan/:caseId/:stepId` | `{status}` | Retorna `void`, oculta errores; Redux ya avanzó |
| `GET /cases/:id/conversation` | ID del caso | `{data:{id,caseId,userId,messages,createdAt}}`; el consumidor extrae solo mensajes; trata `404` como conversación inexistente |
| `POST /cases/:id/conversation/messages` | `{role,content,cards?}` | Sin UUID ni clave idempotente; intenta persistir mensajes de ambos roles y oculta errores |

El backend revisado exige `Idempotency-Key`, `clientMessageId` UUID y rechaza guardar un asistente desde el cliente con `403`. La generación y persistencia definitiva del asistente deben pertenecer al servidor.

### 2.4 Socket actual

El cliente tipa `case:join`, `case:leave`, `case:viewing`, `zone:subscribe`, `ai:chat` y `ai:rescueStart`. `ai:chat` admite `{caseId?,message,history?}` y `ai:rescueStart` transmite ubicación y contexto del caso construido por el cliente.

Entre los eventos recibidos tipados están `case:viewersCount`, `case:newComing`, `case:cancelComing`, `case:statusChanged`, `case:rescued`, `zone:newCase` y eventos de IA. Los chunks tienen únicamente `delta`; los errores únicamente `message`. Faltan correlación estable por request, versiones, secuencias y acknowledgements tipados para recuperar operaciones inciertas. Eventos declarados tampoco equivalen a listeners activos.

El objetivo v2 debe sustituir este protocolo de forma explícita. El servidor recupera el contexto autorizado por `caseId`; no confía en `history` o `caseContext` del dispositivo para decidir permisos ni realidad del caso.

## 3. Estructuras de datos dudosas y su efecto

| Estructura actual | Problema concreto | Cambio requerido |
|---|---|---|
| `BackendCase.id:number` frente a `RescueCase.id:string` e IDs de usuario mixtos | Comparaciones y sockets pueden representar la misma identidad de distintas maneras | Una representación por categoría en transporte; normalización explícita en rutas |
| `rescuers[].id` y `userId?`; fallback `userId ?? id` | Confunde ID de participación con ID de usuario | `participant.id` y `participant.user.id` separados y obligatorios |
| `rescuers[]` sin rol o estado declarado | No distingue en camino, cancelado, en sitio, cuidador o seguidor | Participación con rol, estado y timestamps; contadores calculados por servidor |
| `photos[]` y `photoUrls[]` | Dos fuentes sin identidad, dimensiones o estado de procesamiento | `Media` con ID, URL, tipo, dimensiones y disponibilidad |
| `EvolutionPhoto {day,uri,wide?,big?}` | Sin ID ni fechas; mezcla negocio con diseño del mosaico | Media identificable; fechas crudas; tamaño de celda calculado en UI |
| `timeline` significa eventos en detalle y fotos en otro servicio | Mismo nombre para recursos diferentes | `events`, `media`, `updates` y `progress` separados |
| Evento adaptado a `{t,who,action,icon}` | Pierde ID, fecha y tipo; dificulta ordenar, deduplicar y recuperar eventos | Conservar datos de dominio; formatear al renderizar |
| `eta`, `ago`, `distance` como strings | Se congelan o no declaran unidades | Segundos, metros, timestamps y formato local derivado |
| Estado desconocido convertido a `avistado` | Puede ofrecer rescate de un caso incompatible | Validar transporte; estado no soportado visible y acciones deshabilitadas |
| Urgencia desconocida convertida a `observacion` | Puede reducir visualmente una urgencia real | Valor validado o desconocido explícito; nunca degradar en silencio |
| Especie ausente convertida a `perro`; cast sin validar | La UI puede inventar o aceptar una especie inválida | Enum validado y nulabilidad acordada |
| `viewers=0`, `comingCount=coming.length` en adaptador | Confunde ausencia de dato con cero y cuenta sin distinguir estados | Presencia efímera separada; contador autoritativo de participantes activos |
| `location` objeto en transporte y string en UI | Mezcla dirección, coordenadas y proyección pública | Ubicación canónica y `mapLocation` aproximada separadas |
| `status:string`, `urgency:string`, tags como etiquetas | Tipos permisivos y vocabulario variable | Enums cerrados y claves de tags estables; etiquetas localizadas en frontend |
| `CaseFeedComment` con `author?`, `user?`, `id?`, `ago?` | No hay identidad o autor canónico | ID obligatorio, `author:UserSummary`, texto y timestamp |
| `currentStep` más estados individuales de pasos | Dos fuentes que pueden contradecirse | Backend valida consistencia, versión y transición; cliente no reconstruye hechos |
| Plan y chat ocultan errores | La UI y el servidor divergen sin posibilidad clara de recuperación | Estado pendiente, confirmado o fallido; reintentos identificables |
| `RescueCase` no conserva capacidades, custodia o ancla | No soporta permisos, responsables ni semanas reales | Snapshot de dominio separado de datos de presentación |
| Store como un único listado de casos cercanos | Una búsqueda puede sacar el detalle abierto del caché | Entidades por ID y listas separadas para mapa y bandeja |

Estos problemas requieren cambios del cliente. El nuevo backend no debe devolver nombres ficticios, tiempos formateados o duplicar campos para sostener indefinidamente estos modelos.

## 4. Lo que falta para completar los escenarios

| Caso simulado | Interacción que falta en frontend | Responsabilidad del backend | Situación del contrato |
|---|---|---|---|
| Reportar y pedir ayuda antes del rescate | Crear publicación desde el reporte confirmado | Post público vinculado a caso `avistado` | Propuesta pendiente; `/stories` hoy exige rescate |
| Crear varios posts de un caso | Editor, vista previa y listado | Relación un caso a muchos posts | Propuesta pendiente; historia única incompatible |
| Llegar desde una red sin app | Página pública con contexto y CTA | Proyección pública, permalink y metadatos de portada | Falta ampliar contrato web y posts |
| Registrarse para ayudar | Registro y retorno al destino original | Auth y capacidades actualizadas | Auth objetivo v2; intención pendiente en frontend |
| Estar en el lugar desde el inicio | “Ya estoy en el lugar” sin viaje inventado | Llegada explícita y transición válida | Definido en v2; falta integración |
| Dos rescatistas y una cancelación | Cancelar compromiso propio y mostrar quién continúa | Actualización atómica de participantes y estado | Definido en v2; falta integración |
| Confirmar rescate con fallo de red | Esperar confirmación y reintentar | Idempotencia y snapshot; ancla única | Definido en v2; falta integración y pruebas reales |
| Rescate sin hogar disponible | Estado de responsable pendiente y buscar hogar | Custodia ausente explícita, tareas y permisos | Parcial en v2; post y ofertas pendientes |
| Entrega de custodia a un tercero | Proponer, aceptar, rechazar o cancelar | Handoff pendiente; custodia previa vigente hasta aceptación | Propuesta pendiente; v2 actual cambia custodia directamente |
| Avance semanal sin foto | Formulario con texto y condición | Updates y agrupación semanal por ancla | Definido en v2.3; falta implementación |
| Semana sin publicaciones | Vacío honesto y recordatorio | Tarea deduplicada al responsable, sin inferir abandono | Definido en v2.3; falta implementación |
| Compartir un avance privado | Seleccionar contenido y revisar versión pública | Publicación independiente sin filtrar datos del equipo | Propuesta pendiente |
| Falla la adopción o el hogar temporal | Registrar retorno y nuevo responsable | Transición con motivo e historial conservado | Propuesta pendiente; no inventar transición cliente |
| Timeout al publicar | Mantener borrador y reintentar | Un solo post por operación; estado consultable | Propuesta pendiente |
| Cancelar selector de compartir | Permanecer en post, permitir reintento | Ninguna mutación de caso por abrir selector | Requisito de interacción |
| Abrir un post antiguo tras adopción | Mostrar situación actual y CTA vigente | Lectura pública combina publicación con resumen actual | Propuesta pendiente |
| Corregir o retirar un post | Edición, retiro y reporte | Versiones, autorización y URL con aviso neutral | Propuesta pendiente |
| No encontrado, fallecido o duplicado | Resolución sensible sin foto forzada | `resolution` y cierre sin inventar rescate | Definido en v2; falta integración |
| Cerrar y luego publicar resultado | Acciones independientes | Publicación autorizada con caso cerrado | Propuesta pendiente para posts; cierre definido |

## 5. Modelo mínimo del nuevo backend

El [diccionario de la DB futura](modelodb.md) desarrolla tablas,
campos, tipos, nulabilidad, relaciones, índices y restricciones de esta
propuesta. Incluye decisiones por aprobar y una ruta de migración desde MySQL.

| Entidad | Datos esenciales | Invariante |
|---|---|---|
| Usuario y sesión | Identidad, tokens y revocación | Un mismo ID en auth, autor y participante |
| Caso | Estado, resolución, versión, ubicación, ancla, fechas y capacidades | Estado del animal separado de cierre operativo |
| Participación | Usuario, rol, estado y fechas | Seguir un caso no convierte al usuario en rescatista |
| Evento | ID, seq, tipo, actor, payload y fecha | Historia ordenable y recuperable, sin duplicar efectos |
| Media | ID, tipo, URLs, dimensiones, tamaño, autor y estado | Archivo público y adjunto privado tienen accesos distintos |
| Plan | Caso, usuario, pasos, versión y fecha | El progreso de un usuario no se atribuye a otro |
| Conversación privada y generación IA | Mensajes, clientMessageId, requestId y estado de trabajo | Solo el servidor persiste respuestas del asistente |
| Coordinación | Mensajes del equipo y cursor de lectura | No se publica como comentario ni contexto IA automáticamente |
| Custodia y propuesta de entrega | Responsable actual, proponente, receptor, estado y fechas | Proponer no equivale a recibir; una sola custodia vigente |
| Avance | ID, autor, tipo, texto, condición, visibilidad, fechas y media | No cambia estado o custodia por inferencia |
| Tarea | Tipo, responsable, estado, vencimiento y versión | Recordatorios deduplicados; no son diagnóstico médico |
| Post público | ID, caso, autor, objetivo, texto, portada, versión, estado y URL | Publicar no cierra; compartir no vuelve a publicar |
| Oferta de ayuda u hogar | Solicitante, tipo, caso, estado y resolución | Una oferta no confirma adopción ni custodia |
| Preferencias, actividad y dispositivo | Seguimiento, lecturas, notificaciones e instalación | Datos personales aislados por cuenta |

Custodia con aceptación, ofertas y posts son ampliaciones pendientes de schema. No se presenta su existencia como una capacidad ya entregada.

### 5.1 Estados y transiciones

El recorrido base es `avistado → en_camino → en_rescate → rescatado`, seguido de hogar temporal o adopción según transiciones autorizadas. Llegar puede omitir el traslado registrado. Cancelar recalcula estados tempranos sin retroceder si otra persona sigue en sitio. Reintentar rescate no reinicia `rescuedAt` o `careAnchorAt`.

`closedAt` termina coordinación; `resolution` explica desenlaces alternativos. Ninguno debe convertirse en un estado adicional improvisado. Reabrir conserva el historial. Retorno desde adopción y cambio de hogar requieren reglas nuevas; hasta definirlas, el cliente no las simula con PATCH genérico.

### 5.2 Semanas de seguimiento

El ancla es el rescate confirmado; semana 1 comprende las primeras 168 horas. Los avances se agrupan por `occurredAt`, admiten texto sin foto y no modifican el estado del animal. Una semana vacía no demuestra ausencia de cuidados. El contrato v2.3 §6.15 define `/progress`, filtros de `/updates`, paginación, cierre del reloj y recordatorios.

### 5.3 Publicación y difusión

El recorrido requerido es: crear borrador → revisar contenido público → publicar en Lolo → abrir post confirmado → compartir enlace o imagen. Un caso admite varios posts desde el avistamiento hasta después del cierre. El editor permite objetivos compatibles: pedir ayuda, buscar hogar temporal, buscar adopción, contar avance y contar resultado.

El post debe tener permalink HTTPS público. Sin app, abre una página legible sin login; con app instalada, permite abrir el recurso correspondiente. Pedir autenticación para ayudar conserva destino e intención, pero requiere nueva confirmación con el estado actual antes de crear un compromiso.

El backend entrega únicamente datos públicos: zona aproximada, contenido aprobado y estado actual del caso. Los previews no incluyen dirección exacta, teléfonos, chats, notas internas o datos de adoptantes por defecto. Las fotos también deben revisarse antes de hacerlas públicas.

Compartir enlace, copiar texto y exportar una imagen son salidas distintas. No se promete publicar directamente en cada red ni verificar el resultado externo. Abrir el selector no incrementa un contador de publicaciones confirmadas. Un fallo al preparar la imagen permite compartir el enlace sin duplicar el post.

La URL permanece estable al editar. Un retiro conserva una página con aviso neutral y sin contenido retirado; las copias distribuidas fuera de Lolo no pueden tratarse como revocadas. El post conserva su contenido histórico y muestra por separado el estado vigente del caso.

## 6. Superficies que debe entregar el backend

Para planificar el alcance simplificado, usar los archivos separados de
[endpoints MVP](endpoints-mvp.md) y [endpoints futuros](endpoints-futuro.md).
La tabla siguiente conserva la visión ampliada de módulos; no todos son
requisitos del lanzamiento sin pagos y con OAuth.

| Módulo | Operaciones requeridas | Referencia |
|---|---|---|
| Auth | Registro, login, me, refresh y logout con revocación | v2 §4 |
| Casos | Crear, consultar, nearby, edición autorizada y eventos | v2 §5 |
| Rescate | Coming, cancelar, arrived, rescue, foster, adopted, resolve y reopen | v2 §5; ampliar retornos |
| Bandeja | Mis casos, actividad, preferencias y seguimiento | v2 §5 |
| Plan | Crear/obtener plan y modificar pasos con versión | v2 §7 |
| IA | Analizar foto, adjuntos privados, mensajes y estado de generación | v2 §8; recuperación de trabajo durable debe quedar comprobable |
| Coordinación | Mensajes grupales y cursor de lectura | v2 §8 |
| Cuidados | Media, updates, progress, tareas y custodia | v2 §6; ampliar aceptación de entrega |
| Cierre | Cerrar con motivo, destino y validación de pendientes | v2 §6.14 |
| Posts | Crear, listar, leer público, editar, retirar y reportar | Nuevo contrato pendiente; sustituir historia única |
| Difusión | URL pública, metadatos web, imagen derivada y apertura app/web | Nuevo contrato pendiente |
| Ofertas | Ofrecer ayuda/hogar, revisar, aceptar, rechazar y cancelar | Nuevo contrato pendiente |
| Tiempo real | Eventos autorizados, seq, versiones y resincronización | v2 §9 |
| Notificaciones | Registrar/desactivar instalaciones, preferencias y entrega deduplicada | v2 §10 |

No hace falta un endpoint que se ejecute cada vez que se abre el selector de compartir. La publicación y sus recursos deben existir antes de entregar el contenido al sistema operativo.

### 6.1 Garantías comunes

Todas las escrituras de efectos no repetibles requieren idempotencia, validación y autorización en servidor. Reusar clave con payload distinto debe fallar. Las respuestas deben incluir recursos identificables y versiones donde corresponda; ocultar errores o retornar éxito sin persistencia no es parte del contrato.

Caso, evento, participantes, puntos y tareas relacionados se confirman en una transacción. Archivos provisionales se limpian ante fallo. Generación IA y notificaciones necesitan trabajo recuperable; publicar eventos después de confirmar requiere entrega durable, por ejemplo outbox. Reiniciar un proceso no debe perder respuestas pendientes ni compromisos confirmados.

Listados usan paginación estable. Fechas son ISO UTC; distancias, metros; duraciones, segundos. Enums, nulabilidad y límites de archivos se documentan. Las capacidades controlan la UI, pero no reemplazan permisos en servidor. Eventos privados, REST público y recursos multimedia respetan la misma frontera de acceso.

### 6.2 Inconsistencias del contrato objetivo por resolver

Incluso el documento v2 requiere limpieza antes de ser una especificación ejecutable completa:

- §2.2 prohíbe respuestas `204`, pero desactivar push en §10.1 exige `204`. Elegir una regla única y probarla.
- El control de edición del caso usa `If-Match`, mientras tareas mencionan `If-Match-Version`. Unificar o definir formalmente ambos.
- La historia única y `CaseDetail.storyId` no representan múltiples posts. Definir migración, nueva colección y alias de URLs existentes.
- El handoff de custodia inmediato contradice la aceptación propuesta. Agregar estados y reglas de concurrencia antes de habilitar entregas entre terceros.
- `nextAction` aparece como ejemplo y necesita catálogo cerrado, campos y navegación para asignar custodia, actualizar progreso y revisar ofertas.
- Completar schemas de tareas críticas, destino verificable, evidencia de adopción y permisos por transición; no dejar esas precondiciones como criterios interpretables por cada equipo.
- Los eventos de nuevos módulos necesitan payload, destinatarios, orden y recuperación; nombrarlos no completa su contrato.

### 6.3 Webhooks y procesamiento de eventos

En el backend local revisado no se encontraron handlers de webhooks registrados
en `src/index.ts` ni en los routers examinados. Las menciones a webhooks de
donaciones aparecen en documentación de objetivo, no como integración operativa.
Esto no certifica servicios externos que puedan existir fuera del repositorio.

Lo implementado usa Socket.IO para avisar al cliente, una ejecución
`void generateReplyInBackground(...)` después de responder al mensaje en
`src/modules/v2/chat.controller.ts`, y un `setInterval` para revisar resúmenes
push en `src/modules/devices/push.service.ts`. Responder `queued` no demuestra
que exista una cola durable ni recuperación automática de generaciones.

| Necesidad | Mecanismo requerido | Papel del webhook |
|---|---|---|
| Confirmar rescate o publicar post | Request autenticado, transacción e idempotencia | No reemplaza la confirmación al usuario |
| Actualizar pantallas abiertas | Socket.IO y recuperación de eventos por REST | La app móvil no necesita recibir webhooks |
| Recordar avances semanales | Tareas persistidas, scheduler y worker con exclusión entre instancias | Un servicio externo puede disparar la revisión, pero no reemplaza persistencia ni deduplicación |
| Generar IA, portada o imagen para compartir | Trabajo durable, estado consultable y reintentos | Útil si el proveedor entrega resultados mediante callback |
| Confirmar donaciones | Evento verificado del proveedor de pagos | Apropiado: el retorno del navegador no acredita pago |
| Compartir enlace mediante selector del sistema | URL pública y acción del frontend | No permite acreditar una publicación en la red externa |

Para cada integración externa elegida, especificar proveedor y versión del
evento, verificación de firma sobre el cuerpo original cuando aplique, tolerancia
a repetidos y orden diferente, correlación con el recurso interno y recuperación
de errores. Persistir recepción antes de confirmar aceptación; procesar con
reintentos y registro de fallos recuperables. Un evento recibido no equivale
a una operación completada.

Un callback no debe marcar media como publicada o un post como aprobado sin
validar el trabajo, recurso y estado esperados. Los secretos permanecen en el
backend. Las notificaciones a la app se emiten después de confirmar el cambio.

Socket.IO no recupera por defecto todos los mensajes perdidos del servidor.
El contrato mantiene IDs, secuencias y lecturas de recuperación incluso si hay
webhooks o una cola interna. Véanse las [garantías de Socket.IO](https://socket.io/docs/v4/delivery-guarantees/)
y, como ejemplo de integración de pagos, las [reglas de webhooks de Stripe](https://docs.stripe.com/webhooks).
La referencia a Stripe no selecciona un proveedor para Lolo.

Pruebas requeridas: callback duplicado, firma inválida, evento antiguo después
de uno nuevo, reinicio tras recepción, proveedor temporalmente caído, dos
workers sobre el mismo trabajo y recuperación del cliente que perdió el socket.

### 6.4 Contrato de operaciones asíncronas propuesto

Esta sección propone garantías para el nuevo backend. Los schemas y rutas
deben incorporarse al contrato normativo antes de implementar sus consumidores.
No exige Redis, un proveedor de colas específico ni una arquitectura de microservicios.

**Confirmación inmediata.** Rescate, avance, aceptación de custodia, cierre y
publicación de un post listo para publicar responden éxito cuando el cambio
está persistido. Notificar seguidores es un efecto posterior: su fallo no
convierte una operación guardada en un fracaso ni provoca repetirla.

**Aceptación de trabajo.** Si preparar media, revisar contenido o generar una
respuesta requiere procesamiento posterior, `202` significa que el trabajo
quedó registrado de forma durable. No significa que el resultado esté listo.
No se responde `queued` antes de persistir la información necesaria para
recuperarlo tras reiniciar el proceso.

Propuesta de recurso privado de operación:

```json
{
  "data": {
    "id": "a9b2eac7-dc33-44cf-b09e-57d254412263",
    "type": "prepare_share_image",
    "status": "pending",
    "resource": {
      "type": "post",
      "id": "7ce9f91b-d009-4bc0-a9cb-a4489b8658f2",
      "version": 2
    },
    "createdAt": "2026-11-24T14:00:00.000Z",
    "updatedAt": "2026-11-24T14:00:00.000Z",
    "result": null,
    "error": null
  }
}
```

Estados propuestos: `pending`, `running`, `succeeded`, `failed`, `cancelled`.
`failed` es terminal después de agotar los reintentos automáticos; una falla
transitoria permanece pendiente con próxima ejecución registrada. Un resultado
exitoso contiene referencias autorizadas al recurso producido; un error terminal
incluye `code`, `message` seguro en español y `retryable`. No expone trazas,
credenciales ni payloads del proveedor.

Propuesta de consulta: `GET /operations/:operationId`, autenticada y limitada
al propietario o actor autorizado. Un evento `operation:changed` puede avisar
del cambio, pero el cliente siempre puede recuperar el estado mediante REST.
Las URLs de resultados privados no se reutilizan como enlaces públicos.

Reintentar la solicitud original con la misma clave recupera la misma operación
y no inicia otra generación. Un reintento explícito de una operación terminal
requiere una acción documentada y una nueva clave, vinculada a la operación
anterior. Antes de implementarla se deben fijar tipos de trabajo, retención,
plazos máximos, política de reintentos y autorización de esa acción.

Cada worker toma el trabajo con una reserva temporal exclusiva y recuperable.
Si muere, otro puede retomarlo al vencer la reserva. Los efectos siguen siendo
idempotentes: una reserva no garantiza que un proveedor externo ejecute una
acción una sola vez. Cuando el resultado externo sea incierto, se reconcilia
por referencia del proveedor antes de volver a producir un efecto irreversible.

### 6.5 Recepción de webhooks y entrega interna

El receptor verifica autenticidad según el proveedor y persiste una recepción
identificada por `(provider, providerEventId)`. Esa combinación es única.
Repeticiones válidas se reconocen sin duplicar efectos. Un `2xx` acredita
recepción durable; el procesamiento puede ocurrir después. Si no puede
persistirse la recepción, no se responde como si hubiera sido aceptada.

La recepción conserva tipo, referencia externa, fecha del evento, fecha de
recepción, estado de procesamiento, intentos y error seguro. El payload original
se conserva solo con acceso restringido y una política de retención definida.
La tolerancia temporal de firma y el acceso al cuerpo original se especifican
por integración; no se inventa una regla universal para todos los proveedores.

Un evento antiguo no puede hacer retroceder un pago, trabajo o publicación.
Cada integración define transiciones válidas y consulta al proveedor cuando
el orden o resultado sea ambiguo. Los callbacks se vinculan al trabajo y a la
versión del recurso: una imagen generada para una versión vieja no reemplaza
la portada actual ni se ofrece como resultado vigente.

El cambio de dominio y la intención de notificar se guardan en la misma
transacción mediante un registro de salida persistido, u otro mecanismo con
garantía equivalente. Un worker entrega sockets, push u otras integraciones
con deduplicación por evento y destino. Los eventos conservan identidad y
correlación con request, operación y recurso.

El equipo necesita poder consultar trabajos pendientes, antigüedad, fallos
agotados y recepciones sin procesar, además de reejecutarlos con autorización
y auditoría. Esa capacidad operativa no tiene que exponerse en la app móvil.

### 6.6 Aceptación de continuidad ante fallos

| Corte o fallo simulado | Resultado exigido |
|---|---|
| Proceso cae tras aceptar un trabajo | El trabajo reaparece pendiente o se recupera al vencer la reserva |
| Se pierde respuesta de creación | Reintento con la misma clave devuelve el mismo recurso u operación |
| Callback llega dos veces | Una recepción lógica y un solo efecto de dominio |
| Callback viejo llega después del nuevo | No retrocede el recurso ni sustituye una versión vigente |
| Callback tiene firma inválida | Se rechaza sin modificar recursos ni iniciar procesamiento |
| Base de datos falla al recibir callback | No se confirma recepción; el reintento posterior puede aceptarse |
| Se guarda el rescate y falla push | Rescate confirmado; notificación pendiente recuperable |
| App pierde el evento de finalización | Consulta REST recupera resultado y estado correctos |
| Dos workers intentan procesar lo mismo | No duplican mensajes, publicaciones, recordatorios ni efectos externos |
| Imagen para compartir falla | Post sigue publicado; se ofrece enlace y reintento de imagen |

Estas pruebas deben ejecutarse con interrupciones reales o fallos controlados
sobre persistencia y workers. Un mock que retorna `202` no acredita durabilidad.

### 6.7 Ubicación y consultas geográficas

Recomendación: conservar una ubicación espacial como fuente canónica. Si se
mantiene MySQL, usar un punto con sistema de referencia explícito e índice
espacial compatible con la versión elegida. Verificar el orden de ejes en las
funciones y el ORM; la API usa nombres `lat` y `lng`, no arrays ambiguos.
No mantener además dos columnas editables de coordenadas que puedan divergir.
El [manual de MySQL](https://dev.mysql.com/doc/refman/8.4/en/spatial-index-optimization.html)
describe las condiciones de aprovechamiento de índices espaciales.

La ubicación debe distinguir:

- Punto original del avistamiento: se conserva como hecho histórico.
- Ubicación operativa actual: último lugar confirmado donde se coordina el
  rescate; sus cambios requieren autor, fecha y motivo. No sigue automáticamente
  el GPS de quien abre la app.
- Custodia o destino posterior: dato separado, con visibilidad restringida;
  mover al animal a un hogar no modifica dónde fue encontrado.
- Proyección pública aproximada: no reemplaza el punto exacto ni se usa como
  destino de navegación para un rescatista autorizado.

Guardar precisión del GPS en metros cuando exista, fecha de captura y origen
de coordenadas. Separar dirección confirmada por el usuario de la dirección
calculada por geocodificación, con su fuente y estado de resolución. Un resultado
tardío del proveedor no sobrescribe una corrección humana; fallar geocodificación
no impide guardar coordenadas válidas ni obliga a inventar una dirección.

Validar presencia, tipo, finitud y rangos antes de convertir valores. Rechazar
`null`, vacío y coordenadas ausentes sin convertirlos a cero. El punto `(0,0)`
no es globalmente inválido: debe distinguirse de datos ausentes. Datos de
precisión desconocida se representan como `null`.

La búsqueda cercana usa radio explícito en metros, filtro espacial indexado
y distancia geográfica; geohash puede apoyar suscripciones, pero no sustituye
la verificación de radio. Distancias públicas y precisión expuesta deben
respetar la política de privacidad, sin revelar coordenadas exactas por vías
alternativas.

Antes de migrar, inspeccionar esquema y filas reales: SRID, puntos invertidos,
ceros sospechosos, discrepancias de dirección y geohash. No asignar un SRID
nuevo masivamente sin comprobar cómo se interpretaron las coordenadas previas.
Probar ida y vuelta API–DB con puntos conocidos, consultas al borde del radio,
dirección corregida y acceso público frente a acceso autorizado.

## 7. Trabajo que debe hacer el frontend

1. Reemplazar tipos de presentación como fuente de dominio por entidades identificables; mantener fechas, IDs, capacidades y versiones.
2. Normalizar casos por ID y separar consultas de mapa, detalle y bandeja. Eliminar defaults que inventan hechos y merges que ocultan arrays vacíos.
3. Migrar auth y URL de sockets explícitamente; incluir registro y retorno tras autenticación.
4. Integrar transiciones reales con confirmación, cancelación y estados pendientes/fallidos; no fabricar traslado o llegada.
5. Conectar media, avances, semanas, tareas, custodia y cierre; eliminar mocks y navegación de éxito ante errores.
6. Incorporar editor, vista previa, múltiples posts, pantalla pública/app y acciones de compartir. Separar esas acciones de cierre y subida de avances.
7. Implementar entrega aceptada y ofertas cuando el contrato esté definido; conservar responsable actual mientras se resuelven.
8. Integrar eventos y push con refetch, deduplicación, correlación de mensajes y limpieza de sesión.

Cambiar solo la URL del servidor no completa la migración.

## 8. Orden de entrega y aceptación

| Etapa | Entrega demostrable |
|---|---|
| 1. Acordar contrato | Schemas, estados, errores y permisos completos para posts, custodia, ofertas y retornos; inconsistencias de §6.2 resueltas |
| 2. Recorrido principal | Registro → reporte → coordinación → rescate → responsable → avance semanal → cierre, reconstruible tras reinicio |
| 3. Publicación y difusión | Post desde avistamiento o avance → preview → publicación → enlace/imagen → receptor sin app → acción tras registro |
| 4. Recuperación y terceros | Cancelación, doble confirmación, entrega rechazada, adopción fallida, retiro de post y recuperación de desconexión |
| 5. Migración | Datos existentes mapeados, IDs y URLs preservados, frontend integrado y sin escrituras mezcladas para el mismo caso |

La difusión es parte de la entrega requerida: no queda como complemento opcional de historias para un futuro indefinido.

### 8.1 Escenarios que deben pasar antes de producción

- [ ] Dos cuentas y dos casos mantienen separados participantes, conversaciones, borradores y permisos.
- [ ] Repetir creación, rescate, avance o post tras timeout genera un solo recurso y sus efectos una sola vez.
- [ ] Un caso ya en rescate o rescatado no retrocede al abrir o completar su pantalla.
- [ ] Cancelar uno de dos rescatistas conserva al otro y el estado correcto.
- [ ] Una entrega propuesta no quita responsabilidad al cuidador actual; rechazo y aceptación concurrentes se resuelven de forma consistente.
- [ ] La frontera exacta de siete días, el avance tardío y una semana vacía producen los mismos resultados en servidor y UI.
- [ ] Un seguidor o visitante no obtiene datos privados mediante REST, socket, media, preview o post derivado.
- [ ] Se publican varios posts del mismo caso, incluido uno antes del rescate, sin cerrar ni cambiar su estado.
- [ ] Un avance privado puede originar un post sin publicar el original ni adjuntos no seleccionados.
- [ ] Compartir enlace e imagen funciona en Android e iOS; cancelar o fallar mantiene el post y ofrece reintento.
- [ ] El enlace funciona sin app, permite ver el estado actual y vuelve al caso correcto después de registro.
- [ ] Un post retirado, uno antiguo tras adopción y un caso resuelto muestran mensajes y acciones compatibles.
- [ ] Publicar resultado después del cierre no reabre el expediente.
- [ ] Cerrar con un bloqueo real falla sin mutaciones parciales; falla de upload conserva borrador y no muestra éxito.
- [ ] Reiniciar backend o perder socket no pierde trabajos confirmados; REST permite reconstruir el estado.

La aceptación requiere pruebas de integración sobre rutas y autorización reales, más validación de compartir y enlaces en dispositivos. Un servidor de prueba que replica respuestas o una revisión de tipos por sí solos no acreditan estos recorridos.
