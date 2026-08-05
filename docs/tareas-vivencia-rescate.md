# Tareas · vivencia del rescate

> **Fecha:** 2026-07-30
> **Origen:** [`hallazgos-campo-rescate.md`](hallazgos-campo-rescate.md) — sesión de campo con dos usuarios y backend real.
> **Qué es:** las mismas correcciones, en formato de task autocontenida para pasarle a Cursor. Cada bloque incluye los archivos de contexto, el cambio y el criterio de done.
> **Convención:** copia la sección completa, incluyendo los archivos de contexto. Mismo formato que [`estoes.md`](estoes.md) y [`cursor-tasks-chat-rescue.md`](cursor-tasks-chat-rescue.md).

**Leyenda de dependencia**

| Símbolo | Significado |
|---|---|
| 🟩 | se puede hacer hoy, sin backend nuevo |
| 🟨 | necesita un campo o endpoint que ya está especificado en `backend-contract-v2.md` |
| 🟥 | necesita una decisión de producto todavía abierta |

## Orden recomendado

```text
Set 1 (🟩)  T1 · T2 · T4 · T5 · T6             continuidad y correcciones locales
Set 2 (🟨)  T3 · T7 · T8                        presencia y participación visible
Set 3 (🟨)  T9 · T10                            coordinación y avisos
Set 4 (🟨)  T11 · T12                           conversación y contenido estructurado
```

---

## T1 · Completar el plan confirma el rescate en el servidor 🟩

**Hallazgo:** H9. **Prioridad:** bloqueante.

**Contexto para Cursor:**
- `src/app/(main)/case/[id]/rescue.tsx`
- `src/services/api/cases.ts`
- `src/store/slices/casesSlice.ts`

**Problema:** `casesApi.markRescued` existe (`cases.ts:38-40`) y no lo llama
nadie. `handleAdvance` (`rescue.tsx:340-347`) solo despacha `advanceStep` y
actualiza el paso del plan, así que el caso se queda en `en_rescate` para
siempre: sin evento en la línea de tiempo, sin `case:statusChanged` y con
`comingCount` congelado.

### Paso 1 — confirmar `rescatado` cuando el plan se completa

En `rescue.tsx`, junto al cálculo de `rescueComplete`:

```ts
const [completingRescue, setCompletingRescue] = useState(false);
const [rescueCompletionError, setRescueCompletionError] =
  useState<string | null>(null);
const rescueCompletedRef = useRef(false);

useEffect(() => {
  if (!rescueComplete || !id || rescueCompletedRef.current) return;
  rescueCompletedRef.current = true;
  setCompletingRescue(true);
  setRescueCompletionError(null);
  (async () => {
    try {
      const transition = await casesApi.markRescued(id);
      dispatch(upsertCase(transition.case));
    } catch (e) {
      rescueCompletedRef.current = false; // permitir reintento
      setRescueCompletionError(
        e instanceof Error ? e.message : 'No se pudo completar el rescate',
      );
    } finally {
      setCompletingRescue(false);
    }
  })();
}, [rescueComplete, id, dispatch]);
```

### Paso 2 — no fingir éxito

El hero de “rescate completo” solo se muestra cuando el caso del store ya está
en `rescatado`. Mientras `completingRescue` sea `true`, indicador de progreso;
si `rescueCompletionError` no es `null`, mensaje con botón **Reintentar** que
vuelve a disparar el efecto.

### Paso 3 — no navegar a evolución automáticamente

`goToEvolution` (`rescue.tsx:380-383`) pasa a ser una acción opcional: “Contar
cómo sigue”. El destino por defecto al terminar es el detalle del caso.

Esta acción termina la emergencia en calle, no cierra el caso longitudinal. No
debe usar nombres `closing`, `closed` o `closeError`, reservados para
`POST /cases/:id/close`.

**✅ Done cuando**
- `GET /cases/:id` devuelve `status: "rescatado"` después de completar el plan.
- La línea de tiempo suma el evento sin recargar a mano.
- Un fallo de red deja el paso pendiente y reintentable, nunca “listo” en falso.

---

## T2 · Un solo formateador de tiempo relativo 🟩

**Hallazgo:** H4.1.

**Contexto para Cursor:**
- `src/services/api/adapters/caseAdapter.ts`
- `src/features/map/components/MapSelectedCard.tsx`
- `src/app/(main)/case/[id]/index.tsx`

**Problema:** `relativeTime` devuelve `'ahora'` (`caseAdapter.ts:9-17`) y la
tarjeta antepone “hace” siempre (`MapSelectedCard.tsx:45`): se lee
**“hace ahora”**.

