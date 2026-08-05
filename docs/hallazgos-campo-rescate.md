# Hallazgos de campo · sesión del 30 de julio de 2026

> **Fecha de la sesión:** 2026-07-30 · emulador Android (Medium_Phone), backend real, casos #1 y #2 en Soledad/Barranquilla.
> **Qué es:** los nueve hallazgos observados al recorrer el ciclo completo con dos usuarios simultáneos —reportar, ver el caso ajeno, marcar “voy”, chatear con Lolo y terminar el rescate— con la causa raíz en el código, la implementación propuesta y el contrato que cada una necesita.
> **Cómo se hizo:** cada síntoma se reprodujo en el dispositivo y después se ubicó en el código; toda afirmación sobre el comportamiento actual lleva `archivo:línea`. Lo que ya estaba diagnosticado se enlaza en vez de repetirse.
> **Documentos hermanos:** [`flujo-datos.md`](flujo-datos.md) (recorrido y ledger de datos) · [`backend-contract-v2.md`](backend-contract-v2.md) (contrato normativo) · [`backend-architecture.md`](backend-architecture.md) (modelo objetivo) · [`tareas-vivencia-rescate.md`](tareas-vivencia-rescate.md) (las mismas correcciones en formato task para Cursor).
> **Estado de integración:** las decisiones resultantes quedaron consolidadas en [`flujo-datos.md` §L](flujo-datos.md#l--hallazgos-de-campo-aplicados-al-refactor) y en el contrato v2.2; este documento conserva la evidencia de campo.

## Cómo leer cada ficha

```
Observado   qué se vio en el dispositivo, con la captura de referencia
Causa       el defecto en el código, con archivo:línea
Objetivo    qué debería pasar, en términos de producto
Frontend    el cambio concreto en el cliente
Backend     el contrato que hace falta, referido a backend-contract-v2.md
Aceptación  cómo se verifica que quedó
```

## Resumen

| # | Hallazgo | Capa | Severidad | Bloquea |
|---|---|---|---|---|
| H1 | El título del caso es la descripción truncada | frontend + IA | 🟡 calidad | no |
| H2 | No existe forma de ver mis rescates ni las alertas | frontend + backend | 🔴 estructural | sí |
| H3 | Los rescates en vivo no se ven ni se pueden acompañar | frontend + backend | 🔴 producto | sí |
| H4 | Seis defectos visuales concretos | frontend | 🟡 pulido | no |
| H5 | El chat arranca roto, es feo y no acepta fotos | frontend + IA | 🔴 uso diario | sí |
| H6 | La ubicación por calle se desfasa respecto a las coordenadas | frontend | 🟡 confianza | no |
| H7 | Lolo no avisa quién se sumó ni abre el grupo del caso | frontend + backend | 🔴 producto | sí |
| H8 | Nada recuerda que estoy en medio de un rescate | frontend | 🔴 producto | sí |
| H9 | Terminar el rescate no cambia el estado del caso | frontend + backend | 🔴 bloqueante | sí |

Los hallazgos H2, H3, H7 y H8 son la misma carencia vista desde cuatro ángulos:
**el cliente no tiene un concepto de “caso en el que participo”**, solo pantallas
que se visitan. Esto ya estaba anticipado en
[`flujo-datos.md §K`](flujo-datos.md#k--el-caso-como-proceso-longitudinal-no-como-un-asistente-de-seis-pantallas);
este documento aterriza esa sección en cambios ejecutables.

---

# H1 · El título del caso es la descripción truncada

**Observado.** El formulario quedó con:

```text
Título:      Perro negro de machas blan
Descripción: Perro negro de manchas blancas, luce sano, relajado
```

El título no aporta información nueva y además corta una palabra a la mitad.

**Causa.** `POST /ai/analyze-photo` devuelve `species`, `urgency`, `description`
y `tags`, pero **no** un título ([`aiPhoto.ts:10-14`](../src/services/api/aiPhoto.ts#L10-L14),
[contrato v2 §8.4](backend-contract-v2.md#84-post-aianalyze-photo)). El cliente
lo fabrica cortando la descripción a 35 caracteres en
[`report.tsx:112-121`](../src/app/(main)/report.tsx#L112-L121) y lo aplica en
[`report.tsx:250-259`](../src/app/(main)/report.tsx#L250-L259). El corte respeta
el último espacio solo si cae después del 45 % del límite; si no, parte la
palabra. De ahí “machas blan”.

**Objetivo.** El título es una **etiqueta de identificación** —lo que se lee en
el pin, en la tarjeta del mapa y en la notificación—, no un resumen. Debe ser
genérico, estable y distinto de la descripción: `Perro negro · Calle 42`,
`Gato blanco herido`, `Perro con collar cerca del parque`.

**Frontend.**

1. Eliminar `buildReportTitle` como fuente del título.
2. Componer la etiqueta con datos ya disponibles, en este orden de preferencia:

   ```ts
   // especie + rasgo del primer tag + referencia de calle
   const especie   = { perro: 'Perro', gato: 'Gato', otro: 'Animal' }[analysis.species];
   const rasgo     = analysis.tags[0] ? TAG_LABEL[analysis.tags[0]] : null; // "herido", "asustado"…
   const referencia = address?.split(' · ')[0] ?? null;                     // "Calle 42"
   const title = [especie, rasgo].filter(Boolean).join(' ')
               + (referencia ? ` · ${referencia}` : '');
   ```

3. Preferir siempre `analysis.title` cuando el backend lo entregue.
4. Mantener la regla existente: si el usuario tocó el campo, su valor gana
   (`userEditedName`, [`report.tsx:252`](../src/app/(main)/report.tsx#L252)).

**Backend.** Extender §8.4 con dos campos:

```json
{
  "data": {
    "title": "Perro negro con manchas",
    "description": "Perro negro de manchas blancas, luce sano y relajado.",
    "species": "perro",
    "urgency": "observacion",
    "tags": ["perdido"]
  }
}
```

Reglas para el modelo: `title` de 3 a 40 caracteres, sin punto final, y **no
puede ser prefijo literal de `description`**. Si el modelo no puede cumplirlo,
devuelve `title: null` y el cliente aplica la plantilla local.

**Aceptación.**

- Ningún título termina en una palabra cortada.
- `title` nunca es prefijo exacto de `description`.
- Editar el título a mano sobrevive a un reanálisis de la foto.
- Un caso sin análisis de IA igual obtiene un título legible.

---

# H2 · No existe forma de ver mis rescates ni las alertas

**Observado.** Terminado el rescate, no hay ninguna pantalla donde volver a
encontrarlo. La única entrada de la app es el mapa: si el caso queda fuera del
radio o el pin desaparece, el rescate deja de existir para el usuario.

**Causa.** `HomeScreen` renderiza únicamente el mapa
([`home.tsx:8-20`](../src/app/(main)/home.tsx#L8-L20)); no hay ruta de bandeja
ni de actividad en `src/app/(main)/`. `expo-notifications` está en
`package.json:23` y **no tiene un solo import en `src/`**: no se registra token,
no hay handler y no hay deep link. El cliente tampoco consume
`GET /users/me/cases`.

**Objetivo.** Las dos entradas descritas en
[`flujo-datos.md §K.3`](flujo-datos.md#k3-navegación-objetivo): **Mis casos**
(dónde participo) y **Actividad** (qué pasó mientras no miraba).

**Frontend.**

1. Tab bar de cuatro entradas: `Mapa · Mis casos · Actividad · Perfil`.
2. `src/app/(main)/my-cases.tsx` consumiendo
   [`GET /users/me/cases`](backend-contract-v2.md#515-get-usersmecases) con los
   buckets del servidor —`requiere_accion`, `activo`, `siguiendo`, `cerrado`—
   **respetando el orden recibido**, sin reordenar en el cliente.
3. `src/app/(main)/activity.tsx` con el feed agregado de eventos del caso
   (`case:statusChanged`, `case:comingChanged`, coordinación, tareas).
4. Registro de push: token por dispositivo al iniciar sesión, handler que hace
   deep link a `/(main)/case/[id]` y limpieza del token en `logout`
   (ver [`backend-requirements-chat-rescue.md §7`](backend-requirements-chat-rescue.md)).
5. Badge de no leídos alimentado por `unreadCoordinationCount` y `attention`.

**Backend.** §5.15 y §5.16 ya especifican la bandeja, `attention`, `nextAction`
y `notificationMode`. Falta implementarlas y agregar el registro de token de
dispositivo. Sin `attention` calculado en servidor, el cliente inventaría
prioridades y volvería a divergir.

**Aceptación.**

- Cerrar la app y volver a abrirla lleva a mis casos activos en un toque.
- Un caso donde participé sigue accesible aunque esté a 50 km.
- Una notificación push abre el caso correcto, con la app cerrada.
- El bucket que muestra la UI es el que envió el servidor.

---

# H3 · Los rescates en vivo no se ven ni se pueden acompañar

**Observado.** No hay manera de ver qué rescates están ocurriendo ahora mismo
ni de acompañar uno sin postularse como rescatista.

**Causa.** El mapa sabe contar los rescates activos pero no deja llegar a ellos:
`stats.rescueCount` filtra `en_camino` y `en_rescate`
([`MapScreen.tsx:163-168`](../src/features/map/MapScreen.tsx#L163-L168)) y solo
se pinta como texto en un chip
([`MapLegendChips.tsx:33-36`](../src/features/map/components/MapLegendChips.tsx#L33-L36)),
sin acción. La tarjeta seleccionada muestra “EN VIVO” únicamente si
`comingCount > 0`
([`MapSelectedCard.tsx:52-66`](../src/features/map/components/MapSelectedCard.tsx#L52-L66)),
lo que deja fuera un caso `en_rescate` cuyo rescatista ya llegó. Y no existe rol
de espectador: el detalle solo ofrece “Yo lo rescato”
([`case/[id]/index.tsx:574-606`](../src/app/(main)/case/[id]/index.tsx#L574-L606)).

**Objetivo.** Tres niveles de involucramiento, no dos:

| Nivel | Qué hace | Compromiso |
|---|---|---|
| Espectador | ve el caso y su avance en vivo | ninguno |
| Seguidor | recibe avisos del caso | bajo |
| Rescatista | va al lugar y coordina | alto |

**Frontend.**

1. Chip “N en rescate” accionable: abre una hoja con los casos vivos ordenados
   por cercanía, cada uno con estado, rescatistas y tiempo transcurrido.
2. Estado en vivo del pin: `en_camino` y `en_rescate` cambian el color y agregan
   halo, sin depender de `comingCount`.
3. CTA secundario **“Seguir el caso”** junto a “Yo lo rescato”, que crea un
   participante con rol `seguidor` y no altera `comingCount`.
4. Vista de espectador del detalle: línea de tiempo en vivo, contador de
   personas y avance del plan en modo lectura; sin botones de acción del plan.

**Backend.** El rol `seguidor` ya existe en
[§3.5 `CaseParticipant`](backend-contract-v2.md#35-caseparticipant) y las
capacidades en [§3.9](backend-contract-v2.md#39-capacidades) permiten distinguir
qué puede tocar cada quien. Falta:

- `PUT /cases/:id/follow` y `DELETE /cases/:id/follow`, ambos idempotentes;
- que `capabilities` llegue en `CaseDetail` para que la UI no adivine;
- filtro `status=en_camino,en_rescate` en `nearby`, para la hoja de casos vivos;
  no se crea una segunda fuente `/cases/live`.

**Aceptación.**

- Tocar “N en rescate” lista esos casos y permite abrirlos.
- Seguir un caso no me cuenta como rescatista en camino.
- Un espectador ve el avance sin poder marcar pasos del plan.
- Los botones visibles se derivan de `capabilities`, no del status.

---

# H4 · Seis defectos visuales concretos

## H4.1 · “hace ahora”

**Observado.** La tarjeta del mapa dice `hace ahora`.

**Causa.** `relativeTime` devuelve la cadena `'ahora'` cuando pasó menos de un
minuto ([`caseAdapter.ts:9-17`](../src/services/api/adapters/caseAdapter.ts#L9-L17))
y la tarjeta antepone “hace” siempre
([`MapSelectedCard.tsx:45`](../src/features/map/components/MapSelectedCard.tsx#L45)).

**Frontend.** Que el adaptador devuelva la frase completa y la vista no
concatene nada: `ahora mismo`, `hace 3 min`, `hace 2 h`, `hace 4 d`. Un solo
helper `formatAgo(iso)` en `src/utils/` usado por mapa, detalle y línea de
tiempo. Misma corrección para el `t` de los eventos, hoy `12 min` suelto.

## H4.2 · Los pines se ven mal en Android

**Observado.** Los pines del mapa se ven rotos o parpadean en Android.

**Causa.** Marcadores con hijos JSX obligan a `tracksViewChanges` mientras
renderizan; el envoltorio congela el snapshot al cargar la imagen o a los 3 s
([`MapScreen.tsx:37-96`](../src/features/map/MapScreen.tsx#L37-L96)). Además,
el pin crítico corre una animación en bucle
([`MapPinMarker.tsx:26-35`](../src/features/map/components/MapPinMarker.tsx#L26-L35)):
en Android eso obliga a recapturar el snapshot en cada frame, o se congela y la
animación queda muerta. La sombra
([`MapPinMarker.tsx:104`](../src/features/map/components/MapPinMarker.tsx#L104))
se recorta contra los límites del snapshot.

**Frontend.** En Android, renderizar el pin como imagen precompuesta en vez de
como vista viva:

1. Sacar la animación de pulso del `Marker` y dibujarla como `Circle` del propio
   mapa, que sí se anima sin recapturar.
2. Precargar la foto con `Image.prefetch` antes de montar el marcador y montar
   con `tracksViewChanges={false}` desde el primer frame.
3. Quitar `shadow` en Android y usar borde blanco de 3 px más un anillo de color
   como separación.

## H4.3 · Franja roja al publicar

**Observado.** Al presionar “Publicar” aparece una franja roja vertical que
parece una notificación push mal renderizada.

**Causa.** No es un error: es el efecto “bat-signal”. `SignalBeam` dibuja un haz
de 120 px de ancho y 85 % de la pantalla con gradiente en
`tokens.color.danger` (`#E84545`)
([`SignalBeam.tsx:48-59`](../src/components/ui/SignalBeam.tsx#L48-L59)),
activado en `onSubmit`
([`report.tsx:311`](../src/app/(main)/report.tsx#L311)). El rojo de peligro
sobre fondo claro se lee como alerta de error, justo cuando el usuario espera
confirmación.

**Frontend.** Reemplazar el haz por confirmación de éxito: gradiente en
`primary`/`accent`, ancho completo con opacidad baja, 400 ms, y transición a la
tarjeta del caso recién creado. Si se conserva el haz, usar `success` y anclarlo
al botón, nunca al borde de la pantalla.

## H4.4 · “1 personas viendo” en mi propio caso

**Observado.** En el caso que yo publiqué aparece `1 personas de la zona están
viendo este caso`. Ese 1 soy yo.

**Causa.** Dos defectos en el mismo bloque
([`case/[id]/index.tsx:357-373`](../src/app/(main)/case/[id]/index.tsx#L357-L373)):
la cadena `personas` está fija en plural, y la tarjeta se pinta con cualquier
`count > 0` sin importar quién sea el observador. El contador viene de
`case:viewersCount` después de que la propia pantalla emite `case:join`
([`case/[id]/index.tsx:170-193`](../src/app/(main)/case/[id]/index.tsx#L170-L193)),
así que el autor se cuenta a sí mismo.

**Frontend.**

- Consumir `otherViewersCount`, mostrar la tarjeta solo con un valor mayor que
  cero y usar textos `1 persona` / `N personas`.
- Para el autor, cambiar el mensaje a algo accionable: `2 personas de la zona
  están viendo tu reporte` y ocultarlo por completo cuando el resultado sea 0.

**Backend.** `case:viewersChanged` debe enviar `otherViewersCount`, excluyendo
todas las conexiones del destinatario para que el cliente no reste a ciegas
([§9.4](backend-contract-v2.md#94-servidor--cliente)).

## H4.5 · Contadores que mienten al quedar en cero

Mismo patrón en la tarjeta de rescatistas: se pinta con `comingCount > 0`
([`case/[id]/index.tsx:375-383`](../src/app/(main)/case/[id]/index.tsx#L375-L383))
y nunca se vacía, porque `mergeRescueCase` conserva el `coming` anterior cuando
la respuesta nueva llega vacía
([`mergeRescueCase.ts:13-19`](../src/utils/mergeRescueCase.ts#L13-L19)). Si
alguien cancela, la tarjeta sigue diciendo que va en camino. La fusión debe
distinguir “no vino el campo” de “vino vacío”: solo conservar el valor previo
cuando la clave está **ausente** en la respuesta.

## H4.6 · “llega en” sin ETA

`{person.mode} · llega en` se renderiza aunque `eta` esté vacío
([`case/[id]/index.tsx:395-399`](../src/app/(main)/case/[id]/index.tsx#L395-L399)),
y en la captura se lee `a pie · llega en` sin nada después. Con el contrato v2 el
ETA llega como `etaSeconds` + `etaUpdatedAt`
([§3.5](backend-contract-v2.md#35-caseparticipant)) y el cliente descuenta el
tiempo transcurrido. Sin ese dato, la frase correcta es solo `a pie`.

**Aceptación de H4.**

- Ninguna cadena de tiempo dice “hace ahora”.
- Los pines se ven iguales en iOS y Android, sin parpadeo, con la foto visible.
- Publicar muestra una confirmación, no una alarma roja.
- El autor nunca se cuenta a sí mismo entre los observadores.
- Los contadores bajan a cero y las tarjetas desaparecen.
- No hay frases truncadas cuando falta el ETA.

---

# H5 · El chat arranca roto, es feo y no acepta fotos

**Observado.** Al abrir el chat del caso #2, el primer mensaje de Lolo llega con
el andamiaje del prompt visible:

```text
1. Saludo: ¡Te acabas de contactar con Lolo y queremos ayudarte! Es un gato…
2. Tips:
   - Acércate despacio, en silencio y sin mirarlo fijamente.
   …
3. Cierre: Abajo tienes tarjetas con veterinarias cercanas…
```

Además la burbuja aparece pegada al fondo con toda la pantalla vacía arriba, y
no hay forma de adjuntar una foto para mostrarle a Lolo cómo está el animal.

**Causa.**

- *Andamiaje visible:* la plantilla de secciones vive en el prompt del servidor y
  el modelo la reproduce literalmente. El cliente no puede arreglarlo: pinta el
  `content` tal cual llega (`ai:done` → `appendMessage`,
  [`useAiChat.ts:269-311`](../src/realtime/useAiChat.ts#L269-L311)).
- *Arranque visual roto:* la lista es `inverted`
  ([`chat.tsx:247-256`](../src/app/(main)/chat.tsx#L247-L256)), así que con un
  solo mensaje el contenido se ancla abajo y queda un vacío enorme arriba; el
  `paddingTop` calculado para el teclado agrava el salto.
- *El saludo llega en un solo bloque:* el streaming acumula todo el texto en una
  burbuja, y el cierre menciona “tarjetas abajo” que solo existen si el backend
  mandó `cards` en `ai:done`. Si no las manda, la referencia queda huérfana.
- *Sin adjuntos:* `chat.tsx` no importa `expo-image-picker` ni hay evento de
  socket para mensajes con imagen; `ai:chat` solo transporta texto
  ([`socketClient.ts:47`](../src/realtime/socketClient.ts#L47)).

**Objetivo.** Un chat que se lee como conversación: saludo breve, consejos en
mensajes separados, tarjetas donde el texto dice que están, y capacidad de
mandarle una foto a Lolo.

**Frontend.**

1. **Arranque.** Con `messages.length <= 1`, renderizar un estado inicial anclado
   arriba —avatar de Lolo, una línea de contexto del caso, chips de preguntas
   sugeridas— en vez de la lista invertida vacía.
2. **Segmentación.** Partir la respuesta del asistente en burbujas por bloque
   (párrafo, lista, cierre) antes de guardarla; una lista de tips es una burbuja
   con viñetas, no un párrafo numerado.
3. **Adjuntos.** Botón de cámara/galería en el dock
   ([`ChatInputDock.tsx`](../src/components/ui/ChatInputDock.tsx)) que sube la
   imagen y la envía como mensaje con `attachments`; miniatura en la burbuja del
   usuario y estado de subida.
4. **Densidad.** Burbujas con `maxWidth: 82 %`, radio 18, avatar solo en el
   primer mensaje de cada bloque, y hora relativa agrupada. Es el mismo trabajo
   pendiente de [`cursor-tasks-chat-rescue.md §FIX-6`](cursor-tasks-chat-rescue.md).

**Backend.**

- El prompt del asistente no debe exponer su estructura: el backend valida y
  persiste `blocks[]` (`paragraph`, `list`, `callout`) y el cliente los pinta
  sin analizar texto arbitrario.
- Nunca prometer tarjetas en el texto si `cards` va vacío; el cierre lo genera el
  cliente cuando efectivamente hay `cards`
  ([§8.5](backend-contract-v2.md#85-cards-estructuradas)).
- subida privada previa y `ai:chat` con `attachmentIds[]`; persistencia del
  adjunto en la conversación
  ([§8.2, §8.3](backend-contract-v2.md#82-get-casesidconversation)).

**Aceptación.**

- El primer mensaje nunca contiene “1. Saludo:”, “2. Tips:” ni “3. Cierre:”.
- Abrir el chat muestra contenido desde arriba, sin vacío.
- Puedo enviar una foto y verla en mi burbuja.
- Si el texto menciona veterinarias, las tarjetas están.

---

# H6 · La ubicación por calle se desfasa respecto a las coordenadas

**Observado.** Viendo el caso como rescatista, la dirección mostrada cambió
—no las coordenadas, sino el lugar: la calle— con un pequeño desfase que después
se ajustó solo.

**Causa.** `useLocation` observa la posición cada 5 metros y dispara un
`reverseGeocodeAsync` en cada tick
([`useLocation.ts:75-84`](../src/hooks/useLocation.ts#L75-L84)). Cada respuesta
sobrescribe `address` sin control de orden, así que una geocodificación lenta
puede pisar a una más reciente: la calle salta y luego “se corrige”. El texto se
arma como `street · district`
([`useLocation.ts:33-37`](../src/hooks/useLocation.ts#L33-L37)), y la dirección
que queda guardada en el caso es la del instante de la captura
([`camera.tsx:120`](../src/app/(main)/camera.tsx#L120)), no la del punto que ve
el rescatista. El detalle del caso pinta `raw.address` del servidor
([`caseAdapter.ts:97`](../src/services/api/adapters/caseAdapter.ts#L97)), que
puede haberse resuelto con otro proveedor.

**Objetivo.** Una sola dirección canónica por caso, resuelta una vez, más una
distancia calculada localmente que sí puede cambiar mientras me muevo.

**Frontend.**

1. Desacoplar: `coords` se actualiza continuo; `address` se resuelve **una vez**
   al abrir la cámara y al confirmar el reporte, no en cada tick.
2. Descartar respuestas fuera de orden con un contador de petición:

   ```ts
   const reqId = ++reqRef.current;
   const a = await reverseGeocode(lat, lng);
   if (reqId !== reqRef.current) return;  // llegó tarde: descartar
   ```

3. En el detalle, mostrar siempre `case.address` del servidor y, aparte, la
   distancia calculada desde mis coordenadas.
4. Etiquetar la precisión: si `accuracy > 50 m`, mostrar “ubicación aproximada”.

**Backend.** El caso guarda `location.address` normalizada en el momento de la
creación ([§3.3 `CaseLocation`](backend-contract-v2.md#33-caselocation)); el
cliente no la recalcula ni la sobrescribe. Si el reportero la corrige, va por
`PATCH /cases/:id`.

**Aceptación.**

- La dirección del caso no cambia sola mientras se mira el detalle.
- Moverse actualiza la distancia, no la calle del caso.
- Una geocodificación lenta no pisa a una más nueva.

---

# H7 · Lolo no avisa quién se sumó ni abre el grupo del caso

**Observado.** Nada avisa cuando alguien va en camino, cuando otro se suma al
caso o cuando hay espectadores, y no existe un chat grupal entre quienes están
participando.

**Causa.** Los eventos ya existen y casi nadie los escucha. `case:newComing` y
`case:viewersCount` solo tienen suscriptores dentro de la pantalla de detalle
([`case/[id]/index.tsx:170-193`](../src/app/(main)/case/[id]/index.tsx#L170-L193),
[`useCaseDetail.ts:60-80`](../src/features/case/useCaseDetail.ts#L60-L80)): al
salir de esa pantalla, `case:leave` desconecta y ya no llega nada. No hay
listener global, ni toast, ni push. Y el único chat implementado es el asistente
privado con la IA ([`chat.tsx`](../src/app/(main)/chat.tsx)); la coordinación
grupal descrita en
[§8.6](backend-contract-v2.md#86-coordinación-grupal-del-caso) no tiene ninguna
implementación en el cliente.

**Objetivo.** Dos canales distintos y explícitos, nunca mezclados:

| Canal | Quién participa | Qué se manda al modelo |
|---|---|---|
| Lolo IA | yo y el asistente | todo |
| Coordinación del caso | reportante, rescatistas, custodios, veterinaria | nada, salvo acción explícita |

**Frontend.**

1. **Listener global de casos activos** en el layout autenticado: suscribirse a
   los casos donde participo (no solo al que está abierto) y despachar a Redux.
2. **Avisos in-app** al recibir `case:comingChanged`, `case:statusChanged` o un
   mensaje de coordinación: banner discreto con foto del caso, texto
   (`Alguien más va en camino a FIFI`) y toque para abrir.
3. **Push** para los mismos eventos cuando la app está en segundo plano,
   respetando `notificationMode` de
   [§5.16](backend-contract-v2.md#516-patch-usersmecasesidpreferences).
4. **Pantalla de coordinación** `case/[id]/coordination.tsx` sobre
   `GET/POST /cases/:id/coordination/messages`, con `clientMessageId`,
   `Idempotency-Key`, upsert por `message.id` y `PUT /read` para el contador.
5. Separar visualmente los dos chats en el detalle: “Hablar con Lolo” y
   “Grupo del caso · N”.

**Backend.** §8.6 define mensajes, membresía y lectura; §9.4 define
`case:coordinationMessage`, `case:coordinationRead` y `case:comingChanged`. Falta
implementarlos y decidir la membresía del rol `seguidor` —el contrato dice que
no da acceso automático, y esa regla debe respetarse en la UI.

**Aceptación.**

- Estando en el mapa me entero de que alguien más va a mi caso.
- El grupo del caso existe y sus mensajes no se envían al modelo.
- Un mensaje enviado dos veces por reintento aparece una sola vez.
- Silenciar un caso deja de generar avisos, salvo cambios de custodia.

---

# H8 · Nada recuerda que estoy en medio de un rescate

**Observado.** Después de marcar “Voy en camino”, la app se comporta como si
nada hubiera pasado: si salgo al mapa, no hay señal de que tengo un rescate en
curso ni acceso directo a él.

**Causa.** El compromiso vive como estado local de una pantalla: `going` es un
`useState` inicializado desde `caseItem.coming`
([`case/[id]/index.tsx:136-139`](../src/app/(main)/case/[id]/index.tsx#L136-L139)),
recalculado en cada montaje. Nada en Redux representa “rescate activo del
usuario”, y el mapa no lo consulta
([`MapScreen.tsx:122-273`](../src/features/map/MapScreen.tsx#L122-L273)).

**Objetivo.** Mientras haya un rescate en curso, la app entera debe recordarlo:
una barra persistente sobre el mapa —foto del animal, estado, distancia y tiempo
transcurrido— que lleva al caso en un toque.

**Frontend.**

1. Selector derivado `selectActiveRescues(state)`: casos donde el usuario es
   participante con estado `en_camino` o `en_rescate`, alimentado por la bandeja
   (H2) y por el socket (H7).
2. Componente `ActiveRescueBar` montado en el layout de `(main)`, visible sobre
   mapa, bandeja y actividad; con más de uno, apilar y mostrar el más urgente.
3. En el mapa, resaltar el pin del caso activo y ofrecer “volver a mi rescate”.
4. Restaurar desde `GET /users/me/cases`; mientras carga, reutilizar el storage
   persistente existente como caché degradada. No agregar MMKV solo para esto.
5. Salida explícita: “Ya no puedo ir” → `DELETE /cases/:id/coming`, que retira la
   barra ([`flujo-datos.md §C`](flujo-datos.md#c--caminos-de-producto-ausentes)).

**Backend.** `GET /users/me/cases?bucket=activo` es la fuente al arrancar;
`case:comingChanged` la mantiene fresca. Se necesita `DELETE /cases/:id/coming`
implementado para poder salir del estado.

**Aceptación.**

- Con un rescate activo, la barra está visible en toda la app.
- Cerrar y reabrir la app conserva la barra.
- Cancelar la participación la retira de inmediato.
- Terminar el rescate la retira (ver H9).

---

# H9 · Terminar el rescate no cambia el estado del caso

**Observado.** Con el rescate ya terminado, el caso seguía mostrando
`1 rescatista va en camino`, la línea de tiempo terminaba en “Llegó al lugar” y
el botón principal seguía diciendo “¡Vas en camino!”.

**Causa.** Nadie llama al endpoint de rescate. `markRescued` está definido
([`cases.ts:38-40`](../src/services/api/cases.ts#L38-L40)) y **no tiene un solo
consumidor** en `src/`: el único `mark*` que se invoca es `markArrived`
([`rescue.tsx:318`](../src/app/(main)/case/[id]/rescue.tsx#L318)). Completar el
plan solo mueve Redux y el plan
([`rescue.tsx:340-347`](../src/app/(main)/case/[id]/rescue.tsx#L340-L347)), así
que el servidor nunca sale de `en_rescate`; sin transición no hay evento de
línea de tiempo ni `case:statusChanged`, y `comingCount` sigue contando
participantes que ya terminaron. Esto ya estaba registrado como activo en
[`flujo-datos.md`](flujo-datos.md#estado-de-esta-auditoría); la sesión de campo
lo confirma end-to-end.

**Objetivo.** Completar el plan es una transición de estado real:
`en_rescate → rescatado`, con evento en la línea de tiempo, participantes
cerrados y la app llevando al espacio persistente del caso, no al mapa.

**Frontend.**

1. En `rescueComplete`, llamar `POST /cases/:id/rescue` y aplicar la respuesta
   con `upsertCase`; el estado de la UI sale del caso devuelto, no de Redux
   local ([§5.10](backend-contract-v2.md#510-post-casesidrescue)).
2. Manejar el error visiblemente: si el POST falla, el paso queda pendiente con
   opción de reintento. Hoy varios `catch` vacíos fingen éxito.
3. Al confirmarse `rescatado`: cerrar la tarjeta de “en camino”, agregar el
   evento a la línea de tiempo, retirar la barra de rescate activo (H8) y
   ofrecer —sin obligar— subir la primera foto de evolución.
4. Ocultar el CTA de rescate en estados terminales usando `capabilities`, no la
   lista fija de `HIDDEN_BAR_STATUSES`
   ([`case/[id]/index.tsx:75`](../src/app/(main)/case/[id]/index.tsx#L75)).

**Backend.** §5.10 y la respuesta común de transición
([§5.6](backend-contract-v2.md#56-respuesta-común-de-transición)) deben devolver
el caso completo con `version`, `seq`, el evento creado y los participantes
actualizados, y emitir `case:statusChanged`. Los participantes en `en_camino`
pasan a `completedAt`, de modo que `comingCount` baje solo.

**Aceptación.**

- Completar el plan deja el caso en `rescatado` en el servidor.
- La línea de tiempo suma el evento de rescate sin recargar a mano.
- “N rescatistas van en camino” desaparece al terminar.
- Un fallo de red deja el paso pendiente y reintentable, nunca “listo” en falso.

---

# Dependencias de backend, agrupadas

| Necesidad | Hallazgos | Contrato |
|---|---|---|
| `title` en el análisis de foto | H1 | §8.4 |
| `GET /users/me/cases` + preferencias | H2, H8 | §5.15, §5.16 |
| Actividad, registro de token y push | H2, H7 | §5.18, §5.19, §10 |
| Rol seguidor y `capabilities` en el detalle | H3, H9 | §3.5, §3.9 |
| Listado de casos vivos | H3 | §5.1 (filtro por status) |
| `case:viewersChanged` con `otherViewersCount` | H4.4 | §9.4 |
| ETA como `etaSeconds` + `etaUpdatedAt` | H4.6 | §3.5 |
| Salida de secciones y adjuntos en el asistente | H5 | §8.2, §8.3, §8.5 |
| Dirección canónica del caso | H6 | §3.3 |
| Thread de coordinación y sus eventos | H7 | §8.6, §9.4 |
| `DELETE /cases/:id/coming` | H8 | §5.8 |
| `POST /cases/:id/rescue` con respuesta de transición | H9 | §5.6, §5.10 |

# Orden de ejecución sugerido

**Set 1 — desbloquear el ciclo (sin dependencias nuevas de backend).**
H9 frontend, H4.1, H4.3, H4.4, H4.5, H4.6, H6. Son correcciones locales que
hacen que lo ya construido diga la verdad.

**Set 2 — hacer visible la participación.**
H8 (barra de rescate activo) y H2 (bandeja + actividad). Requieren §5.15; se
puede arrancar con una bandeja derivada del store y migrarla al endpoint.

**Set 3 — coordinación y avisos.**
H7 completo y H3. Dependen de §8.6, del rol seguidor y de push.

**Set 4 — calidad de conversación y contenido.**
H5 y H1. Ambos necesitan cambios en el prompt/serialización del asistente.

# Verificación de esta sesión

Cada afirmación de comportamiento actual se verificó leyendo el archivo citado en
el árbol de trabajo del 2026-07-30. Dos hallazgos se confirmaron además contra el
dispositivo: H9 (el caso quedó en `en_rescate` con la línea de tiempo detenida en
“Llegó al lugar”) y H4.4 (el autor se contó a sí mismo como observador). Los
enlaces `archivo:línea` apuntan a `src/` y se invalidan si el archivo cambia; al
corregir un hallazgo, actualizar aquí el estado en vez de borrar la ficha.
