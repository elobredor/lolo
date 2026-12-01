# Endpoints futuros de Lolo fuera del MVP

Fecha: 24 de noviembre de 2026. Base prevista: `/api/v2` mientras los cambios
sean compatibles; un cambio incompatible requiere versión nueva o migración.
Estado: catálogo de expansión, sin compromiso de implementación o proveedor.

El alcance del lanzamiento está en [endpoints MVP](endpoints-mvp.md). Las rutas
de este archivo no se habilitan ni se muestran en UI hasta implementar datos,
autorización, efectos y pruebas del módulo correspondiente. No hacen falta
todas estas rutas para publicar un caso y registrar avances.

## 1. Organizaciones

| Método y ruta propuesta | Función |
|---|---|
| `POST /organizations` | Solicitar registro de fundación, refugio o clínica |
| `GET /organizations/:organizationId` | Perfil público y datos permitidos |
| `PATCH /organizations/:organizationId` | Editar perfil con permisos y versión |
| `GET /organizations/:organizationId/members` | Miembros visibles para administradores autorizados |
| `POST /organizations/:organizationId/invitations` | Invitar usuario a colaborar |
| `POST /organization-invitations/:invitationId/accept` | Aceptar membresía propia |
| `POST /organization-invitations/:invitationId/reject` | Rechazar invitación |
| `DELETE /organizations/:organizationId/members/:userId` | Revocar membresía sin borrar actividad histórica |

Requiere organizaciones, membresías, invitaciones con vencimiento, roles y
verificación. No publicar lista privada de miembros ni permitir representación
de una clínica únicamente porque el usuario escribió su nombre.

## 2. Ofertas y entrega formal de custodia

| Método y ruta propuesta | Función |
|---|---|
| `POST /cases/:caseId/offers` | Ofrecer transporte, hogar, adopción o insumos |
| `GET /cases/:caseId/offers` | Ver ofertas propias o del equipo autorizado |
| `POST /cases/:caseId/offers/:offerId/accept` | Aceptar oferta, sin acreditar entrega del animal |
| `POST /cases/:caseId/offers/:offerId/reject` | Rechazar con mensaje permitido |
| `DELETE /cases/:caseId/offers/:offerId` | Cancelar oferta propia pendiente |
| `POST /cases/:caseId/custody-handoffs` | Proponer entrega a usuario u organización |
| `GET /cases/:caseId/custody-handoffs` | Historial autorizado de propuestas |
| `POST /cases/:caseId/custody-handoffs/:handoffId/accept` | Receptor acepta; cambia custodia en transacción |
| `POST /cases/:caseId/custody-handoffs/:handoffId/reject` | Receptor rechaza sin desplazar al responsable vigente |
| `DELETE /cases/:caseId/custody-handoffs/:handoffId` | Cancela propuesta si sigue pendiente |
| `GET /cases/:caseId/custodies` | Consultar historial de cuidado con privacidad |

Requiere ofertas, propuestas, custodia vigente única, responsables de
organización, vencimiento y control de versiones. Antes de habilitarlo se
define migración desde `current_caregiver_id`. El nuevo flujo sustituye la
transferencia MVP limitada; no mantiene dos fuentes de responsabilidad.

## 3. Adopciones y atención veterinaria estructuradas

| Método y ruta propuesta | Función |
|---|---|
| `GET /cases/:caseId/adoptions` | Historial autorizado de adopciones |
| `POST /cases/:caseId/adoptions` | Crear expediente verificado y coordinar adopción/custodia |
| `POST /cases/:caseId/adoptions/:adoptionId/end` | Registrar adopción fallida o terminada y continuidad de cuidado |
| `GET /cases/:caseId/vet-visits` | Historial autorizado de atenciones |
| `POST /cases/:caseId/vet-visits` | Registrar visita y evidencia con fuente identificada |
| `PATCH /cases/:caseId/vet-visits/:visitId` | Corregir registro con versión y auditoría |

La creación estructurada reemplaza o adapta `/adopted` del MVP; no crea otra
transición independiente que pueda contradecirla. Debe especificar evidencia,
identidad del adoptante, acceso de terceros y límites de atribución profesional.

## 4. Ubicaciones e historial ampliado

| Método y ruta propuesta | Función |
|---|---|
| `GET /cases/:caseId/locations` | Historial autorizado de puntos confirmados |
| `POST /cases/:caseId/locations` | Registrar ubicación operativa con autor y motivo |
| `POST /cases/:caseId/custodies/:custodyId/locations` | Dirección de cuidado privada separada del avistamiento |
| `GET /geo/reverse` | Geocodificación explícita para formularios |
| `GET /geo/vets` | Búsqueda pública controlada si hay consumidores fuera del asistente |

Las tools IA pueden consultar un servicio interno de lugares sin esperar estas
rutas públicas. Geocodificar no confirma ubicación y no expone hogares temporales.

## 5. Tareas recordatorios push y actividad

| Método y ruta propuesta | Función |
|---|---|
| `GET /cases/:caseId/tasks` | Pendientes del equipo |
| `POST /cases/:caseId/tasks` | Crear tarea con responsable y vencimiento |
| `PATCH /cases/:caseId/tasks/:taskId` | Reasignar, completar o cancelar con versión |
| `GET /users/me/activity` | Actividad privada persistida |
| `PUT /users/me/activity/read` | Marcar lectura propia sin alterar mensajes de equipo |
| `PATCH /users/me/cases/:caseId/preferences` | Preferencia de aviso y archivo personal |
| `POST /devices/push-tokens` | Registrar instalación y token de entrega |
| `DELETE /devices/push-tokens/:installationId` | Desactivar instalación al salir |