### Paso 1 — `src/utils/formatAgo.ts`

```ts
/** Frase completa y lista para pintar: no concatenar nada delante. */
export function formatAgo(iso: string): string {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (m < 1)  return 'ahora mismo';
  if (m < 60) return `hace ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'hace 1 día' : `hace ${d} días`;
}
```

### Paso 2 — usarlo en el adaptador y quitar el prefijo de las vistas

`caseAdapter` expone `ago: formatAgo(raw.createdAt)` y `t: formatAgo(ev.createdAt)`.
En `MapSelectedCard.tsx:45`, `hace {caseItem.ago}` pasa a `{caseItem.ago}`. Lo
mismo en la línea de tiempo del detalle.

**✅ Done cuando**
- No existe ninguna cadena “hace ahora” en la app.
- Mapa, detalle y línea de tiempo usan el mismo helper.

---

## T3 · El autor no se cuenta a sí mismo como observador 🟨

**Hallazgo:** H4.4.

**Contexto para Cursor:**
- `src/app/(main)/case/[id]/index.tsx`

**Problema:** la tarjeta dice `1 personas de la zona están viendo este caso` en
el caso propio (`index.tsx:357-373`): plural fijo y sin descontar al usuario,
que se cuenta solo al emitir `case:join` (`index.tsx:170-193`).

### Paso 1 — consumir presencia personalizada

```ts
const otherCount =
  livePresence?.otherViewersCount ??
  caseItem.presence?.otherViewersCount ??
  0;
const viewersText = otherCount === 1 ? '1 persona' : `${otherCount} personas`;
```

El contrato ideal envía `otherViewersCount` y excluye todas las conexiones del
destinatario. Restar `1` en el cliente solo sirve como parche temporal y falla
si el usuario tiene dos dispositivos, dos pestañas o aún no entró al room.

### Paso 2 — condicionar y adaptar el texto

Renderizar la tarjeta solo con `otherCount > 0`. Para el autor:
`${viewersText} de la zona están viendo tu reporte`. Para el resto:
`${viewersText} de la zona están viendo este caso`. Los avatares apilados usan
`otherCount`, no `rawCount`.

**✅ Done cuando**
- Con un solo espectador (yo), la tarjeta no aparece.
- Nunca se lee “1 personas”.

---

## T4 · Los contadores bajan a cero 🟩

**Hallazgos:** H4.5, H4.6.

**Contexto para Cursor:**
- `src/utils/mergeRescueCase.ts`
- `src/app/(main)/case/[id]/index.tsx`

**Problema:** `mergeRescueCase` conserva el `coming` anterior cuando la respuesta
nueva llega vacía (`mergeRescueCase.ts:13-19`), así que una cancelación nunca se
refleja. Y `{person.mode} · llega en` se pinta sin ETA (`index.tsx:395-399`),
dejando la frase colgada.

### Paso 1 — distinguir ausente de vacío

```ts
// ANTES: incoming.coming.length > 0 ? incoming.coming : existing.coming
// DESPUÉS:
coming: incoming.coming ?? existing.coming,
comingCount: incoming.coming ? incoming.coming.length : existing.comingCount,
```

Un arreglo vacío es un dato válido; solo `undefined` justifica conservar el
valor previo. Mismo criterio para `timeline` y `viewers`.

### Paso 2 — ETA condicional

```tsx
<Text style={styles.comingEta}>
  {person.mode || 'a pie'}
  {person.eta ? <Text style={styles.comingEtaBold}>{` · llega en ${person.eta}`}</Text> : null}
</Text>
```

**✅ Done cuando**
- Al cancelar la única participación, la tarjeta desaparece.
- Sin ETA se lee solo `a pie`.

---

## T5 · Publicar confirma, no alarma 🟩

**Hallazgo:** H4.3.

**Contexto para Cursor:**
- `src/components/ui/SignalBeam.tsx`
- `src/app/(main)/report.tsx`

**Problema:** el haz de publicación usa `tokens.color.danger` (`#E84545`) en una
franja vertical de 120 px (`SignalBeam.tsx:48-59`), activado en `onSubmit`
(`report.tsx:311`). Se lee como error de sistema, no como envío exitoso.

### Cambio

Gradiente en `tokens.color.primary` → `tokens.color.accent`, ancho completo con
opacidad máxima 0.35, duración 400 ms, anclado al botón. Al recibir la respuesta,
transición corta a la tarjeta del caso creado antes de `router.replace`.

**✅ Done cuando**
- No aparece ninguna franja roja durante la publicación.
- El usuario ve confirmación explícita del caso creado.

