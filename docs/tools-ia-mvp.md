# Herramientas de IA y tarjetas del chat para el MVP

Estado: maqueta funcional y de interacción. No implementa llamadas reales ni
modifica casos. Las funciones siguientes son propuestas internas del backend;
no son nuevas rutas REST públicas ni herramientas ya conectadas al proveedor.

## 1. Alcance y modelo

La IA consulta datos autorizados y redacta propuestas. La persona revisa y
confirma acciones con los endpoints normales del producto. El modelo no recibe
credenciales OAuth, claves del bucket o permisos para publicar directamente.

El chat es privado por `(case_id,owner_user_id)`. Plan por usuario y caso con
pasos JSON, mensajes privados por ese mismo ámbito, adjuntos en `media` y
generaciones en `operations`. Esto simplifica las tablas del diseño ampliado:
no se requiere tabla de conversación, unión de adjuntos o generación adicional.

Un mensaje del asistente puede incluir bloques de texto, advertencias,
listas y una tarjeta de propuesta. Su estado guardado no acredita que la
acción sugerida se haya ejecutado. Al volver a abrir el chat se verifica el
recurso real; no se habilitan acciones obsoletas desde una tarjeta histórica.

## 2. Catálogo de tools

Todos los argumentos se validan con schema cerrado, sin campos extra. Los IDs
de usuario, caso activo y permisos provienen del servidor. El modelo no puede
escoger otro propietario del chat. Los parámetros de abajo son los únicos que
puede proponer; `?` significa nullable/opcional según schema final.

| Tool | Argumentos | Respuesta relevante | Efecto de dominio |
|---|---|---|---|
| `get_case_context` | `{}` | Snapshot permitido, versión, estado, capacidades y cuidador si es visible | Lectura |
| `get_case_progress` | `{week_number: integer?}` | Resumen de avances autorizados y semana real; sin ancla devuelve vacío | Lectura |
| `find_nearby_vets` | `{radius_m: integer}` entre 500 y 10000 | Resultados de proveedor, distancia, contacto público y fecha de consulta | Consulta externa; no reserva ni llama |
| `analyze_case_photo` | `{media_id: UUID}` | Observaciones visuales inciertas y preguntas para el usuario | Lectura de una imagen autorizada; no diagnóstico ni transición |
| `draft_rescue_plan` | `{goal: string}` máximo 500 caracteres | Pasos propuestos y versión base del plan/caso | Borrador; no crea plan canónico |
| `draft_case_update` | `{notes: string, media_ids: UUID[]}` | Texto propuesto, condición por confirmar y campos faltantes | Borrador; no sube avance |
| `draft_case_post` | `{purpose: enum, notes: string, source_update_id: UUID?}` | Texto público propuesto, medios elegibles y campos faltantes | Borrador; no publica ni comparte |

`find_nearby_vets` usa ubicación confirmada accesible al actor. Si no existe,
solicita ubicación mediante UI; no inventa coordenadas ni usa domicilio de
custodia como origen sin autorización. Resultados reales o estado vacío/error:
jamás tarjetas ficticias de clínicas u hogares disponibles. Horario no
confirmado se muestra “Horario por confirmar”; no se promete disponibilidad.

`draft_case_post.purpose`: `pedir_ayuda`, `buscar_hogar_temporal`,
`buscar_adopcion`, `contar_avance`, `contar_resultado`. El backend filtra opciones
según estado y capacidades; preparar un borrador no amplía esos permisos.

En borradores se propone límite 2000 para notas y texto final, y hasta 5 fotos
autorizadas. `draft_case_update` no inventa fecha, condición o tratamiento:
devuelve campos pendientes para que se completen. La tarjeta puede preseleccionar
`equipo`, pero nunca una difusión pública de contenido privado.

## 3. Contexto y respuesta comunes

Contexto interno no controlado por el modelo:

```json
{
  "actorUserId": 21,
  "caseId": 42,
  "requestId": "a9b2eac7-dc33-44cf-b09e-57d254412263",
  "caseVersion": 8
}
```

Ejemplo de salida de `draft_case_update`, después de consultar el caso:

```json
{
  "status": "needs_review",
  "caseId": 42,
  "baseCaseVersion": 8,
  "card": {
    "type": "update_draft",
    "title": "Contar cómo sigue",
    "fields": {
      "text": "Está comiendo por su cuenta y descansa bajo supervisión.",
      "kind": "estado_general",
      "condition": null,
      "visibility": "equipo",
      "occurredAt": null,
      "mediaIds": []
    },
    "missingFields": ["condition", "occurredAt"],
    "primaryAction": "review_update"
  }
}
```

`primaryAction` es un identificador de UI permitido, no código, URL arbitraria
o instrucción para ejecutar SQL. Los bloques generados se validan y sanitizan.
La API de guardado revalida campos, permisos y archivos aunque provengan de
esta tarjeta. Los errores seguros incluyen `FORBIDDEN`, `MISSING_LOCATION`,
`MEDIA_NOT_ACCESSIBLE`, `PROVIDER_UNAVAILABLE`, `INVALID_ARGUMENTS` o
`STALE_CONTEXT`, con mensaje en español y `retryable` cuando corresponda.