Requiere tareas, deduplicación, scheduler, actividad, dispositivos y entregas
durables. La bandeja MVP ya existe; se amplía con `attention` y `nextAction`
cuando esos campos tengan datos reales. No hay endpoint público “enviar todos
los recordatorios”; ese trabajo es interno y recuperable.

## 6. Coordinación entre participantes

| Método y ruta propuesta | Función |
|---|---|
| `GET /cases/:caseId/coordination/messages` | Leer mensajes del equipo por cursor |
| `POST /cases/:caseId/coordination/messages` | Enviar mensaje grupal con `clientMessageId` e idempotencia |
| `PATCH /cases/:caseId/coordination/messages/:messageId` | Editar texto propio dentro de la política aprobada |
| `DELETE /cases/:caseId/coordination/messages/:messageId` | Retirar mensaje autorizado |
| `PUT /cases/:caseId/coordination/read` | Avanzar cursor de lectura propio |

Por defecto se aplaza en el MVP simplificado. Si se necesita para rescatar
en equipo durante lanzamiento, promoverlo como módulo completo a endpoints
MVP; no sustituirlo por comentarios públicos o por el chat privado de IA.

## 7. Publicaciones y comunidad ampliadas

| Método y ruta propuesta | Función |
|---|---|
| `POST /posts/:postId/share-assets` | Preparar tarjeta gráfica por versión del post; operación recuperable |
| `GET /posts/:postId/share-assets` | Variantes públicas listas para compartir |
| `GET /posts/:postId/revisions` | Historial editorial para autor/moderación, no bypass del retiro |
| `POST /posts/:postId/comments/:commentId/replies` | Respuesta anidada con reglas de profundidad |
| `PUT /posts/:postId/reactions/me` | Reacción con varios tipos si reemplaza el like binario |
| `DELETE /posts/:postId/reactions/me` | Quitar esa reacción |
| `POST /posts/:postId/reports` | Reportar publicación |
| `POST /posts/:postId/comments/:commentId/reports` | Reportar comentario |
| `PUT /users/me/blocks/:userId` | Bloquear interacción de otro usuario |
| `DELETE /users/me/blocks/:userId` | Retirar bloqueo |

Compartir enlace ya está en MVP y no depende del módulo gráfico. Reacciones
múltiples deben migrar el like, sin dos conteos competidores. Reportes y
bloqueos requieren política de visibilidad, protección de reportantes y
herramientas operativas de revisión antes de activarse.

## 8. Autenticación ampliada

| Método y ruta propuesta | Función |
|---|---|
| `GET /users/me/identities` | Métodos externos vinculados |
| `POST /users/me/identities/:provider/link` | Iniciar vínculo con sesión reciente y prueba de la nueva identidad |
| `DELETE /users/me/identities/:identityId` | Desvincular sin dejar la cuenta sin acceso |
| `GET /users/me/sessions` | Sesiones/dispositivos de acceso propios |
| `DELETE /users/me/sessions/:sessionId` | Revocar una sesión remota |

Si auth es administrada, reutilizar sus flujos. No agregar contraseñas como
consecuencia de ampliar identidades. Nunca unir cuentas solo por email igual.

## 9. Uploads y herramientas IA avanzadas

| Método y ruta propuesta | Función |
|---|---|
| `POST /cases/:caseId/media/uploads` | Autorizar upload directo al bucket con clave y restricciones |
| `POST /cases/:caseId/media/uploads/:uploadId/complete` | Verificar objeto recibido y confirmar metadata |
| `DELETE /media/uploads/:uploadId` | Cancelar carga pendiente y limpiar provisional |
| `POST /operations/:operationId/retry` | Solicitar nuevo intento autorizado y deduplicado de una operación terminal |
| `POST /operations/:operationId/cancel` | Cancelar cuando tipo y proveedor permitan hacerlo |

El upload directo necesita comprobación del objeto real: completar no basta
para confiar en MIME o tamaño declarados. Varias conversaciones por usuario,
regeneración de respuestas, memoria persistente y ejecución de acciones por IA
exigen contrato aparte; no se habilitan con una tool HTTP genérica.

## 10. Pagos fuera del roadmap comprometido

Pagos están excluidos del MVP por decisión del producto. Estas rutas solo se
consideran si se decide reincorporar donaciones; no son trabajo pendiente del
lanzamiento ni obligan a crear sus tablas ahora.

| Método y ruta tentativa | Función eventual |
|---|---|
| `GET /cases/:caseId/donation-campaign` | Campaña visible |
| `POST /donation-campaigns/:campaignId/checkout-sessions` | Iniciar pago mediante proveedor |
| `POST /webhooks/payments/:provider` | Recibir evento firmado de pago, idempotente y durable |

Proveedor, beneficiario, moneda, reembolsos y conciliación por definir. El
cliente nunca confirma pago con un redirect. Webhooks son integraciones entre
servicios y no sustituyen API, permisos o eventos hacia la app.

## 11. Regla para promover un módulo al MVP

Antes de mover rutas al archivo de lanzamiento, acordar interacción visible,
schemas, permisos, cambios DB, idempotencia, concurrencia, recuperación,
privacidad y pruebas con datos reales. Añadir un nombre de ruta no significa
que exista su flujo. Rutas administrativas y callbacks de proveedores tendrán
un contrato operativo separado y no se expondrán como acciones de usuario.