---

## T6 · La dirección del caso deja de bailar 🟩

**Hallazgo:** H6.

**Contexto para Cursor:**
- `src/hooks/useLocation.ts`
- `src/app/(main)/camera.tsx`
- `src/app/(main)/case/[id]/index.tsx`

**Problema:** `watchPositionAsync` dispara un `reverseGeocodeAsync` cada 5 metros
(`useLocation.ts:75-84`) y cada respuesta sobrescribe `address` sin control de
orden: una respuesta lenta pisa a una más nueva y la calle salta.

### Paso 1 — descartar respuestas fuera de orden

```ts
const reqRef = useRef(0);

const resolveAddress = useCallback(async (lat: number, lng: number) => {
  const reqId = ++reqRef.current;
  const a = await reverseGeocode(lat, lng);
  if (reqId !== reqRef.current || !a) return;   // llegó tarde
  setState(s => ({ ...s, address: a }));
}, [reverseGeocode]);
```

### Paso 2 — no geocodificar en cada tick

El watcher solo actualiza `coords`. `address` se resuelve al montar y cuando el
desplazamiento acumulado supera 75 m. Exponer también `accuracy`.

### Paso 3 — el detalle no recalcula

El detalle muestra `caseItem.location` del servidor; la distancia se calcula
localmente desde `userCoords`. Si `accuracy > 50`, agregar “ubicación
aproximada”.

**✅ Done cuando**
- La dirección del caso no cambia sola mientras se mira el detalle.
- Moverse actualiza la distancia, no la calle.

---

## T7 · Barra persistente de rescate activo 🟨

**Hallazgo:** H8. **Depende de:** `GET /users/me/cases` (§5.15) para el arranque;
funciona en degradado con el store.

**Contexto para Cursor:**
- `src/app/(main)/_layout.tsx`
- `src/store/slices/casesSlice.ts`
- `src/app/(main)/case/[id]/index.tsx`

**Problema:** el compromiso vive como `useState` de una pantalla
(`index.tsx:136-139`). Al salir al mapa no queda rastro de que hay un rescate en
curso.

### Paso 1 — selector derivado

```ts
export const selectActiveRescues = (userId?: string | number) =>
  createSelector(selectItems, (items) =>
    !userId ? [] : items.filter(
      (c) =>
        (c.status === 'en_camino' || c.status === 'en_rescate') &&
        c.coming.some((p) => String(p.userId) === String(userId)),
    ),
  );
```

### Paso 2 — `src/components/ui/ActiveRescueBar.tsx`

Foto del animal, nombre, estado, distancia y tiempo transcurrido. Toque → detalle
del caso. Montada en `(main)/_layout.tsx`, por encima del contenido y por debajo
de los modales. Con más de un caso, apilar y mostrar el más urgente con un
contador `+N`.

### Paso 3 — salir del estado

CTA **“Ya no puedo ir”** en el detalle → `DELETE /cases/:id/coming` (§5.8) →
refetch → la barra desaparece.

**✅ Done cuando**
- Con un rescate activo, la barra se ve en mapa, bandeja y actividad.
- Cerrar y reabrir la app la conserva.
- Cancelar o completar el rescate la retira.

No se agrega MMKV únicamente para esta barra. En arranque, la autoridad es
`GET /users/me/cases`; mientras carga puede mostrarse la última proyección en el
storage persistente que ya use la app, marcada como no confirmada.

---

## T8 · Mis casos y Actividad 🟨

**Hallazgo:** H2. **Depende de:** §5.15–§5.19 y registro de token de dispositivo.

**Contexto para Cursor:**
- `src/app/(main)/_layout.tsx`
- `src/app/(main)/home.tsx`
- `src/services/api/` (nuevo `userCases.ts`)

### Paso 1 — navegación de cuatro entradas

`Mapa · Mis casos · Actividad · Perfil`. El mapa deja de ser la única puerta.

### Paso 2 — `my-cases.tsx`

Consume `GET /users/me/cases?bucket=requiere_accion,activo,siguiendo,cerrado`.
Renderiza los buckets **en el orden recibido**; el cliente no reordena ni
recalcula `attention`. Cada tarjeta muestra `nextAction.label`,
`unreadCoordinationCount` y `lastActivityAt`.

### Paso 3 — `activity.tsx`

Consume `GET /users/me/activity`; feed agregado de hechos relevantes, agrupado
por caso y por día, con estado leído/no leído. `PUT /users/me/activity/read`
marca la actividad, pero no sustituye el cursor de lectura del grupo.

### Paso 4 — push