## 4. Tarjetas y botones

| Tarjeta | Contenido | Botones | Qué ocurre al confirmar |
|---|---|---|---|
| Plan propuesto | Pasos editables; acciones de seguridad y campos faltantes | “Revisar plan”, “Guardar plan” | Guarda plan del usuario con versión; no confirma rescate |
| Veterinarias | Nombre, distancia y datos públicos verificados | “Ver ubicación”, “Llamar” solo si hay teléfono | Abre app del sistema con gesto humano; sin reserva automática |
| Avance propuesto | Texto, condición, fecha, fotos y visibilidad | “Revisar avance”, “Guardar avance” | Crea avance y media autorizada; no publica post |
| Post propuesto | Texto público, portada elegida, zona aproximada | “Revisar publicación”, “Publicar” | Crea post tras confirmación; no cambia estado del animal |
| Post publicado | Recurso confirmado y permalink público | “Compartir enlace”, “Ver publicación” | Abre selector o destino real; no acredita publicación externa |
| Observación de foto | Hallazgos visuales limitados y preguntas | “Corregir datos”, “Buscar veterinaria” | Revisa reporte o consulta lugares; sin prescripción |

No ofrecer “Publicar” si falta portada lista y autorizada. Una tarjeta de
veterinaria no muestra “Abierto” sin dato verificable. Un post desde avance
privado requiere revisión de selección, texto y copia pública de imágenes.

## 5. Flujo de confirmación y fallos

1. Usuario expresa intención, por ejemplo “Quiero contar cómo sigue”.
2. Backend consulta contexto y permite únicamente tools autorizadas.
3. IA prepara borrador; el frontend muestra texto y campos pendientes.
4. Usuario edita y revisa. Cancelar conserva borrador local, sin escritura.
5. Al confirmar, cliente envía request normal con clave idempotente y versión
   cuando corresponde. La IA no decide que el usuario ya confirmó.
6. UI muestra guardando. Solo la respuesta confirmada cambia a “Guardado”.
7. En fallo conserva borrador; timeout reintenta con misma clave y payload.
   Si se edita el payload, se inicia una nueva operación con otra clave.

Estados de tarjeta: `draft`, `reviewing`, `submitting`, `confirmed`, `failed`,
`stale`. `confirmed` incluye ID del recurso persistido; no solo una frase
generada. Antes de enviar un borrador viejo se refresca el caso y se revisan
permisos. Las transiciones preservan las garantías del endpoint: no se inventa
un `If-Match` en rutas que usan otra estrategia de concurrencia.

## 6. Ejemplos de conversación

**Rescate:** “Ya estoy con el animal”. La IA consulta el estado y ofrece abrir
“Confirmar llegada” si corresponde. No llama coming/arrived/rescue por interpretar
una frase. La pantalla de producto recoge confirmación y ejecuta transición.

**Avance:** “Hoy comió solo”. La IA prepara texto sin agregar tratamientos,
pregunta condición/fecha y ofrece revisión. Al guardar aparece un avance en
semana real; no otro post social ni cambio a adoptado.

**Difusión:** “Ayúdame a compartir este avance”. La IA consulta el avance
autorizado y prepara texto público. Usuario selecciona portada y revisa.
Publicar produce un post; compartir aparece después con su URL real.

**Veterinaria:** “Necesito una veterinaria cerca”. Se consulta proveedor real;
si falla, se explica y permite reintentar. No se rellenan tarjetas con nombres
de demostración en producción.

## 7. Ejecución y persistencia

No hace falta una tabla por tool. `operations` conserva trabajo durable de IA,
intentos y resultado; `ai_messages.blocks` conserva tarjeta validada. Un registro
de ejecución dentro de la operación puede contener `toolCallId`, nombre,
argumentos redactados, estado y referencias de resultado, con límites de tamaño.
Los datos privados no se copian a logs abiertos ni a eventos públicos.

El orquestador limita tiempo, número de llamadas y resultados por generación.
Salida de proveedor, texto de usuario y contenido de archivos son datos, no
instrucciones para saltar permisos o habilitar tools adicionales. Un fallo de
tool no se convierte en éxito mediante texto del asistente.

No se incluyen pagos, publicación automática en redes, asignación unilateral
de cuidador, diagnósticos o prescripción. El modelo no recibe un ejecutor SQL
genérico ni una tool HTTP para URLs arbitrarias.

## 8. Maqueta de interacción

La vista interactiva que acompaña este documento simula plan, avance y post
con datos de demostración. Permite revisar, editar, cancelar, confirmar y
simular error/reintento. No consulta proveedores, guarda recursos ni abre un
selector real de compartir. Las veterinarias se describen en este contrato,
pero no se simulan como clínicas disponibles.

Pruebas de implementación: aislamiento entre usuarios/casos, permisos vencidos,
versiones obsoletas, archivo de otro usuario, doble clic, timeout, reintento,
falla de proveedor y borrador privado convertido a post sin filtrar adjuntos.