Registro del token al iniciar sesión, handler con deep link a
`/(main)/case/[id]`, limpieza en `logout`. Respetar `notificationMode` (§5.16).

**✅ Done cuando**
- Un caso donde participé sigue accesible aunque esté a 50 km.
- Una push abre el caso correcto con la app cerrada.
- El orden de la UI es el del servidor.

---

## T9 · Avisos en vivo fuera de la pantalla del caso 🟨

**Hallazgo:** H7. **Depende de:** `/users/me/activity` y eventos `user:*`
(§5.18, §9.4).

**Contexto para Cursor:**
- `src/realtime/useSocket.ts`
- `src/features/case/useCaseDetail.ts`
- `src/app/(main)/_layout.tsx`

**Problema:** `case:newComing` y `case:viewersCount` solo tienen suscriptores
dentro del detalle (`index.tsx:170-193`, `useCaseDetail.ts:60-80`). Al salir,
`case:leave` corta y el usuario no se entera de nada.

### Paso 1 — room privado del usuario

Al autenticar el socket, el servidor une la conexión a `user:{userId}` y emite
`user:activityAdded` y `user:caseInboxChanged`. El cliente no hace `case:join`
de todos los casos: eso inflaría “personas viendo” y convertiría una suscripción
de avisos en presencia falsa. `case:join` solo ocurre al abrir el detalle.

### Paso 2 — cola de avisos in-app

Slice `notices`: `user:activityAdded` produce un aviso con `activity.id`,
`caseId`, foto y texto (`Alguien más va en camino al caso`). Banner de 4
segundos que abre la ruta canónica al tocarlo, montado en
`(main)/_layout.tsx`.

### Paso 3 — deduplicar

Deduplicar por `activity.id`. Cuando la actividad referencia `eventSeq`, aplicar
las reglas de `seq`; si hay hueco, pedir `GET /cases/:id/events?afterSeq=`.

**✅ Done cuando**
- Estando en el mapa me entero de que alguien más va a mi caso.
- Reconectar no duplica ni pierde avisos.

---

## T10 · Grupo del caso y rol espectador 🟨

**Hallazgos:** H3, H7. **Depende de:** §8.6, rol `seguidor` (§3.5), `capabilities` (§3.9).

**Contexto para Cursor:**
- `src/app/(main)/case/[id]/index.tsx`
- `src/app/(main)/chat.tsx`
- `src/services/api/` (nuevo `coordination.ts`)

### Paso 1 — separar los dos chats

En el detalle, dos accesos distintos y rotulados: **“Hablar con Lolo”**
(asistente privado, ya existente) y **“Grupo del caso · N”** (coordinación).
Ningún mensaje del grupo se envía al modelo.

### Paso 2 — `case/[id]/coordination.tsx`

`GET/POST /cases/:id/coordination/messages` con `clientMessageId` e
`Idempotency-Key`, upsert por `message.id` al recibir
`case:coordinationMessage`, y `PUT /read` con `lastReadMessageId` para el
contador de no leídos.

### Paso 3 — seguir sin comprometerse

CTA secundario **“Seguir el caso”** → `PUT /cases/:id/follow`. No altera
`comingCount`. El detalle en modo espectador oculta las acciones del plan y
deriva todos los botones de `capabilities`, no del `status`.

### Paso 4 — casos en vivo desde el mapa

El chip “N en rescate” (`MapLegendChips.tsx:33-36`) pasa a ser accionable y abre
una hoja con los casos `en_camino` / `en_rescate` ordenados por cercanía. El pin
cambia de aspecto por estado, sin depender de `comingCount`
(`MapSelectedCard.tsx:52-66`).

**✅ Done cuando**
- El grupo existe y sus mensajes no llegan al modelo.
- Seguir un caso no me cuenta como rescatista.
- Tocar “N en rescate” lista esos casos y permite abrirlos.

---

## T11 · El chat se lee como conversación 🟨

**Hallazgo:** H5. **Depende de:** `blocks[]` y adjuntos privados de §8.2–§8.3.

**Contexto para Cursor:**
- `src/app/(main)/chat.tsx`
- `src/realtime/useAiChat.ts`
- `src/components/ui/ChatInputDock.tsx`

**Problema:** el primer mensaje llega con el andamiaje del prompt visible
(`1. Saludo:` / `2. Tips:` / `3. Cierre:`), la lista invertida deja la burbuja
pegada al fondo con la pantalla vacía arriba (`chat.tsx:247-256`), y no hay forma
de adjuntar una foto.

### Paso 1 — estado inicial anclado arriba

Con `messages.length <= 1` y sin streaming, renderizar una vista de bienvenida
—avatar, una línea de contexto del caso, chips de preguntas sugeridas— en lugar
de la `FlatList` invertida.

### Paso 2 — segmentar la respuesta

Renderizar `message.blocks[]` según su tipo (`paragraph`, `list`, `callout`) y
conservar `content` como fallback accesible. El cliente no parte strings ni
busca `1. Saludo`; el servidor valida y persiste la estructura final.

### Paso 3 — adjuntar fotos

Botón de cámara/galería en el dock; subida con `expo-image-picker`, miniatura en
la burbuja del usuario, estado de subida y reintento. Primero
`POST /cases/:id/conversation/attachments`; después envía `attachmentIds[]` en
`ai:chat`. La foto sigue siendo privada y no reutiliza `case_media`.

### Paso 4 — no prometer tarjetas inexistentes

El renderizador muestra una referencia a veterinarias **solo si** `ai:done`
trajo `cards`. No agrega promesas inventadas al texto del asistente.

**✅ Done cuando**
- El primer mensaje nunca contiene “1. Saludo:”, “2. Tips:” ni “3. Cierre:”.
- Abrir el chat muestra contenido desde arriba.
- Puedo enviar una foto y verla en mi burbuja.

---

## T12 · Título propio, no descripción recortada 🟨

**Hallazgo:** H1. **Depende de:** `title` en `POST /ai/analyze-photo` (§8.4).

**Contexto para Cursor:**
- `src/app/(main)/report.tsx`
- `src/services/api/aiPhoto.ts`

**Problema:** el título se fabrica cortando la descripción a 35 caracteres
(`report.tsx:112-121`, aplicado en `report.tsx:250-259`); el corte puede partir
una palabra: “Perro negro de machas blan”.

### Paso 1 — aceptar `title` del backend

```ts
export interface PhotoAnalysis {
  species:     'perro' | 'gato' | 'otro';
  urgency:     'critico' | 'urgente' | 'observacion';
  title?:      string | null;   // nuevo
  description: string;
  tags:        string[];
}
```

### Paso 2 — plantilla local como respaldo

Reemplazar `buildReportTitle` por `buildFallbackTitle(analysis, address)`:
especie + primer tag + referencia de calle. Nunca truncar a mitad de palabra: si
no hay material, `Perro en Calle 42`; si tampoco hay dirección, `Perro`.

### Paso 3 — la edición del usuario gana

Conservar `userEditedName` (`report.tsx:252`): un reanálisis no pisa lo que el
usuario escribió.

**✅ Done cuando**
- Ningún título termina en palabra cortada.
- El título no es prefijo exacto de la descripción.
- Un caso sin IA igual obtiene un título legible.

---

## Tabla maestra de criterios

| Task | Hallazgo | Criterio verificable en dispositivo |
|---|---|---|
| T1 | H9 | el caso queda en `rescatado` y la línea de tiempo suma el evento |
| T2 | H4.1 | no existe “hace ahora” en ninguna pantalla |
| T3 | H4.4 | el autor no se cuenta como observador; nunca “1 personas” |
| T4 | H4.5, H4.6 | los contadores bajan a cero; sin ETA se lee solo el modo |
| T5 | H4.3 | publicar no muestra franja roja |
| T6 | H6 | la calle del caso no cambia sola |
| T7 | H8 | barra de rescate activo visible en toda la app |
| T8 | H2 | mis casos accesibles fuera del radio; push abre el caso |
| T9 | H7 | me entero de un nuevo rescatista sin estar en el caso |
| T10 | H3, H7 | grupo del caso operativo y modo espectador sin acciones |
| T11 | H5 | sin andamiaje del prompt; chat con fotos |
| T12 | H1 | títulos legibles y distintos de la descripción |

## Decisiones tomadas para el refactor

1. **Salida del asistente (T11):** `blocks[]` validado por el servidor y
   `content` como fallback. La app no interpreta el andamiaje del prompt.
2. **Membresía del grupo (T10):** seguir un caso no concede acceso al thread.
   Solo miembros operativos o invitados pueden leer y escribir.
3. **Alcance de push (T8):** menciones, tareas críticas, custodia y transiciones
   importantes son inmediatas; avances comunes respetan preferencia o resumen;
   presencia y reacciones permanecen fuera de push.
4. **Persistencia de rescate (T7):** el servidor es autoridad. Se reutiliza el
   storage existente como arranque degradado; MMKV no es requisito.
5. **Nombre de T1:** completar el rescate y cerrar el caso son operaciones
   distintas y nunca comparten estado ni copy.
