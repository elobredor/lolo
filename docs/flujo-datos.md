# Flujo de datos, pantalla por pantalla

> **Fecha de auditoría:** 2026-07-28
> **Última actualización contra el código:** 2026-07-29
> **Qué es:** el recorrido completo del flujo principal —reportar → ir → rescatar → documentar → cerrar el ciclo— con la estructura de datos exacta que cambia en cada paso, el defecto concreto donde el flujo se rompe y los caminos de producto que todavía no están conectados.
> **Cómo se hizo:** leyendo el código, no las specs. Cada afirmación sobre el comportamiento actual lleva `archivo:línea`; el recorrido objetivo enlaza el contrato v2 normativo.
> **Documentos hermanos:** [`backend-contract.md`](backend-contract.md) (contrato heredado observado) · [`backend-contract-v2.md`](backend-contract-v2.md) (contrato ideal normativo) · [`backend-architecture.md`](backend-architecture.md) (modelo de datos objetivo) · [`hallazgos-campo-rescate.md`](hallazgos-campo-rescate.md) (sesión de campo del 30 de julio, nueve hallazgos con causa raíz) · [`tareas-vivencia-rescate.md`](tareas-vivencia-rescate.md) (esas correcciones como tasks).

## Cómo leer cada ficha

```
Entra con   parámetros de ruta y estado previo
Pide        método + ruta + payload exacto
Muta        qué cambia en el servidor
Emite       eventos Socket.IO y a qué room
Redux       qué slices se tocan y con qué acción
Pinta       qué campos lee la UI y dónde
🔴 Hoy      el defecto, con archivo:línea
🎯 Objetivo el shape nuevo
```

## Estado de esta auditoría

No todos los hallazgos que existían el 28 de julio siguen activos. El **Set 1** de
`flujo-rescate-completo` corrigió cinco de ellos y pasó `tsc` y lint; sus pruebas
de comportamiento en un dispositivo con backend real todavía están pendientes.

| Hallazgo original | Estado en el código actual | Evidencia |
|---|---|---|
| El modo exploración se cerraba al primer `401` | ✅ Corregido estáticamente | el interceptor omite el token mock y no intenta renovarlo ([httpClient.ts:28-52](../src/services/httpClient.ts#L28-L52)) |
| Chat, planes y casos sobrevivían al cambio de usuario | ✅ Corregido estáticamente | el `rootReducer` reinicia todos los slices y `purgeSession` limpia persistencia y storage ([store/index.ts:56-67](../src/store/index.ts#L56-L67), [purgeSession.ts:23-41](../src/store/purgeSession.ts#L23-L41)) |
| El token renovado no llegaba a Redux | ✅ Corregido estáticamente | `tokensRefreshed` se despacha antes de liberar la cola ([httpClient.ts:90-99](../src/services/httpClient.ts#L90-L99)) |
| El plan estaba indexado solo por caso | ✅ Corregido estáticamente | la llave ahora es `${userId}:${caseId}` y existe una migración destructiva segura ([rescuePlanSlice.ts:48-55](../src/store/slices/rescuePlanSlice.ts#L48-L55), [:181-197](../src/store/slices/rescuePlanSlice.ts#L181-L197)) |
| El límite local de 5 MB nunca se ejecutaba | ✅ Corregido estáticamente | usa `new File(uri).size` de Expo FileSystem 19 ([upload.ts:55-72](../src/services/api/upload.ts#L55-L72)) |
| El listado puede borrar el caso abierto | 🔴 Activo | `fetchSuccess` solo conserva ids presentes en la nueva respuesta ([casesSlice.ts:29-36](../src/store/slices/casesSlice.ts#L29-L36)) |
| Las suscripciones fallan si el socket conecta tarde | 🔴 Activo | mapa, detalle y `useCaseDetail` capturan `socketClient.socket` una sola vez |
| Un caso nuevo no llega al mapa aunque el socket esté conectado | 🔴 Confirmado dinámicamente | el cliente entra a room geohash de 5 caracteres y el backend emite a una de 6; el smoke test recibió el evento solo al igualar la precisión |
| Reintentar un reporte duplica caso y foto | 🔴 Confirmado dinámicamente | dos `POST /cases` con el mismo payload e `Idempotency-Key` crearon ids y archivos distintos |
| Un reporte inválido deja la foto en disco | 🔴 Confirmado dinámicamente | Multer guarda antes de validar; el `400` no crea caso pero sí deja un archivo huérfano |
| Completar el plan no marca el caso como rescatado | 🔴 Activo | `handleAdvance` solo actualiza Redux y el plan ([rescue.tsx:339-350](../src/app/(main)/case/[id]/rescue.tsx#L339-L350)) |
| Evolución y cierre usan mocks o fingen éxito | 🔴 Activo | `USE_MOCK_TIMELINE`, fallback invertido y `closeCycle` JSON local ([evolution.tsx:49-60](../src/app/(main)/case/[id]/evolution.tsx#L49-L60), [:244-307](../src/app/(main)/case/[id]/evolution.tsx#L244-L307)) |

**Leyenda:** “corregido estáticamente” significa que el código y los tipos están
alineados; no significa que el escenario haya sido probado todavía contra un
backend accesible desde Android o iOS.

**Actualización del 30 de julio.** Una sesión con dos usuarios en un dispositivo
Android y backend real confirmó en vivo el hallazgo “completar el plan no marca
el caso como rescatado”: el caso quedó en `en_rescate`, la línea de tiempo se
detuvo en “Llegó al lugar” y la tarjeta siguió anunciando un rescatista en
camino. La misma sesión agregó ocho hallazgos que este documento no cubría
—título derivado de la descripción, ausencia de bandeja y de avisos, falta de rol
espectador, seis defectos visuales, chat con el andamiaje del prompt visible,
dirección que se desfasa y ausencia de recordatorio de rescate en curso—,
documentados en [`hallazgos-campo-rescate.md`](hallazgos-campo-rescate.md) y
convertidos en tasks en [`tareas-vivencia-rescate.md`](tareas-vivencia-rescate.md).
Los cuatro hallazgos estructurales de esa sesión son la contraparte ejecutable de
la sección K de este documento.

## Mapa del recorrido

```
  IMPLEMENTADO HOY

  0 bootstrap ─▶ 1 login ─▶ 2 mapa ─▶ 3 cámara ─▶ 4 reporte
                               ▲                       │
                               └──────── 5 detalle ◀───┘  avistado
                                            │
                                            ▼  en_camino
                                  6 rescate (chat + plan)
                                            │  en_rescate
                                            ▼
                              ✂️ ROTO: nadie llama /rescue
                                            │
                                            └────▶ 8 evolución mock

  RECORRIDO OBJETIVO V2

  avistado ─▶ en_camino ─▶ en_rescate ─▶ rescatado ─▶ hogar_temporal ─▶ adoptado
      ▲            │              │             │              │              │
      └─ cancelar ─┘              └─ rescate ───┴──── media de evolución ──────┘
                                                                         │
                                                                         ▼
                                                               historia publicada
```

---

# 0 · Bootstrap

[`src/app/index.tsx`](../src/app/index.tsx)

### Paso 0.1 · Arranque en frío

```
Entra con   nada — es la ruta index
Pide        nada (lee AsyncStorage)
Redux       loginSuccess({ userData, token, refreshToken })  si hay sesión real
            setBootstrapped()  siempre, en el finally
Pinta       un ActivityIndicator mientras decide
```

Lee tres claves de storage vía [`storageUtils`](../src/utils/storageUtils.ts) ([index.tsx:30-32](../src/app/index.tsx#L30-L32)):

```ts
userToken        → string   // JWT crudo, no JSON
userRefreshToken → string
userData         → UserData // { id, email, name?, role? }
```

Si `isMockToken(token)` detecta una sesión de exploración obsoleta, llama
`purgeSession()` y deja que el guard redirija al login
([index.tsx:35-50](../src/app/index.tsx#L35-L50)). El `AuthGuard` de
[`_layout.tsx:42-64`](../src/app/_layout.tsx#L42-L64) espera `bootstrapped`
antes de decidir la ruta.

✅ **Corregido estáticamente** — la sesión mock obsoleta ya pasa por
`purgeSession()`: primero reinicia el store completo, luego purga
`redux-persist` y finalmente borra las tres claves sueltas de sesión
([index.tsx:42-52](../src/app/index.tsx#L42-L52),
[purgeSession.ts:23-41](../src/store/purgeSession.ts#L23-L41)).

🟡 **Deuda restante** — auth todavía se hidrata por una vía manual en
`index.tsx`, mientras chat y plan se hidratan con `redux-persist`. Funciona,
pero mantiene dos mecanismos de arranque y exige que `bootstrapped` coordine a
ambos. El objetivo final sigue siendo una sola fuente de hidratación.

---

# 1 · Login

[`src/app/(auth)/login.tsx`](../src/app/(auth)/login.tsx) · [`useAuth`](../src/hooks/auth/useAuth.ts)

### Paso 1.1 · Entrar con cuenta

```
Entra con   email + password (useState local, login.tsx:22-23)
Pide        POST /auth/login  { email, password }
            → GET /auth/me    (encadenado, useAuth.ts:58)
Redux       loginStart() → loginSuccess({ userData, token, refreshToken })
Pinta       router.replace('/(main)/home')  (login.tsx:28)
```

**Respuesta esperada** ([useAuth.ts:53](../src/hooks/auth/useAuth.ts#L53)):

```json
{ "data": { "accessToken": "eyJ…", "refreshToken": "eyJ…" } }
```

El token se guarda en storage **antes** de pedir `/auth/me`, para que el interceptor lo inyecte ([useAuth.ts:55-56](../src/hooks/auth/useAuth.ts#L55-L56)).

`GET /auth/me` tolera dos formas ([useAuth.ts:59](../src/hooks/auth/useAuth.ts#L59)): `{ data: user }` o `user` plano.

**`userData.id` es el eje de dos decisiones de UI**, así que tiene que ser el mismo identificador que aparece en `reporterId` y en `rescuers[].userId`:

| Comparación | Efecto |
|---|---|
| `userData.id === case.reporterId` | Oculta el CTA "Yo lo rescato" — es tu propio caso |
| `userData.id === rescuer.userId` | El botón dice "¡Vas en camino!" en vez de "Yo lo rescato" |

### Paso 1.2 · Modo exploración

```
Pide        nada — 200 ms de setTimeout simulado (useAuth.ts:79)
Redux       loginSuccess({ ..., isMockSession: true })
```

Guarda `mock-token-explorer` en storage ([useAuth.ts:81-83](../src/hooks/auth/useAuth.ts#L81-L83)).

✅ **Corregido estáticamente** — el interceptor ya no adjunta un token mock y
un `401` en una sesión de exploración produce el error controlado
`"Modo exploración: esta acción necesita una cuenta."` sin renovar token ni
cerrar la sesión ([httpClient.ts:28-52](../src/services/httpClient.ts#L28-L52)).

🟡 **Deuda restante** — el mapa sigue intentando `GET /cases/nearby`. Por
tanto, el modo exploración solo muestra casos si ese endpoint es público o si
el cliente incorpora fixtures de lectura. Hoy no existe esa segunda fuente:
se conserva la sesión, pero un backend que exija auth dejará el mapa vacío.

### Paso 1.3 · Conexión del socket

El layout de `(main)` llama `useSocket()` ([`(main)/_layout.tsx:6`](../src/app/(main)/_layout.tsx#L6)), que conecta cuando hay `isAuthenticated && token && !isMockSession`:

```js
io(SOCKET_URL, { auth: { token }, transports: ['websocket'],
                 reconnectionAttempts: 10, reconnectionDelay: 2000 })
```

🔴 **Hoy** — los efectos de los hijos corren **antes** que los del layout padre. En un arranque en frío el socket todavía es `null` cuando la primera pantalla monta, y ni el detalle ni el mapa reintentan (§5.2 y §2.2).

---

# 2 · Mapa

[`MapScreen`](../src/features/map/MapScreen.tsx) · [`useCases`](../src/features/map/useCases.ts) · [`useLocation`](../src/hooks/useLocation.ts)

### Paso 2.1 · Casos cercanos

```
Entra con   coords de useLocation (watch continuo cada ~5 m, useLocation.ts:74-85)
Pide        GET /cases/nearby?lat=&lng=&radius=5      ← radio en KILÓMETROS
Redux       fetchStart() → fetchSuccess(RescueCase[])
Pinta       un pin por caso + MapSelectedCard del seleccionado
```

Refetch si pasaron 30 s o el usuario se movió >0.005° (~550 m) ([useCases.ts:14,48](../src/features/map/useCases.ts#L14)).

**La traducción ocurre en un solo lugar** — [`adaptBackendCase`](../src/services/api/adapters/caseAdapter.ts):

| `BackendCase` | → | `RescueCase` | Nota |
|---|---|---|---|
| `id: number` | | `id: string` | `String(raw.id)` |
| `title` | | `name` | |
| `location.lat/lng` | | `latitude/longitude` | ⚠️ sin defensa: `location: null` lanza `TypeError` |
| `photoUrls[0] ?? photos[0]` | | `photo` | solo la primera; el resto se descarta |
| `status` | | `status` | valor no reconocido → `'avistado'` |
| `urgency` | | `urgency` | ausente → `'observacion'` |
| `species` | | `species` | ausente → `'perro'` |
| `address` | | `location` | ⚠️ nombres cruzados |
| `createdAt` | | `ago: "hace 4 min"` | **string calculado una sola vez** |
| `rescuers[]` | | `coming[]` | `userId: r.userId ?? r.id` |
| `timeline[]` | | `timeline[]` | `eventType` → icono |
| — | | `distance: ''` | hardcodeado |
| — | | `viewers: 0` | hardcodeado |
| `reporterId` | | `reporter: "Usuario #7"` | placeholder |

🔴 **Hoy** — tres defectos:

1. `fetchSuccess` **reemplaza el array completo** ([casesSlice.ts:30-34](../src/store/slices/casesSlice.ts#L30-L34)). Todo caso que no venga en la respuesta se borra del store, **incluido el que el usuario tiene abierto**: si el mapa refetchea mientras lees el detalle, la pantalla salta a "Caso no encontrado".
2. `viewers: 0` + el merge conservador hacen que `MapSelectedCard` muestre literalmente **"0 viendo"** junto a "EN VIVO" ([MapSelectedCard.tsx:55](../src/features/map/components/MapSelectedCard.tsx#L55)).
3. Sin permiso de GPS, `useLocation` devuelve la Catedral de Barranquilla **en silencio** ([useLocation.ts:100](../src/hooks/useLocation.ts#L100)). El usuario ve "casos cerca" que pueden estar a cientos de km, sin ningún aviso.

### Paso 2.2 · Suscripción a la zona

```
Emite (C→S) zone:subscribe { geohashes: ['d2g66'] }   ← UN geohash, precisión 5
Recibe      zone:newCase { case }  → adaptBackendCase → upsertCase
```

El geohash se calcula en el dispositivo ([MapScreen.tsx:96-113](../src/features/map/MapScreen.tsx#L96-L113)); precisión 5 ≈ celda de 4.9 km.

🔴 **Hoy** — el efecto lee `socketClient.socket` una sola vez ([MapScreen.tsx:128](../src/features/map/MapScreen.tsx#L128)). Si es `null` al montar, **nunca se emite `zone:subscribe`** y no llegan casos nuevos en toda la sesión. Se recupera de casualidad si las coordenadas cambian después. Además no manda las celdas vecinas: un caso al otro lado del borde no llega.

🎯 **Objetivo** — hook `useSocketEvent` que se re-suscribe en `connect`, y el servidor expande la vecindad del geohash.

---

# 3 · Cámara

[`src/app/(main)/camera.tsx`](../src/app/(main)/camera.tsx)

### Paso 3.1 · Disparar

```
Pide        nada — todo local
Pinta       router.replace('/(main)/report', { photoUri, lat, lng, address })
```

```
takePictureAsync({ quality: 0.9 })
  → manipulateAsync(resize 1600px, compress 0.8, JPEG)   camera.tsx:117-121
  → params de ruta como STRINGS (lat y lng van serializados)
```

🔴 **Hoy** — el `catch` de `shoot()` es silencioso ([camera.tsx:132-134](../src/app/(main)/camera.tsx#L132-L134)): si la captura falla el usuario no ve nada y el botón simplemente no responde. Además `MediaTypeOptions` ([camera.tsx:142](../src/app/(main)/camera.tsx#L142)) está deprecado en SDK 54 — hoy funciona, mañana no.

---

# 4 · Reporte

[`src/app/(main)/report.tsx`](../src/app/(main)/report.tsx)

### Paso 4.1 · Análisis automático de la foto

```
Entra con   params { photoUri, lat, lng, address }
Pide        POST /ai/analyze-photo   multipart, campo `photo` (SINGULAR)
Redux       ninguno — estado local en usePhotoAnalysis
Pinta       banner "Lolo está analizando la foto…" y pre-llena el formulario
```

**Respuesta** ([aiPhoto.ts:4-9](../src/services/api/aiPhoto.ts#L4-L9)):

```json
{ "data": { "species": "perro", "urgency": "critico",
            "description": "Perro mediano, herida en pata trasera…",
            "tags": ["herido", "asustado"] } }
```

Cómo se aplica ([report.tsx:184-209](../src/app/(main)/report.tsx#L184-L209)):

| Campo IA | Destino | Se pisa si el usuario ya editó |
|---|---|---|
| `urgency` | selección de urgencia | **sí, siempre** |
| `species` | selección de especie | **sí, siempre** |
| `description` | textarea | no (`userEditedDesc`) |
| `description` recortada a 35 car. | título | no (`userEditedName`) |
| `tags` | chips | sí, si hay match |

🔴 **Hoy** — dos problemas de contrato:

1. El campo del archivo es **`photo`** aquí ([aiPhoto.ts:20](../src/services/api/aiPhoto.ts#L20)) pero **`photos`** en creación y evolución ([upload.ts:44](../src/services/api/upload.ts#L44)).
2. `mapAiTags` traduce `con_collar` → `"Con collar"` ([report.tsx:109-120](../src/app/(main)/report.tsx#L109-L120)) y **eso es lo que se envía al crear**. La IA habla snake_case, el formulario habla labels en español. El viaje de ida y vuelta no cierra.

### Paso 4.2 · Publicar el reporte

```
Pide        POST /cases    multipart/form-data
Muta        crea el caso en estado `avistado`
Emite       zone:newCase a zone:{geohash}
Redux       upsertCase(RescueCase)
Pinta       router.replace('/(main)/home')
```

**Campos del form** ([buildCaseForm.ts:14-31](../src/services/api/buildCaseForm.ts#L14-L31)):

```
title        text     obligatorio, máx 40 car.
description  text     se OMITE el campo si está vacío
urgency      text     critico | urgente | observacion
species      text     perro | gato | otro
location     text     STRING JSON: {"lat":10.9447,"lng":-74.7713}
address      text     se omite si está vacío
tags         text ×N  repetido: tags=Herido&tags=Asustado
photos       file     JPEG 1600px q0.8
```

**Respuesta 201** → `{ data: BackendCase }` completo. El cliente hace `upsertCase` y navega, así que el caso debe llegar con `id`, `photoUrls` y `status`.

✅ **Corregido estáticamente** — `assertPhotoSize` usa la API nueva de SDK 54,
`new File(uri).size`, y el error por exceder 5 MB ya queda fuera del `catch`
([upload.ts:55-72](../src/services/api/upload.ts#L55-L72)). Además las subidas
usan 60 s y el análisis de imagen 30 s, en lugar del timeout JSON de 15 s
([constants.ts:10-21](../src/services/constants.ts#L10-L21)).

🟡 **Límite del arreglo** — la validación del dispositivo es solo UX. Una URI
ilegible puede producir tamaño `0` y continuar; el backend sigue obligado a
validar bytes reales, MIME, dimensiones y a responder `413` o `422`.

---

# 5 · Detalle del caso

[`src/app/(main)/case/[id]/index.tsx`](../src/app/(main)/case/[id]/index.tsx) · [`useCaseDetail`](../src/features/case/useCaseDetail.ts)

### Paso 5.1 · Cargar

```
Entra con   params { id }
Pide        GET /cases/:id   en cada focus (useCaseDetail.ts:53-57)
Redux       upsertCase(RescueCase)  ← stale-while-revalidate
Pinta       hero, dirección, descripción, timeline, mapa mini, barra inferior
```

Estrategia: si el caso ya está en el store (cargado por el mapa) se muestra de inmediato y el fetch va en background. Si el fetch falla y ya había dato, se conserva el dato viejo.

`GET /cases/:id` es la **única** fuente de `timeline[]` y de `rescuers[]` enriquecidos.

🔴 **Hoy** — `fetchCase` no tiene `AbortController` ni flag de cancelación ([useCaseDetail.ts:37-50](../src/features/case/useCaseDetail.ts#L37-L50)), y hay tres listeners de socket que lo disparan ([useCaseDetail.ts:71-73](../src/features/case/useCaseDetail.ts#L71-L73)). Una ráfaga de eventos lanza 2-3 GET paralelos: si el más viejo resuelve último, **el estado retrocede en pantalla** de "Rescatado" a "En camino". Y un refresh fallido sobre un caso ya cargado es **invisible** — el error solo se pinta cuando no hay caso ([index.tsx:223](../src/app/(main)/case/[id]/index.tsx#L223)).

### Paso 5.2 · Presencia en vivo

```
Emite (C→S) case:join  { caseId: number }   al montar
            case:leave { caseId: number }   al desmontar
Recibe      case:viewersCount { caseId, count }
Redux       ninguno — useState local (index.tsx:141)
Pinta       badge "EN VIVO" en el header + tarjeta de avatares apilados
```

🔴 **Hoy** — tres cosas:

1. Si el socket es `null` al montar, el efecto retorna sin suscribirse y las deps `[id, bumpScale]` no vuelven a correr: **viewers muerto el resto de la vida de la pantalla**.
2. Una vez que llega un número, `viewers ?? caseItem.viewers` ([index.tsx:278](../src/app/(main)/case/[id]/index.tsx#L278)) hace que el valor local gane **para siempre**. Si el socket se cae, el contador queda congelado con el punto rojo parpadeando.
3. Los avatares son falsos: `Avatar name={`V${i+1}`}` ([index.tsx:362-366](../src/app/(main)/case/[id]/index.tsx#L362-L366)) pinta "V1..V4", sin relación con quién está mirando.

### Paso 5.3 · "Yo lo rescato" → `en_camino`

```
Pide        POST /cases/:id/coming     SIN BODY
Muta        registra al usuario como rescatista; status → en_camino
Emite       case:newComing + case:statusChanged al room case:{id}
Redux       ninguno inmediato — solo useState `going` (index.tsx:139)
Pinta       el botón pasa a "¡Vas en camino!" en verde
```

🔴 **Hoy** — el defecto más grave de toda la app:

```ts
try  { await api.cases.markComing(id); setGoing(true); }
catch { setGoing(true); }                    // ← index.tsx:591
```

**El `catch` hace exactamente lo mismo que el `try`.** Sin red, con 401 o con 500, la UI declara "¡Vas en camino!" y alguien sale a la calle creyendo estar registrado. Nadie en el servidor lo ve. En el siguiente focus el efecto de sincronización ([index.tsx:197-203](../src/app/(main)/case/[id]/index.tsx#L197-L203)) devuelve el botón a "Yo lo rescato" sin ninguna explicación.

Además el POST **no manda body**, aunque la UI pinta "{modo} · llega en {eta}" ([index.tsx:395-398](../src/app/(main)/case/[id]/index.tsx#L395-L398)). Esos campos nunca se llenan.

🎯 **Objetivo** — el `catch` muestra el error real; el POST manda `{ etaSeconds, travelMode }`; se agrega `DELETE /cases/:id/coming` y el CTA "Ya no puedo ir".

### Paso 5.4 · Puerta a la evolución

```
Pinta   enlace "Ver evolución de {nombre} →"   index.tsx:477-489
        visible si status ∈ { rescatado, hogar_temporal, adoptado }
```

**Esta puerta está bien construida**: usa `router.push` (no destruye la pantalla) y depende del **estado real del caso**, no de un flag local.

🔴 **Hoy** — está apagada, porque ningún código del cliente produce esos tres estados. Ver §6.4.

### Paso 5.5 · Donaciones

La tarjeta aparece en `en_rescate` y `rescatado`
([index.tsx:276](../src/app/(main)/case/[id]/index.tsx#L276)).

🔴 **Hoy** — todo su contenido es fijo: meta `$450.000`, recaudado `$180.000`,
23 personas y una barra visual predefinida
([index.tsx:548-567](../src/app/(main)/case/[id]/index.tsx#L548-L567)). El botón
“Donar · desde $5.000” no tiene `onPress`, no existe servicio de pagos y el
backend no aporta campaña, moneda, beneficiario ni conteos.

🎯 **Objetivo** — campaña opcional por caso, montos en centavos, checkout
alojado por un proveedor y confirmación exclusiva por webhook. El cliente nunca
declara una donación exitosa por volver del navegador; refresca la campaña o
espera `case:donationChanged`.

---

# 6 · Rescate activo

[`src/app/(main)/case/[id]/rescue.tsx`](../src/app/(main)/case/[id]/rescue.tsx)

### Paso 6.1 · Al montar → `en_rescate`

```
Pide        POST /cases/:id/coming
            POST /cases/:id/arrived      secuencial, mismo try
            GET  /cases/:id              refresco
            GET  /ai/plan/:caseId        404 → plan por defecto local
Muta        status → en_rescate
Emite       case:statusChanged
Redux       upsertCase(caso) + setPlan(plan) | initPlan(caseId)
Pinta       header "EN RESCATE" + tabs Chat / Plan
```

Los tres POST se repiten **en cada montaje** ([rescue.tsx:313-326](../src/app/(main)/case/[id]/rescue.tsx#L313-L326)): entrar, salir y volver los dispara de nuevo. De ahí que la idempotencia no sea opcional.

🔴 **Hoy** — si `markComing` falla, `markArrived` y el refresco **no se ejecutan** (mismo `try`), pero el `finally` apaga `arriving` igual y la pantalla se presenta como rescate activo ([rescue.tsx:321-325](../src/app/(main)/case/[id]/rescue.tsx#L321-L325)).

### Paso 6.2 · Plan de 5 pasos

```
Pide        GET   /ai/plan/:caseId              al montar
            PATCH /ai/plan/:caseId/:stepId      { status: 'done' }  fire-and-forget
Redux       advanceStep(caseId) | skipStep({ caseId, stepId })
Pinta       nodos con estado done/active/next/pending/skipped + barra de progreso
```

**Shape del plan** ([plan.ts:12-20](../src/services/api/plan.ts#L12-L20)):

```json
{ "data": { "caseId": 42, "userId": 15, "currentStep": 1,
            "steps": [ { "id": "approach", "title": "…", "description": "…",
                         "icon": "hand", "status": "done" } ],
            "updatedAt": "…" } }
```

`icon` debe estar en `{hand, eye, shield, vet, run}`; `status` en `{done, active, next, pending, skipped}`; `currentStep` es índice base 0.

🔴 **Hoy** — quedan dos divergencias activas:

1. `advanceStep` despacha a Redux **primero** y el `PATCH` va después sin
   verificar; `planApi.updateStep` traga cualquier error
   ([plan.ts:56-65](../src/services/api/plan.ts#L56-L65)). Redux queda
   adelantado respecto al servidor y la divergencia sobrevive a reinicios.
2. `handleSkip` ([rescue.tsx:347-350](../src/app/(main)/case/[id]/rescue.tsx#L347-L350))
   **no hace ninguna llamada HTTP**. El estado `skipped` nunca sale del
   dispositivo.

✅ **Corregido estáticamente** — el tercer problema de la auditoría original ya
no aplica: los planes están indexados por `(userId, caseId)` y la migración
descarta los planes antiguos que no se pueden atribuir de forma segura
([rescuePlanSlice.ts:48-55](../src/store/slices/rescuePlanSlice.ts#L48-L55),
[:181-197](../src/store/slices/rescuePlanSlice.ts#L181-L197)).

### Paso 6.3 · Chat con Lolo

```
Emite (C→S) ai:rescueStart { caseId, location{lat,lng,address}, caseContext? }
            ai:chat        { caseId, message, history[] }
Recibe      ai:start → ai:chunk×N → ai:done   |   ai:error   |   ai:history
Pide        GET  /cases/:id/conversation           404 = primera vez
            POST /cases/:id/conversation/messages  background, errores ignorados
Redux       prependMessage / appendMessage / markGreeted (chatSlice, PERSISTIDO)
```

El saludo automático solo se dispara si: hay `caseId`, el hilo no fue saludado, y no hay mensajes previos ([rescue.tsx](../src/app/(main)/case/[id]/rescue.tsx) vía [useAiChat.ts:278-311](../src/realtime/useAiChat.ts#L278-L311)).

**`ai:done.messageId` es el mecanismo de deduplicación** ([useAiChat.ts:161-164](../src/realtime/useAiChat.ts#L161-L164)): el cliente solo persiste el mensaje por REST si el evento **no** trae `messageId`. Si el servidor ya lo guardó y no lo manda, queda duplicado.

🔴 **Hoy** — el historial entra por **dos vías sin deduplicar**: `getConversation` por REST ([useAiChat.ts:237-263](../src/realtime/useAiChat.ts#L237-L263)) y el evento `ai:history` ([useAiChat.ts:167-192](../src/realtime/useAiChat.ts#L167-L192)). Ambas hacen `appendMessage` sin comparar contra lo que ya está. Si ambas corren, cada burbuja aparece dos veces y `keyExtractor` genera claves duplicadas. Y como `messages.length > 0` corta el fetch ([useAiChat.ts:232](../src/realtime/useAiChat.ts#L232)), el hilo local **nunca se reconcilia** con el servidor después de la primera sesión.

También: `sendMessage` prepende el mensaje del usuario a un hilo persistido antes de cualquier confirmación; si llega `ai:error`, ese mensaje **no se elimina** y queda huérfano para siempre.

El chat también participa en la carrera de conexión: el efecto que registra
`ai:start/chunk/done/error/history` retorna si el singleton todavía es `null`
([useAiChat.ts:120-123](../src/realtime/useAiChat.ts#L120-L123)). El saludo sabe
esperar un evento `connect` **solo si el objeto socket ya existe**
([useAiChat.ts:285-309](../src/realtime/useAiChat.ts#L285-L309)); no reacciona a
que el layout cree el singleton después. En ese orden de montaje, la pantalla
puede quedar sin listeners y sin saludo.

### Paso 6.4 · "Completar rescate" → ✂️ **aquí se rompe el flujo**

```
Debería     POST /cases/:id/rescue
            Muta   cases.rescued_at = now(); care_anchor_at = now()
                   participantes en_sitio → completado
            Emite  case:statusChanged { newStatus: 'rescatado' } + case:rescued
            Redux  upsertCase(status='rescatado')
            Pinta  detalle: pill "Rescatado" + enlace "Ver evolución"
```

**Lo que hace de verdad** ([rescue.tsx:339-345](../src/app/(main)/case/[id]/rescue.tsx#L339-L345)):

```ts
dispatch(advanceStep(id));                              // Redux local
if (currentStep) planApi.updateStep(id, currentStep.id, 'done');  // PATCH del plan
```

**Nunca llama `casesApi.markRescued(id)`.** El método existe en [`cases.ts:38`](../src/services/api/cases.ts#L38) y **ninguna pantalla lo invoca**. Igual con `markFoster` y `markAdopted`.

Consecuencias en cadena:

| Efecto | Dónde se ve |
|---|---|
| El caso se queda en `en_rescate` para siempre | mapa, detalle, contexto de la IA |
| La barra "Yo lo rescato" nunca se oculta | `HIDDEN_BAR_STATUSES` ([index.tsx:75](../src/app/(main)/case/[id]/index.tsx#L75)) nunca se cumple |
| La tarjeta de donación sigue visible | [index.tsx:276](../src/app/(main)/case/[id]/index.tsx#L276) |
| El enlace a evolución del detalle no aparece | [index.tsx:477](../src/app/(main)/case/[id]/index.tsx#L477) |
| `hogar_temporal` y `adoptado` son estados que la UI **sabe pintar pero no sabe producir** | [index.tsx:47-64](../src/app/(main)/case/[id]/index.tsx#L47-L64) |

**El parche que existe hoy:** cuando los 5 pasos del plan quedan `done` o `skipped`, aparece un CTA a evolución ([rescue.tsx:473-493](../src/app/(main)/case/[id]/rescue.tsx#L473-L493)) que usa **`router.replace`** ([rescue.tsx:378](../src/app/(main)/case/[id]/rescue.tsx#L378)). Eso destruye la pantalla de rescate: al volver desde evolución caes en el detalle, que sigue mostrando `en_rescate` y no tiene el enlace. **La galería queda inalcanzable tras la primera salida**, salvo que rehagas todo el plan.

Es un condición 100% cliente: no requiere backend ni que el estado cambie. Por eso el parche funciona y la puerta buena no.

---

# 7 · Chat standalone

[`src/app/(main)/chat.tsx`](../src/app/(main)/chat.tsx)

Mismo `useAiChat` que el tab de rescate, pantalla aparte.

```
Entra con   params { caseId?, lat?, lng?, address? }
Redux       lee selectCaseById para armar caseContext (chat.tsx:192-202)
Pinta       burbujas + VetCardList
```

Se entra desde el banner de caso propio, el botón de chat de la barra inferior, y el botón por rescatista en camino ([index.tsx:265-275](../src/app/(main)/case/[id]/index.tsx#L265-L275), [:401-409](../src/app/(main)/case/[id]/index.tsx#L401-L409)).

Diferencia con el tab de rescate: aquí solo se renderizan **vet cards**, no foster cards.

🔴 **Hoy** — si el caso no está en Redux (deep link, store limpio), `caseContext` es `undefined` y la IA responde sin saber de qué animal se habla. El servidor debería poder recuperar el contexto por `caseId`.

---

# 8 · Evolución y cierre del ciclo

[`src/app/(main)/case/[id]/evolution.tsx`](../src/app/(main)/case/[id]/evolution.tsx)

### Paso 8.1 · Cargar la galería

```
Pide        GET /cases/:id/timeline      → EvolutionPhoto[]
Pinta       mosaico de fotos con píldora "Día N"
```

**Shape** ([cases.ts:42-45](../src/services/api/cases.ts#L42-L45)):

```json
{ "data": [ { "day": 1, "tag": "Primer día", "uri": "https://…",
              "caption": null, "big": true } ] }
```

⚠️ **Colisión de nombres.** Hay dos cosas llamadas "timeline":

| Nombre | Qué es | Dónde |
|---|---|---|
| `BackendCase.timeline[]` | bitácora de **eventos** | embebido en `GET /cases/:id` |
| `GET /cases/:id/timeline` | galería de **fotos** | endpoint aparte |

🔴 **Hoy** — cuatro defectos apilados:

1. `USE_MOCK_TIMELINE = true` ([evolution.tsx:50](../src/app/(main)/case/[id]/evolution.tsx#L50)) hace `setPhotos(DEMO_PHOTOS); return;` **antes** de tocar el endpoint. `getTimeline` no se llama jamás.
2. Aunque se apague el flag, el map inyecta `localSource: MOCK_IMAGES.astro1` en **cada** item del backend ([evolution.tsx:256-259](../src/app/(main)/case/[id]/evolution.tsx#L256-L259)) y `MosaicCell` prioriza `localSource` sobre `uri`. Se verían N celdas con la misma foto de demo.
3. El empty state es **código muerto**: `photos` siempre cae a `DEMO_PHOTOS` y el `catch` fuerza `timelineError = false` ([evolution.tsx:264-266](../src/app/(main)/case/[id]/evolution.tsx#L264-L266)).
4. `dayCount = 12` está fijo ([evolution.tsx:232](../src/app/(main)/case/[id]/evolution.tsx#L232)); el header dice "Día 12 · ciclo casi completo" para cualquier caso.

Los comentarios de la comunidad, los avatares y el "María, Carlos y 118 más" también son fijos ([evolution.tsx:35-39](../src/app/(main)/case/[id]/evolution.tsx#L35-L39), [:62-68](../src/app/(main)/case/[id]/evolution.tsx#L62-L68), [:405-407](../src/app/(main)/case/[id]/evolution.tsx#L405-L407)).

### Paso 8.2 · Subir foto de evolución

```
Pide        POST /cases/:id/evolution   multipart { photos: File, caption?: string }
Pinta       recarga la galería
```

🔴 **Hoy** — los resultados están **invertidos** ([evolution.tsx:276-294](../src/app/(main)/case/[id]/evolution.tsx#L276-L294)):

```ts
try   { await addEvolutionPhoto(...); await loadTimeline(); }  // recarga el MOCK → la foto desaparece
catch { setPhotos(prev => [...prev, { day: inventado, uri }]); } // solo aquí se ve
```

**La foto solo aparece si la subida falla.**

### Paso 8.3 · Cerrar el ciclo

```
Pide        POST /cases/:id/close   { finalPhoto, caption }
Muta        debería: status → adoptado, publicar la historia
Pinta       router.replace('/(main)/home')
```

🔴 **Hoy** — `finalPhoto` es una **URI local** del dispositivo enviada como **JSON**:

```json
{ "finalPhoto": "file:///data/user/0/…/ImagePicker/abc.jpg", "caption": "…" }
```

El backend no puede resolver eso. Y el `catch` traga el error y navega a home igual ([evolution.tsx:302-306](../src/app/(main)/case/[id]/evolution.tsx#L302-L306)): **el usuario siempre ve éxito**, el caso nunca se cierra.

🎯 **Objetivo revisado** — los bytes siempre se suben mediante multipart a
`media`, `updates` o `stories`. `close` pasa a JSON y no exige foto: valida
destino, custodia y pendientes. Publicar una historia y cerrar el caso son
operaciones independientes.

---

# Divergencias de estado

Problemas transversales, ordenados por daño real al usuario.

### 1 · Los contadores no pueden bajar

[`mergeRescueCase.ts:15-18`](../src/utils/mergeRescueCase.ts#L15-L18):

```ts
coming:      incoming.coming.length > 0 ? incoming.coming : existing.coming,
comingCount: incoming.coming.length > 0 ? incoming.comingCount : existing.comingCount,
```

El servidor devuelve `rescuers: []` legítimamente cuando todos cancelaron. El merge lo interpreta como "no vino la información" y conserva la lista vieja. `0` es un valor imposible.

**Consecuencia:** la tarjeta ámbar "3 rescatistas van en camino" queda visible con nombres de gente que ya no va, y cada usuario nuevo que abre el caso decide no acudir porque "ya hay quien vaya". **Es el fallo que más daño hace a la misión del producto.** Agrava que `case:cancelComing` está tipado ([socketClient.ts:21](../src/realtime/socketClient.ts#L21)) pero **no hay ningún listener** en todo el repo, ni endpoint `DELETE /coming`.

Mismo patrón en `timeline` (nunca encoge: un evento moderado queda para siempre) y en `viewers` (con `incoming.viewers` hardcodeado a `0`, la rama `existing` se toma **siempre**).

🎯 **Objetivo — merge por autoridad, no por vacío.** `adaptBackendCase` recibe el origen: `detail` es autoritativo y **reemplaza**; `list` es parcial y conserva lo que no trae.

### 2 · ✅ La sesión ya no sobrevive al cambio de usuario

El cierre manual y el cierre forzado por un refresh fallido convergen en
`purgeSession()` ([useAuth.ts:100-104](../src/hooks/auth/useAuth.ts#L100-L104),
[httpClient.ts:105-108](../src/services/httpClient.ts#L105-L108)):

| Qué | Logout manual | Logout forzado (401) |
|---|---|---|
| `auth` | ✅ reset del root reducer | ✅ reset del root reducer |
| `chat` persistido | ✅ `persistor.purge()` | ✅ `persistor.purge()` |
| `rescuePlan` persistido | ✅ `persistor.purge()` | ✅ `persistor.purge()` |
| `cases` en memoria | ✅ reset del root reducer | ✅ reset del root reducer |
| tokens y `userData` sueltos | ✅ borrados | ✅ borrados |

**Pendiente de QA:** ejecutar ambos escenarios en un dispositivo y verificar que
MMKV no reescriba una instantánea anterior tras la navegación.

### 3 · ✅ El token refrescado vuelve a Redux

Después de escribir ambos tokens en storage, el interceptor despacha
`tokensRefreshed` **antes** de liberar las solicitudes en cola
([httpClient.ts:86-101](../src/services/httpClient.ts#L86-L101)). Como
`useSocket` depende de `auth.token`, el cambio destruye el socket obsoleto y
crea uno con el JWT nuevo ([useSocket.ts:13-33](../src/realtime/useSocket.ts#L13-L33),
[socketClient.ts:72-86](../src/realtime/socketClient.ts#L72-L86)).

**Pendiente de QA:** confirmar con un token de vida corta que el servidor acepta
la reconexión y que las pantallas se vuelven a suscribir; hoy esa última parte
sigue rota aunque el socket nuevo sí se cree.

### 4 · Tiempos congelados

`relativeTime` se evalúa **una sola vez**, al parsear la respuesta ([caseAdapter.ts:9-17](../src/services/api/adapters/caseAdapter.ts#L9-L17)), y el resultado se guarda como string en Redux. No hay ticker ni recálculo.

| Campo | Tipo hoy | Debería ser |
|---|---|---|
| `RescueCase.ago` | `"hace 2 h"` | `createdAt` ISO |
| `CaseTimelineEvent.t` | `"hace 4 min"` | `occurredAt` ISO |
| `CaseComing.eta` | `"4 min"` | `etaSeconds: 240` |
| `RescueCase.distance` | `''` siempre | `distanceM: 800` |
| `EvolutionPhoto.day` | número inventado | derivado de `careAnchorAt` |

El backend **sí manda** `createdAt` en ISO ([backendCase.ts:46](../src/types/backendCase.ts#L46)); el timestamp se descarta en la capa de adaptación. Con la pantalla abierta 40 minutos sigue diciendo "hace 2 min", y el ETA "llega en 4 min" nunca cuenta hacia atrás.

### 5 · `String(undefined)` no es nullish

[`caseAdapter.ts:102`](../src/services/api/adapters/caseAdapter.ts#L102) hace `reporterId: String(raw.reporterId)`. Si el backend no manda el campo, se persiste el string literal `"undefined"`, que **no es nullish**, así que el fallback `??` de [`mergeRescueCase.ts:20`](../src/utils/mergeRescueCase.ts#L20) nunca corre.

**Consecuencia:** `isOwnCase` falla y el reportante ve el botón "Yo lo rescato" en su propio caso.

### 6 · Código muerto con lógica que hace falta

| Archivo | Estado | Qué se pierde |
|---|---|---|
| [`MapBottomSheet.tsx`](../src/features/map/MapBottomSheet.tsx) | no lo importa nadie | **El único lugar con UX post-rescate en el mapa**: oculta "Voy por él" si el caso está rescatado y cambia el CTA a "Ver historia". `MapSelectedCard`, que sí se usa, nunca lee `status` |
| [`PlannerStep.tsx`](../src/components/ui/PlannerStep.tsx) | no lo importa nadie | `rescue.tsx` reimplementa el render de pasos inline con estilos duplicados |
| [`mocks/cases.ts`](../src/mocks/cases.ts) | solo se auto-referencia | — |
| `markRescued` · `markFoster` · `markAdopted` | definidos, sin consumidores | **La mitad de la máquina de estados** |

---

# Resumen: dónde se rompe, en orden

1. **[rescue.tsx:339-345](../src/app/(main)/case/[id]/rescue.tsx#L339-L345)** — "Completar rescate" no llama `markRescued`. El caso nunca sale de `en_rescate`. **Causa raíz de todo lo demás.**
2. **[index.tsx:477-489](../src/app/(main)/case/[id]/index.tsx#L477-L489)** — la puerta buena a la evolución está apagada por consecuencia directa de (1).
3. **[rescue.tsx:378](../src/app/(main)/case/[id]/rescue.tsx#L378)** — el parche usa `router.replace` y deja la galería huérfana.
4. **[evolution.tsx:50](../src/app/(main)/case/[id]/evolution.tsx#L50)** — `USE_MOCK_TIMELINE` desconecta el endpoint.
5. **[evolution.tsx:256-259](../src/app/(main)/case/[id]/evolution.tsx#L256-L259)** — apagar el flag no alcanza: `localSource` pisa las fotos reales.
6. **[evolution.tsx:276-294](../src/app/(main)/case/[id]/evolution.tsx#L276-L294)** — la foto subida se ve solo si la subida falla.
7. **[evolution.tsx:296-308](../src/app/(main)/case/[id]/evolution.tsx#L296-L308)** — el cierre manda una URI local y finge éxito.
8. **[mergeRescueCase.ts:15-18](../src/utils/mergeRescueCase.ts#L15-L18)** — el contador de rescatistas no puede volver a cero.
9. **[index.tsx:591](../src/app/(main)/case/[id]/index.tsx#L591)** — el `catch` le miente al rescatista.
10. **[MapScreen.tsx:128-151](../src/features/map/MapScreen.tsx#L128-L151)**,
    **[index.tsx:170-194](../src/app/(main)/case/[id]/index.tsx#L170-L194)** y
    **[useAiChat.ts:120-123](../src/realtime/useAiChat.ts#L120-L123)** — un
    socket que conecta o se renueva tarde no recupera las suscripciones de zona,
    presencia ni streaming.

**Arreglar (1) enciende sola la puerta (2) y deja borrar el parche (3).** Es la palanca más barata del conjunto.

---

# Complemento · lo que faltaba en el recorrido original

La primera versión seguía muy bien el camino feliz principal, pero no dejaba
cerrados cinco aspectos necesarios para implementar el producto: los límites
entre pantallas, la autoridad de cada dato, los caminos alternos, la conducta
ante fallos y la traza exacta de cada mutación. Esta sección los vuelve
explícitos.

## A · Contrato de navegación entre pantallas

| Origen | Destino | Parámetros | Autoridad al llegar | Riesgo actual |
|---|---|---|---|---|
| Bootstrap | Login o mapa | ninguno | Redux auth después de storage | dos mecanismos de hidratación |
| Login | Mapa | ninguno | `/auth/me` + Redux | el modo exploración no tiene dataset local |
| Mapa | Cámara | ninguno | `useLocation` local | puede usar Barranquilla sin avisar |
| Cámara | Reporte | `photoUri`, `lat`, `lng`, `address` como strings | URI local + params de ruta | no se valida que lat/lng sean finitos |
| Reporte | Mapa | ninguno | `POST /cases` y `upsertCase` | el caso creado no queda seleccionado |
| Mapa | Detalle | `id` | `GET /cases/:id`; Redux solo es caché | el listado puede borrar el caso |
| Detalle | Rescate | `id` | backend para estado; plan y chat por usuario | el CTA local puede mentir |
| Detalle o rescate | Chat | `caseId`, `lat`, `lng`, `address` | conversación del servidor | deep link sin Redux pierde contexto |
| Rescate o detalle | Evolución | `id` | media y caso del servidor | hoy usa mocks y `replace` |
| Workspace | Mis casos o mismo caso cerrado | `id` | cierre confirmado por servidor | hoy navega a home incluso si falla |

**Regla objetivo:** los parámetros de ruta solo identifican el recurso y
aportan una mejora optimista. Ninguna pantalla debe depender de que la anterior
haya dejado el objeto completo en Redux. Con un deep link que solo contenga
`caseId`, detalle, rescate, chat y evolución deben poder reconstruirse.

## B · Quién es dueño de cada dato

| Dato | Fuente de verdad objetivo | Caché o proyección permitida | Nunca debe ser autoridad |
|---|---|---|---|
| Sesión y usuario | backend + tokens válidos | Redux y storage seguro | params de ruta |
| Estado del caso | transacción del backend | Redux por `version` | flag local `going` |
| Participantes y contador | `case_participants` | snapshot REST + evento socket con `seq` | “si el array está vacío, conserva el anterior” |
| Presencia | servidor Socket.IO, efímera | estado local con vencimiento | Redux persistido |
| Eventos | `case_events` ordenado por `seq` | página local | strings ya formateados |
| Plan | backend por `(caseId, userId)` | Redux reemplazable | avance optimista sin rollback |
| Asistente con Lolo | backend por `(caseId, userId)` | Redux deduplicado por `messageId` | `history[]` enviado por el cliente |
| Coordinación del equipo | thread del caso + membresía | mensajes normalizados y cursor de lectura | chat de IA o comentarios públicos |
| Actualizaciones y tareas | `case_updates` y `case_tasks` | stores por id + ids por caso | una foto suelta o timer local |
| Bandeja `Mis casos` | proyección server-side por usuario | ids por bucket y `nextAction` | un único `currentCase` |
| Fotos | `case_media` | CDN y caché de `expo-image` | URI `file://` después de subir |
| Día de evolución | `careAnchorAt` + `media.createdAt` | cálculo de UI | `day = 12` fijo |
| Distancia y ETA | metros, segundos y timestamps crudos | formateo del cliente | `"800 m"` o `"4 min"` persistidos |
| Capacidades de acción | backend por usuario y caso | lista `capabilities[]` del detalle | comparaciones dispersas de ids |

## C · Caminos de producto ausentes

Estos no son casos extremos: son ramas normales del rescate y tienen que existir
para que la máquina de estados sea operable.

| Rama | Estado actual | Comportamiento objetivo v2 |
|---|---|---|
| Ya no puedo ir | no hay CTA ni endpoint usado | `DELETE /cases/:id/coming`; el contador puede bajar a cero |
| Llegué sin haber marcado “voy” | depende de dos POST secuenciales | `/arrived` crea el participante implícitamente |
| Rescate terminado | botón solo avanza el plan local | `POST /cases/:id/rescue` y respuesta con caso actualizado |
| Hogar temporal | método API sin consumidor | CTA condicionado por `capabilities` + `POST /foster-home` |
| Adopción | método API sin consumidor | CTA/formulario + `POST /adopted` |
| No se encontró o fue falsa alarma | no existe en UI | `POST /resolve` con `resolution`; no ampliar `status` |
| Acción incorrecta | no existe | `POST /reopen` con ventana y autorización explícitas |
| Evolución sin fotos | empty state muerto | lista vacía real y CTA de primera foto |
| Cierre sin adopción | UI lo trata como “final feliz” | cerrar exige un destino/desenlace; publicar historia es opcional y no inventa adopción |
| Compartir historia | botón de header sin `onPress` | habilitar solo con `story.publicUrl` confirmado |
| Notificación recibida | paquete instalado, sin registro ni handler | token por dispositivo + deep link al caso |
| Reconexion después de perder eventos | refetch oportunista | `lastEventSeq` + `GET /events?afterSeq=` |
| Deep link con store vacío | detalle puede cargar; chat no | todas las pantallas recuperan contexto por `caseId` |

## D · Conducta de fallos por pantalla

| Paso | Conducta actual | Conducta mínima correcta |
|---|---|---|
| GPS negado | usa Barranquilla sin explicarlo | aviso persistente, mapa exploratorio y bloqueo de publicación hasta confirmar ubicación |
| Captura o galería | el `catch` de cámara es silencioso | error visible y opción de reintentar |
| Análisis IA | formulario sigue disponible | correcto; además conservar cambios manuales de todos los campos |
| Publicar reporte | pinta el error del servidor | mantener formulario y foto; reintento con la misma `Idempotency-Key` |
| Cargar detalle | conserva dato viejo, pero oculta error si ya había caso | banner “No se pudo actualizar” sin borrar el snapshot |
| “Yo lo rescato” | éxito local incluso con error | no mutar el CTA; mostrar error y ofrecer reintento |
| Entrar a rescate | oculta los fallos de `coming` y `arrived` | bloquear el modo activo hasta confirmar `en_rescate`, o mostrar estado degradado explícito |
| Marcar o saltar paso | UI avanza aunque el PATCH falle | reemplazar con respuesta del servidor o revertir |
| Enviar chat | mensaje local queda huérfano | estado `sending/failed/sent` por `clientMessageId` y botón de reintento |
| Subir evolución | la foto se agrega solo si falla | placeholder optimista y reemplazo por `Media` confirmado |
| Cerrar ciclo | siempre navega a home | navegar solo con `2xx`; conservar modal y foto si falla |
| Socket desconectado | contadores quedan congelados | marcar datos en vivo como desconectados y resincronizar por `seq` |

## E · Recorrido objetivo, transacción por transacción

Las rutas completas y sus schemas están en
[`backend-contract-v2.md`](backend-contract-v2.md). Esta es la secuencia que
debe poder ejecutarse sin mocks:

1. `POST /auth/login` y `GET /auth/me` establecen una identidad única.
2. `GET /cases/nearby?lat=&lng=&radiusM=` devuelve resúmenes con
   `cover`, `distanceM`, `comingCount`, `status` y `version`.
3. `POST /cases` crea atómicamente caso, reportante, foto inicial y evento
   `reporte`; la misma transacción asigna `lastEventSeq = 1`.
4. `POST /cases/:id/coming` hace upsert del rescatista y devuelve el caso
   actualizado. Repetirlo no duplica participante ni evento.
5. `DELETE /cases/:id/coming` cancela y recalcula el estado. Si era el último,
   `en_camino` vuelve a `avistado`.
6. `POST /cases/:id/arrived` deja al participante `en_sitio` y deriva
   `en_rescate`, incluso si `coming` no quedó registrado.
7. `PUT /cases/:id/rescue-plan` crea o devuelve el plan del usuario.
8. `PATCH /cases/:id/rescue-plan/steps/:stepId` persiste `done` o `skipped` y
   devuelve el plan canónico; marcar `done` el último paso puede sellar
   `rescatado` en la misma transacción.
9. `POST /cases/:id/rescue` ofrece el camino explícito e idempotente para sellar
   `rescatado`; el cliente lo llama aunque el paso final también pueda hacerlo.
10. `POST /cases/:id/media` agrega fotos `evolucion` y emite
    `case:mediaAdded`.
11. `POST /cases/:id/updates` y las rutas de tareas sostienen el seguimiento
    durante días o semanas sin inventar transiciones.
12. La coordinación grupal conserva al reportante, rescatistas y custodios en
    un thread privado distinto del asistente con Lolo.
13. `POST /cases/:id/foster-home` y `POST /cases/:id/adopted` registran actores,
    custodia y eventos; no son simples cambios de enum.
14. `POST /cases/:id/stories` publica una historia opcional sin cerrar.
15. `POST /cases/:id/close` sella el cierre después de validar destino,
    custodia y tareas. No recibe rutas locales ni cambia a `adoptado`.

## F · Matriz pantalla → contrato v2

| Pantalla o proceso | Lee | Escribe | Tiempo real |
|---|---|---|---|
| Bootstrap/login | `/auth/me` | `/auth/login`, `/auth/refresh`, `/auth/logout` | `auth:refresh` |
| Mapa | `/cases/nearby` | — | `zone:subscribe`, `zone:caseUpserted`, `zone:caseRemoved` |
| Reporte | — | `/ai/analyze-photo`, `POST /cases` | el servidor emite el caso nuevo |
| Detalle | `/cases/:id`, `/cases/:id/events`, `/cases/:id/donation-campaign` | `/coming`, `DELETE /coming`, `/resolve`, `/reopen`, sesión de checkout | presencia, participantes, estado y campaña |
| Rescate | caso, plan, conversación | `/arrived`, `/rescue`, pasos y mensajes | streaming IA + cambios del caso |
| Mis casos | `/users/me/cases` | preferencias por caso | atención, no leídos, tareas y custodia |
| Equipo | coordinación y participantes | mensajes y cursor de lectura | mensajes privados y membresía |
| Evolución | caso, `/updates`, `/media`, comentarios, reacciones | `/updates`, `/media`, `/foster-home`, `/adopted`, `/stories`, `/close` | avances, tareas, custodia, comentarios, historia y cierre |
| Push | preferencias y token local | `/devices/push-tokens` | notificación del sistema → deep link |

## G · Criterio de “flujo completo”

El flujo no está completo porque una pantalla se vea terminada. Está completo
cuando pasan estas invariantes:

- Cada acción visible tiene una mutación del servidor y solo muestra éxito
  después de una confirmación.
- Cada mutación devuelve el snapshot canónico o un evento ordenable; no obliga a
  adivinar el estado siguiente.
- Repetir una solicitud después de timeout produce el mismo resultado.
- Un contador puede aumentar y disminuir, incluido volver a cero.
- Un deep link funciona con Redux vacío.
- Perder y recuperar el socket no pierde eventos ni deja indicadores “EN VIVO”
  sobre datos congelados.
- Cambiar de usuario no conserva conversación, plan, caso ni permisos del
  usuario anterior.
- Ninguna URI local sale como si fuera una URL del backend.
- No hay datos de demo en el camino de producción.
- El caso puede recorrer `avistado → en_camino → en_rescate → rescatado →
  hogar_temporal → adoptado`, sostener coordinación y seguimiento durante días,
  publicar una historia opcional y cerrar por un destino o desenlace explícito
  sin inventar estados nuevos.
- Una persona puede participar en varios casos y saber cuál requiere atención
  sin depender de un único `currentCase`.

## H · Dependencias operativas que también bloquean el flujo

| Dependencia | Estado observado | Qué falta |
|---|---|---|
| URL REST en dispositivo | fallback `http://localhost:3000/api` | perfil por ambiente; `localhost` en un teléfono no es la máquina de desarrollo |
| URL Socket.IO | se deriva quitando `/api` | `EXPO_PUBLIC_SOCKET_URL` explícita y `wss://` en producción |
| Google Maps | existe una clave escrita en `app.json`, aunque `app.config.js` usa env | retirar y rotar la clave expuesta; configurar restricciones por app |
| Expo Push | paquete y plugin instalados, sin código de registro | `projectId` de EAS, canal Android, permisos, retry de token y handler de deep link |
| Media remota | el cliente usa `expo-image` | URLs absolutas estables o renovables; nunca rutas de storage internas |
| Backend desde red móvil | no está documentado | HTTPS, CORS/websocket upgrade, límites multipart y observabilidad |
| QA nativo | Set 1 solo tiene gates estáticos | build de desarrollo en Android/iOS y backend alcanzable |

## I · Ledger de datos, acción por acción

### I.1 Veredicto de consistencia

Sí existe un recorrido completo de pantallas, y las secciones E y F ya indican
las transacciones y endpoints objetivo. Lo que faltaba era una vista única que
permitiera seguir **el mismo dato** antes y después de cada acción sin reconstruir
la secuencia a partir de varias secciones.

| Capa auditada | Cobertura anterior | Veredicto |
|---|---|---|
| Pantalla → pantalla | completa para el camino principal y ramas conocidas | consistente como mapa funcional |
| Acción → endpoint | completa para v2 | consistente con [`backend-contract-v2.md`](backend-contract-v2.md) |
| Endpoint → cambio de tablas | descrita, pero distribuida | faltaba consolidarla |
| Respuesta/evento → Redux | parcial | el store actual no puede aplicar `version` y `seq` correctamente |
| Reintento, socket duplicado y reconexión | reglas en el contrato, no en un reducer objetivo | faltaba el algoritmo de aplicación |
| Estado anterior → estado siguiente | visible para `status`, no para todos los recursos relacionados | faltaba el ledger siguiente |

Estas son las inconsistencias estructurales más importantes entre el cliente
actual y el modelo objetivo:

| Tema | Cliente actual | Regla objetivo |
|---|---|---|
| Identificadores de caso | ruta y `RescueCase.id` usan string; REST y socket mezclan number/string | `caseId` es entero de dominio; se valida una vez al entrar desde la ruta |
| Colección de casos | `RescueCase[]` mezcla listado, detalle y datos optimistas | entidades normalizadas y `nearbyIds` separados |
| Listado vs. detalle | el mismo adapter pierde campos y después intenta fusionarlos | `CaseSummary` y campos de detalle tienen autoridad explícita |
| Arrays vacíos | algunos merges conservan el array anterior | `[]` reemplaza: significa “conocido y vacío” |
| Actualidad del snapshot | no hay `version` en Redux | nunca aplicar campos de dominio de una versión menor |
| Orden de eventos | no hay cursor persistente por caso | deduplicar y detectar huecos con `seq` |
| Datos calculados | distancia, ETA y tiempos llegan o se guardan formateados | almacenar metros, segundos e ISO; formatear al pintar |
| Plan | primero local, después intenta persistir | reemplazar por el plan canónico del servidor |
| Chat | arrays que pueden duplicar historial, optimismo y streaming | normalizar por `messageId` y correlacionar por `clientMessageId`/`requestId` |
| Media | URI local, mocks y respuestas remotas comparten shape visual | separar `LocalUpload` de `Media`; una URI `file://` nunca es entidad remota |
| Presencia | contador local sin vencimiento | proyección efímera, fuera del estado persistido |
| Donaciones | cifras fijas en detalle | campaña separada del caso; el webhook confirma el dinero |

### I.2 Estructura de estado objetivo del cliente

El contrato v2 no obliga a usar Redux, pero cualquier caché del cliente debe
conservar estas separaciones. Los `Record<number, ...>` se serializan con claves
string en JavaScript; el valor de dominio continúa siendo un entero.

```ts
type CaseDetailFields = Pick<
  CaseDetail,
  | 'location'
  | 'description'
  | 'participants'
  | 'recentEvents'
  | 'mediaPreview'
  | 'careAnchorAt'
  | 'rescuedAt'
  | 'fosteredAt'
  | 'adoptedAt'
  | 'closedAt'
  | 'closureReason'
  | 'closedBy'
  | 'storyId'
  | 'lastActivityAt'
  | 'currentCustody'
  | 'openTaskCount'
  | 'myContext'
  | 'capabilities'
>;

interface CaseRecord {
  summary: CaseSummary;
  detail: CaseDetailFields | null;
  detailVersion: number | null;
}

interface CasesStateV2 {
  byId: Record<number, CaseRecord>;
  nearbyIds: number[];
  lastSeqByCaseId: Record<number, number>;
  nearbyQuery: {
    center: { lat: number; lng: number } | null;
    radiusM: number;
    activeRequestId: string | null;
    fetchedAt: string | null;
  };
}

interface PlansStateV2 {
  byOwnerCase: Record<`${number}:${number}`, RescuePlan>;
}

interface ConversationStateV2 {
  byCaseId: Record<number, {
    conversationId: string | null;
    messagesById: Record<string, ConversationMessage>;
    orderedMessageIds: string[];
    pendingByClientMessageId: Record<string, {
      requestId: string;
      status: 'sending' | 'failed';
    }>;
    attachmentsById: Record<string, ConversationAttachment>;
    attachmentUploadsByClientId: Record<string, {
      localUri: string;
      status: 'uploading' | 'failed';
    }>;
    historyCursor: string | null;
  }>;
}

interface MediaStateV2 {
  byId: Record<string, Media>;
  idsByCaseId: Record<number, string[]>;
  nextCursorByCaseId: Record<number, string | null>;
  uploadsByClientId: Record<string, {
    localUri: string;
    status: 'queued' | 'uploading' | 'failed';
  }>;
}

interface LiveStateV2 {
  presenceByCaseId: Record<number, {
    otherViewersCount: number;
    observedAt: string;
    connected: boolean;
  }>;
}

interface CommunityStateV2 {
  commentsById: Record<string, CaseComment>;
  commentIdsByCaseId: Record<number, string[]>;
  myReactionByCaseId: Record<number, CaseReaction | null>;
}

interface DonationsStateV2 {
  // clave ausente = no consultada; null = el servidor confirmó que no existe
  campaignByCaseId: Record<number, DonationCampaign | null>;
}

interface OperationsStateV2 {
  byRequestId: Record<string, {
    scope: string;
    idempotencyKey: string | null;
    status: 'pending' | 'failed';
    errorCode: string | null;
  }>;
}
```

`detailVersion < summary.version` significa que el detalle sigue siendo útil
como caché, pero está obsoleto y debe refrescarse. No se rellena un
`CaseDetail` con campos inventados para evitar `null`.

### I.3 Regla única para aplicar datos remotos

Toda acción remota debe seguir este protocolo:

1. La pantalla produce una intención y un `requestId`; una mutación reintentable
   conserva la misma `Idempotency-Key`.
2. El cliente marca la operación como pendiente, pero no inventa el resultado
   de dominio.
3. El backend valida autorización y ejecuta el cambio, el evento y el outbox en
   una sola transacción.
4. La respuesta canónica actualiza primero la caché. Solo entonces la UI anuncia
   éxito o navega.
5. El evento Socket.IO de la misma operación puede llegar antes o después. El
   reducer lo ignora si su `seq` ya fue aplicado o si su `version` es menor.
6. Si falta un `seq`, el cliente detiene esa secuencia, recupera
   `/events?afterSeq=` y finalmente refresca el detalle.

Reglas de merge:

- Un `GET /cases/nearby` **reemplaza** `nearbyIds`, pero no borra `byId`.
- Solo la respuesta cuyo `requestId` coincide con `activeRequestId` puede
  reemplazar `nearbyIds` o `distanceM`; una respuesta tardía de una ubicación
  anterior se descarta.
- Un `zone:caseRemoved` quita el id de `nearbyIds`; no borra detalle, media,
  plan ni conversación.
- Un `CaseSummary` con versión mayor actualiza los campos de dominio del
  resumen. `distanceM`, que es una proyección de la consulta, puede actualizarse
  aun cuando la versión sea igual.
- Un `GET /cases/:id` reemplaza todos los campos de detalle, incluidos
  `participants: []`, `recentEvents: []` y `mediaPreview: []`.
- `capabilities` se reemplaza con cada detalle porque depende del usuario
  actual; nunca se conserva después de logout.
- Presencia y `otherViewersCount` caducan al desconectar. No participan en
  `seq` y excluyen al destinatario desde el backend.
- Campaña, plan, conversación y media tienen stores propios; no se incrustan
  como campos improvisados de `CaseSummary`.

### I.4 Ledger completo

Cada fila conecta una acción visible con el cambio durable y la reducción que
debe observar la siguiente pantalla.

#### Sesión y arranque

| ID | Pantalla / acción | Estado anterior | Cambio del servidor | Confirmación | Cambio local correcto |
|---|---|---|---|---|---|
| A00 | Bootstrap / restaurar | tokens quizá presentes; store vacío | ninguno; `GET /auth/me` solo valida y lee | usuario canónico o `401` | hidratar auth; ante fallo, purgar toda la sesión |
| A01 | Login / entrar | sin identidad | crea o renueva sesión y refresh token | tokens + `/auth/me` | reemplazar auth y después conectar socket |
| A02 | Interceptor / renovar | access token vencido | rota tokens según política | nuevo access token | actualizar storage y Redux antes de liberar peticiones; `auth:refresh` al socket |
| A03 | Menú / cerrar sesión | usuario y cachés activos | `POST /auth/logout` revoca el refresh token y `DELETE /devices/push-tokens/:installationId` desactiva push | ambos `204` | desconectar socket y borrar auth, casos, capacidades, planes, chat y uploads sensibles |
| A04 | Login / explorar | sin cuenta | ninguno | confirmación local | estado explorador no persistente; solo endpoints públicos, sin mutaciones ni socket privado |

#### Descubrimiento, cámara y reporte

| ID | Pantalla / acción | Estado anterior | Cambio del servidor | Confirmación | Cambio local correcto |
|---|---|---|---|---|---|
| A10 | Mapa / cargar cercanos | `nearbyIds` viejos o vacíos | ninguno | `CaseSummary[]` | upsert por `version`; reemplazar solo `nearbyIds`; actualizar proyección `distanceM` |
| A11 | Mapa / suscribir zona | ubicación autorizada | room de zona efímero | ack + `zone:caseUpserted` / `zone:caseRemoved` | upsert o quitar pin; conservar entidades fuera de la zona |
| A12 | Cámara / capturar o elegir | sin borrador o borrador previo | ninguno | URI local + metadatos del picker | crear `ReportDraft`; no crear `Media` ni URL remota |
| A13 | Reporte / analizar foto | borrador con foto | análisis no durable o trabajo temporal | sugerencia IA | llenar solo campos no editados; la sugerencia nunca es fuente de verdad |
| A14 | Reporte / publicar | `ReportDraft` válido | crea caso, reportante, media `reporte` y primer `CaseEvent` atómicamente | `201 CaseDetail`, `version` y `lastEventSeq` | guardar resumen + detalle; insertar id si cumple zona; eliminar borrador solo después del `201` |

#### Detalle, participación y rescate

| ID | Pantalla / acción | Estado anterior | Cambio del servidor | Confirmación | Cambio local correcto |
|---|---|---|---|---|---|
| A20 | Detalle / abrir o refrescar | quizá solo hay resumen | ninguno | `CaseDetail` + `ETag` | reemplazar resumen y detalle si no son más antiguos; fijar `detailVersion` |
| A21 | Detalle / entrar o salir | socket conectado | presencia efímera en room `case:{id}` | ack + `case:viewersChanged { otherViewersCount }` | actualizar solo `LiveStateV2`; al salir o desconectar marcar no conectado |
| A22 | Detalle / “Yo lo rescato” | sin participante activo | upsert participante `en_camino`; puede derivar caso a `en_camino`; crea eventos una vez | snapshot, evento y `changed` | aplicar snapshot; reemplazar participantes aunque estén vacíos en otra respuesta; registrar `seq` |
| A23 | Detalle / cancelar ida | participante activo | marca `cancelado`; puede devolver el caso a `avistado` | snapshot + `cancelo_camino` | aceptar `comingCount = 0`; no conservar el CTA optimista |
| A24 | Rescate / “Llegué” | en camino o sin participante | crea o actualiza participante a `en_sitio`; deriva a `en_rescate` | snapshot + eventos ordenados | reemplazar caso y participantes; abrir modo activo solo tras confirmación |
| A25 | Rescate / iniciar plan | caso visible, usuario autenticado | crea o devuelve plan por `(caseId,userId)` | `RescuePlan` | reemplazar `plans[owner:case]`; nunca reutilizar el plan de otro usuario |
| A26 | Rescate / completar o saltar paso | plan con paso activo | cambia el paso y deriva el siguiente; completar —no saltar— el último puede sellar rescate | plan canónico y, si aplica, caso/evento | reemplazar el plan; si falla, conservar o revertir el optimismo; aplicar también caso/evento |
| A27 | Rescate / completar rescate | caso `en_rescate` | sella `rescuedAt` y `careAnchorAt`, completa participantes y crea `rescatado` | snapshot + evento; replay seguro | actualizar caso antes de navegar a evolución |
| A28 | Chat / abrir | conversación quizá no cargada | ninguno o crea conversación vacía al primer mensaje | historial ascendente | deduplicar por `messageId`; no enviar `history[]` como autoridad |
| A29 | Chat / enviar | texto local | persiste mensaje de usuario, genera y persiste respuesta IA | ack/stream correlacionado por `requestId` y `clientMessageId` | `sending → sent` o `failed`; ensamblar chunks por índice; deduplicar `ai:done` e historial |

#### Evolución, comunidad, donación y cierre

| ID | Pantalla / acción | Estado anterior | Cambio del servidor | Confirmación | Cambio local correcto |
|---|---|---|---|---|---|
| A30 | Evolución / cargar galería | media desconocida o paginada | ninguno | página de `Media` + cursor | upsert por UUID y reemplazar/agregar ids según cursor; `[]` activa el empty state |
| A31 | Evolución / subir foto | `LocalUpload` con URI `file://` | almacena archivo, crea `Media` y evento `foto_evolucion` | `Media`, `caseVersion` y evento | reemplazar placeholder por UUID remoto; actualizar versión/`seq`; borrar URI local del store durable |
| A32 | Evolución / comentar o reaccionar | lista y reacción propias conocidas | crea comentario o hace upsert de reacción | entidad o conteos canónicos | upsert por id; no incrementar dos veces si el socket repite la operación |
| A33 | Evolución / asignar hogar temporal | caso rescatado | crea custodia, participante/eventos y sella `fosteredAt` | snapshot + eventos | reemplazar caso y participantes; estado `hogar_temporal` viene del backend |
| A34 | Evolución / marcar adopción | caso rescatado o en hogar temporal | crea adopción, cierra custodia y sella `adoptedAt` | snapshot + evento | reemplazar caso; habilitar cierre según nuevas `capabilities` |
| A35 | Detalle / donar | campaña disponible | crea sesión de checkout; el webhook posterior registra la donación | URL de checkout; después `case:donationChanged` | no subir el total al abrir checkout; reemplazar `raisedCents` y `donorCount` solo al confirmar |
| A36 | Evolución / publicar historia | capacidad `publish_story` y foto lista | sube media `historia`, crea historia y evento; no toca `closedAt` | historia + media + evento | guardar `storyId`; mantener caso activo si no estaba cerrado |
| A37 | Historia / compartir | `story.publicUrl` confirmado | ninguno | URL pública | compartir la URL; nunca una ruta local ni una pantalla inexistente |
| A38 | Detalle / resolver o reabrir | caso activo o cierre reversible | escribe/limpia `resolution` y `closedAt`; conserva historial | snapshot + eventos | retirar o reinsertar el pin según filtros; nunca inventar otro `CaseStatus` |
| A39 | Workspace / cerrar caso | destino explícito, custodia válida, sin tareas críticas y `close_case` | sella `closedAt`, razón y actor; thread pasa a lectura | caso + evento | mover a cerrados, conservar datos y navegar solo con `2xx` |

#### Push, deep link y recuperación

| ID | Proceso / acción | Estado anterior | Cambio del servidor | Confirmación | Cambio local correcto |
|---|---|---|---|---|---|
| A40 | Dispositivo / registrar push | permiso y token Expo disponibles | upsert por usuario, instalación y token | registro de dispositivo | guardar solo `installationId` y estado de registro; al logout desactivar |
| A41 | Push / abrir deep link | store puede estar vacío | ninguno | payload con `caseId` | validar id, navegar y ejecutar A20/A28/A30 según pantalla; no depender de navegación previa |
| A42 | Socket / reconectar | `lastSeqByCaseId` conocido | reautentica y vuelve a rooms | ack con eventos faltantes o refetch | aplicar en orden; ante hueco pedir eventos y detalle; presencia vuelve como dato nuevo |
| A43 | Mutación / timeout y reintento | resultado desconocido | replay de la misma `Idempotency-Key` | misma respuesta con `meta.replayed` | no duplicar evento, media, participante, comentario ni mensaje |

### I.5 Ejemplo de evolución de la estructura canónica

Las versiones y secuencias son ilustrativas; lo importante es qué estructura
cambia y que todo cambio quede confirmado por el servidor.

| Después de | Campos del caso | Recursos relacionados |
|---|---|---|
| A14 publicar | `status=avistado`, `resolution=null`, `version=1`, `lastEventSeq=1` | media inicial `reporte`; evento `reporte`; `participants=[]` |
| A22 ir al rescate | `status=en_camino`, `version=2`, `comingCount=1`, `lastEventSeq=2` | participante rescatista `en_camino`; evento `en_camino` |
| A24 llegar | `status=en_rescate`, `version=3`, `lastEventSeq=3` | mismo participante `en_sitio`; evento `llegada` |
| A27 rescatar | `status=rescatado`, `rescuedAt` y `careAnchorAt` definidos, `version=4` | participante `completado`; evento `rescatado` |
| A31 agregar evolución | estado sin cambio, `version=5`, `lastEventSeq=5` | nueva `Media(kind=evolucion)`; evento `foto_evolucion` |
| A33 hogar temporal | `status=hogar_temporal`, `fosteredAt` definido, `version=6` | custodia activa; participante de hogar; eventos de custodia |
| A34 adoptar | `status=adoptado`, `adoptedAt` definido, `version=7` | adopción completa; custodia cerrada; evento `adoptado` |
| A36 publicar historia | `status` y `closedAt` no cambian; `storyId` definido, `version=8` | media `historia`; historia pública; evento `historia_publicada` |
| A39 cerrar caso | `status` no se inventa; `closedAt`, `closureReason` y `closedBy` definidos, `version=9` | cierre auditado; evento `caso_cerrado`; coordinación en lectura |

Camino alterno: A23 puede llevar `en_camino → avistado`; A38 escribe
`resolution` sin agregar valores a `CaseStatus`. Reabrir crea un evento nuevo:
nunca elimina el evento del cierre anterior.

### I.6 Invariantes que deben convertirse en pruebas

- Abrir cualquier pantalla por deep link con el store vacío produce el mismo
  resultado que llegar navegando desde el mapa.
- Una respuesta de listado no puede borrar el detalle abierto.
- Una versión menor no pisa una mayor; la misma versión sí puede refrescar
  proyecciones de consulta como `distanceM`.
- Un array vacío confirmado elimina los elementos anteriores.
- El mismo evento, ack y respuesta pueden llegar en cualquier orden sin
  duplicar datos.
- Un salto de `seq` converge al mismo estado que un `GET /cases/:id` fresco.
- Repetir A14, A27, A31, A33, A34, A36, A39 o A43 con la misma llave no crea una
  segunda entidad ni un segundo evento.
- Cerrar sesión y entrar con otra cuenta deja `capabilities`, plan,
  conversación y operaciones pendientes del usuario anterior inaccesibles.
- Ningún mensaje de éxito, navegación final o contador optimista sobrevive a un
  error confirmado.
- La campaña de donación cambia solo después de confirmación del proveedor.
- Presencia desconectada nunca se presenta como “EN VIVO”.
- Ningún `file://`, string `"undefined"`, tiempo relativo o monto formateado se
  persiste como dato canónico.

## J · Evidencia dinámica: smoke test del reporte

El 29 de julio de 2026 se ejecutó el backend actual y se reprodujo A14 con el
multipart exacto que construye el cliente:

```text
POST /api/cases
Authorization: Bearer <access token>
Content-Type: multipart/form-data

title       Perro herido en prueba de integración
description Reporte creado por smoke test del flujo pantalla a pantalla.
urgency     urgente
species     perro
location    {"lat":10.9878,"lng":-74.7889}
address     Dirección enviada por el cliente
tags        herido
tags        asustado
photos      astro.jpeg
```

### J.1 Entorno de la prueba

| Componente | Valor |
|---|---|
| Backend | proyecto hermano `lolo-backend`, rama `main`, commit observado `a7765ef` más cambios locales previos |
| Runtime | Node.js `22.18.0` |
| Base | MySQL `8.4.3`, base aislada `lolo_smoke_20260729` |
| Arranque | overrides temporales; no se editó `.env` |
| Compilación | `npx tsc --noEmit` sin errores |
| Cliente | payload equivalente a [`buildCaseForm.ts`](../src/services/api/buildCaseForm.ts) |

El entorno normal no arrancó tal como estaba: Docker no estaba disponible,
MySQL local escuchaba en `3306` sin contraseña y `.env` apuntaba a `3307` con
otra credencial. Esto es un bloqueo operativo del equipo local, separado de los
defectos del producto.

### J.2 Camino feliz confirmado

El primer reporte respondió `201` en 409 ms. Se verificó:

- usuario autenticado;
- parseo de `location` JSON;
- dos campos `tags` repetidos convertidos a `["herido", "asustado"]`;
- foto guardada en `uploads/cases`;
- fila `cases` en `avistado`;
- evento `timelines.eventType = reporte`;
- geocodificación inversa;
- suma de 20 puntos;
- lectura posterior por detalle y por cercanía.

La persistencia feliz quedó así:

```text
case.id=1
case.status=avistado
case.photos=1
timeline_events=1
user.points=20
```

Esto demuestra que el envío básico del cliente y el parser multipart heredado
son compatibles. No demuestra atomicidad ni consistencia de las proyecciones.

### J.3 Huecos confirmados con ejecución real

| Prioridad | Hallazgo | Prueba | Consecuencia |
|---|---|---|---|
| P0 | `zone:newCase` usa otra precisión | suscripción `d3fyd` no recibió el caso 2; suscripción `d3fyd0` sí recibió el caso 3 | el pin nuevo no aparece en vivo aunque el socket esté conectado |
| P0 | `Idempotency-Key` se ignora | dos requests idénticos con la misma llave devolvieron `201`, ids 4 y 5 y fotos diferentes | un timeout duplica reportes, eventos, puntos y archivos |
| P0 | creación no transaccional | `Case.create`, `Timeline.create` y `addPoints` son awaits separados ([case.service.ts:120-142](../../lolo-backend/src/modules/cases/case.service.ts#L120-L142)) | un fallo intermedio puede dejar un caso parcial |
| P1 | archivo huérfano en `400` | título inválido: casos `5 → 5`, archivos `3 → 4` | storage crece con uploads que ninguna entidad referencia |
| P1 | shapes incompatibles | `POST`, detalle y nearby no tienen los mismos campos | el adapter debe inventar o conservar datos viejos |
| P1 | ubicación oscila | detalle devolvió la coordenada exacta; nearby la desplazó 90.4 m | el mismo caso cambia de pin al alternar listado y detalle |
| P1 | tiempo real depende de una room exacta | frontend usa precisión 5 ([MapScreen.tsx:131-134](../src/features/map/MapScreen.tsx#L131-L134)); backend genera 6 ([geohash.ts:3](../../lolo-backend/src/utils/geohash.ts#L3)) | no existe coincidencia jerárquica automática en Socket.IO |
| P1 | `APP_URL` no está configurado | el código actual genera `/uploads/cases/example.jpeg` | un dispositivo no puede resolver la imagen contra el host correcto |
| P1 | análisis IA no operativo | `POST /ai/analyze-photo` respondió `502 AI_ERROR` en 478 ms | el formulario funciona solo por su fallback manual |
| P1 | se aceptan reportes sin foto | los casos 2 y 3 se crearon con `photos=0` | se rompe la evidencia mínima asumida por cámara y contrato v2 |
| P1 | `address` del cliente se ignora | se envió “Dirección enviada por el cliente”; se persistió solo Nominatim | si reverse geocoding falla, se pierde una dirección válida ya conocida |
| P1 | modo exploración sin casos | `/cases/nearby` sin JWT respondió `401` | el modo exploración conserva sesión, pero no puede explorar datos |
| P1 | logs con datos sensibles | el log de desarrollo contenía `password`, la contraseña de prueba y la descripción del reporte en texto plano | credenciales, refresh tokens, mensajes y notas pueden terminar en archivos o agregadores |
| P2 | puntos quedan desactualizados en el cliente | backend pasó de 0 a 20; `POST /cases` no devuelve usuario y el cliente no pide `/me` | perfil y gamificación pueden mostrar el valor anterior |

La diferencia de geohash se probó con un socket real:

```json
{
  "subscribed5": "d3fyd",
  "created5": 2,
  "receivedAfter5": [],
  "subscribed6": "d3fyd0",
  "created6": 3,
  "receivedAfter6": [3]
}
```

La duplicación se probó reutilizando la misma llave:

```json
{
  "firstStatus": 201,
  "firstId": 4,
  "secondStatus": 201,
  "secondId": 5,
  "sameId": false,
  "samePhoto": false
}
```

### J.4 Inconsistencia concreta de los snapshots

`POST /cases` devolvió el caso base con `photoUrls`, pero sin `timeline`,
`rescuers` ni `reporter`. `GET /cases/:id` agregó esos tres campos. Nearby
devolvió `rescuers` y `distanceKm`, pero no timeline ni reporter enriquecido.
Ninguna respuesta heredada incluyó `version` o `lastEventSeq`.

Además, [`getCasesNearby`](../../lolo-backend/src/modules/cases/case.service.ts)
llama `resolveLocation(c, null)`: incluso para el propio reportante siempre
produce ubicación difuminada. El detalle sí pasa `requestingUserId` y retorna la
ubicación exacta. Un `fetchSuccess` posterior puede reemplazar las coordenadas
precisas por las difuminadas porque el store no distingue proyección de zona y
entidad canónica.

El `address` también tiene dos autoridades en conflicto:

1. el cliente lo adjunta al multipart
   ([buildCaseForm.ts:22-24](../src/services/api/buildCaseForm.ts#L22-L24));
2. el controller no lo incorpora de manera útil;
3. el service siempre lo reemplaza con `reverseGeocode`
   ([case.service.ts:118](../../lolo-backend/src/modules/cases/case.service.ts#L118)).

### J.5 Orden de corrección recomendado por la prueba

1. Implementar idempotencia real y una transacción para caso, evento, puntos y
   outbox. El archivo debe promoverse a definitivo después del commit o
   eliminarse al compensar.
2. Cambiar `zone:subscribe` a `{ center, radiusM }` y hacer que el servidor
   calcule rooms vecinas; mientras exista v1, acordar una sola precisión.
3. Crear un serializer canónico compartido para create, detalle, nearby y socket,
   con `version` y `lastEventSeq`.
4. Separar `nearbyIds` y proyecciones de ubicación del detalle canónico.
5. Exigir al menos una foto en A14 y devolver error antes de escribir a disco.
6. Definir `APP_URL` por ambiente y comprobar la URL desde un dispositivo real.
7. Añadir health check de IA/configuración; la falta de credenciales debe
   detectarse al arrancar o declarar explícitamente modo degradado.
8. Decidir autoridad de dirección: usar la confirmada por el usuario y guardar
   la geocodificada como propuesta o campo separado.
9. Reemplazar el log genérico de `req.body` por campos permitidos y redactar
   `password`, tokens, mensajes, notas y metadata privada.

Referencias verificadas para SDK 54:

- [Expo FileSystem 19](https://docs.expo.dev/versions/v54.0.0/sdk/filesystem/)
  expone `File.size`; la API legacy vive en otro módulo.
- [Expo ImagePicker 17](https://docs.expo.dev/versions/v54.0.0/sdk/imagepicker/)
  marca `MediaTypeOptions` como deprecado y recomienda `MediaType[]`.
- [Expo Notifications 0.32](https://docs.expo.dev/versions/v54.0.0/sdk/notifications/)
  requiere `projectId` para obtener Expo Push Token y, en Android 13, crear el
  canal antes de pedir el token.

## K · El caso como proceso longitudinal, no como un asistente de seis pantallas

La ejecución real del caso 1 confirmó una limitación más profunda que un
endpoint faltante: el cliente entiende el reporte como un flujo corto y lineal,
pero un rescate real cambia de ritmo después de poner al animal a salvo.

La secuencia agradable para el usuario no es:

```text
reportar → rescatar → subir foto final → cerrar → olvidar
```

Es:

```text
reportar
   ↓ minutos
coordinar quién va
   ↓ minutos u horas
poner al animal a salvo
   ↓ días o semanas
coordinar cuidados + conversar + registrar avances + resolver pendientes
   ↓ cuando existe un destino estable
cerrar la coordinación
   └── publicar historia, opcionalmente y en otro momento
```

### K.1 Evidencia del recorrido real observado

Los 428 eventos persistidos del ejercicio contienen tres ejecuciones de la app
y seis intentos de reporte. El caso exitoso recorrió creación, cambio de usuario,
rescate, chat, cinco pasos del plan y evolución. La traza mostró:

- `reportFlow` quedó en `idle`, con `flowId = null` y `currentCase = null`
  durante **todo** el rescate;
- 150 eventos quedaron sin flujo, incluidos los del usuario que fue al lugar;
- los cinco pasos se completaron, pero el caso continuó en `en_rescate`;
- `POST /cases/1/close` respondió `404` y aun así la interfaz navegó al inicio;
- el cierre pretendía enviar una URI `file://` privada de Android;
- al volver a rescate se repitió `coming` y terminó en una restricción única;
- la conversación, plan y evolución existen como pantallas separadas, no como
  partes de un espacio de trabajo durable.

El trazador también confirmó que una sola propiedad `currentCase` no sirve para
una persona que reporta, rescata o acompaña varios casos a la vez.

### K.2 Dos ritmos y cinco fases de producto

`CaseStatus` sigue describiendo la situación del animal. La experiencia se
organiza además por fases derivadas; no se agrega otro enum competitivo al
backend.

| Fase de experiencia | Duración habitual | Necesidad principal | Salida |
|---|---:|---|---|
| Descubrimiento | minutos | saber qué ocurre y si alguien ya va | existe un participante en camino |
| Rescate inmediato | minutos u horas | ubicación, seguridad, coordinación e IA contextual | el animal está a salvo (`rescatado`) |
| Cuidados | días o semanas | custodia, veterinaria, tareas, gastos y avances | destino o custodia estable |
| Estabilización | días o meses | seguimiento ligero, hogar temporal o adopción | criterio explícito de cierre |
| Cerrado | indefinido | consultar historial, agradecer y compartir | reapertura autorizada si la realidad cambió |

**Invariante de producto:** `rescatado` termina la emergencia en calle, no el
caso. Después de T4 el usuario no debe ser expulsado al mapa ni obligado a
publicar una foto final. Debe llegar al espacio persistente del caso.

### K.3 Navegación objetivo

La navegación principal necesita separar descubrimiento de responsabilidad:

| Entrada | Propósito |
|---|---|
| **Mapa** | descubrir emergencias cercanas y ofrecer ayuda |
| **Mis casos** | recuperar todos los casos donde el usuario participa |
| **Actividad** | notificaciones agregadas, menciones y cambios relevantes |
| **Perfil** | identidad, preferencias y aportes |

`Mis casos` no es una lista cronológica simple. El servidor devuelve buckets
derivados y el cliente conserva el orden recibido:

1. **Requieren mi atención:** tarea vencida, mención, solicitud de relevo,
   actualización pendiente o estado crítico.
2. **Activos:** casos donde participo y no hay acción inmediata.
3. **Siguiendo:** casos que observo sin responsabilidad operativa.
4. **Cerrados:** historial consultable; no ensucia la bandeja activa.

Cada tarjeta responde, sin entrar, cuatro preguntas:

- ¿cómo está el animal?;
- ¿quién lo tiene ahora?;
- ¿qué ocurrió por última vez y cuándo?;
- ¿qué me corresponde hacer después?

Campos mínimos:

```ts
interface MyCaseCard {
  case: CaseSummary;
  myRoles: ParticipantRole[];
  attention: 'requiere_accion' | 'al_dia' | 'esperando' | 'cerrado';
  nextAction: {
    type: string;
    label: string;
    dueAt: string | null;
  } | null;
  unreadCoordinationCount: number;
  currentCustodian: UserSummary | OrganizationSummary | null;
  lastActivityAt: string;
  lastUpdateAt: string | null;
  notificationMode: 'inmediata' | 'resumen_diario' | 'silenciada';
  archivedAt: string | null;
}
```

Al abrir un caso se entra a un **espacio de trabajo**, reconstruible solo con
`caseId`, con cuatro áreas:

| Área | Contenido | Acción primaria |
|---|---|---|
| Resumen | estado, custodia actual, siguiente acción y actividad reciente | resolver lo urgente |
| Equipo | participantes y conversación privada del equipo | coordinar |
| Evolución | actualizaciones, fotos y evidencia veterinaria | registrar avance |
| Tareas | cuidados pendientes, responsable y fecha | completar o reasignar |

El plan de cinco pasos sigue siendo útil durante el rescate inmediato, pero no
debe convertirse en el organizador de las siguientes semanas.

### K.4 Tres conversaciones distintas

El producto necesita distinguir espacios que hoy están mezclados:

| Espacio | Quién participa | Visibilidad | Uso |
|---|---|---|---|
| **Coordinación del caso** | reportante, rescatistas, custodios, veterinaria invitada y moderación | privada para el equipo | “ya llegué”, relevo, gastos, citas, decisiones |
| **Chat con Lolo** | un usuario y la IA | privada por `(caseId, userId)` | orientación contextual y preparación de acciones |
| **Comentarios públicos** | comunidad autorizada | pública según visibilidad del caso | apoyo y conversación social sobre actualizaciones |

Un mensaje de coordinación nunca se envía al modelo por defecto. Un mensaje a
Lolo nunca aparece ante los demás participantes. Un comentario público no
otorga acceso al chat privado del equipo.

La coordinación permanece disponible después del rescate. Al cerrar el caso
queda en modo lectura; una reapertura autorizada vuelve a habilitarla. El
historial no se elimina porque explica decisiones, entregas de custodia y
responsabilidades.

### K.5 Actualizaciones durante días o semanas

Una evolución no es solamente una foto. Es una actualización fechada que puede
agrupar texto, media y datos simples:

```ts
interface CaseUpdate {
  id: string;
  caseId: number;
  kind:
    | 'estado_general'
    | 'atencion_veterinaria'
    | 'tratamiento'
    | 'custodia'
    | 'busqueda_hogar'
    | 'adopcion';
  author: UserSummary;
  text: string;
  condition: 'mejorando' | 'estable' | 'requiere_atencion' | null;
  media: Media[];
  occurredAt: string;
  createdAt: string;
  visibility: 'equipo' | 'publica';
}
```

La foto es opcional en un avance ordinario y obligatoria solo en operaciones
que realmente necesitan evidencia. La interfaz propone un compositor corto:

1. “¿Cómo sigue?”;
2. estado rápido: mejorando, estable o requiere atención;
3. nota;
4. foto opcional;
5. visibilidad equipo/pública según permisos.

El backend crea un `CaseEvent` y actualiza `lastActivityAt`; no cambia
`CaseStatus` por recibir una foto.

### K.6 Tareas, seguimiento y custodia

El paso del tiempo se modela con tareas, no con una pantalla abierta:

```ts
interface CaseTask {
  id: string;
  caseId: number;
  type:
    | 'actualizar_progreso'
    | 'visita_veterinaria'
    | 'medicacion'
    | 'buscar_hogar'
    | 'confirmar_adopcion'
    | 'personalizada';
  title: string;
  assignedTo: UserSummary | null;
  dueAt: string | null;
  status: 'pendiente' | 'en_progreso' | 'completada' | 'cancelada';
  completedByUpdateId: string | null;
}
```

Al marcar `rescatado`, el producto pregunta solo lo necesario:

- ¿quién tiene al animal ahora?;
- ¿necesita atención veterinaria?;
- ¿cuándo conviene revisar el progreso?

Con esas respuestas crea custodia y tareas iniciales. Los recordatorios se
programan server-side. La inactividad puede generar “Este caso necesita una
actualización”, pero **nunca puede cerrar el caso automáticamente**.

Una entrega a hogar temporal, organización o adoptante crea una nueva
`case_custody`; no sobrescribe el nombre de quien lo tenía antes. Así la
responsabilidad actual siempre es explícita y el historial de relevos permanece.

### K.7 Qué significa cerrar

Hoy `close` intenta hacer cuatro cosas a la vez: subir una foto, declarar que ya
todo terminó, publicar una historia y sacar el caso del mapa. El backend ideal
las separa:

| Operación | Efecto | ¿Termina el caso? |
|---|---|---:|
| Confirmar rescate | sella `rescuedAt`; termina la emergencia en calle | no |
| Registrar adopción/custodia/desenlace | describe la realidad del animal | no necesariamente |
| Publicar historia | crea una pieza pública compartible | no |
| Cerrar caso | sella `closedAt` y termina la coordinación operativa | sí |
| Archivar para mí | oculta la tarjeta en mi bandeja | no afecta a otros |

Un caso puede cerrarse cuando:

- existe un destino o desenlace explícito;
- no hay tareas críticas abiertas;
- la custodia actual está definida cuando el animal fue rescatado;
- quien cierra tiene `close_case`;
- el servidor vuelve a validar todo en la misma transacción.

Razones iniciales de cierre:

```ts
type CaseClosureReason =
  | 'adopcion_confirmada'
  | 'custodia_estable'
  | 'traslado_organizacion'
  | 'reintegrado_con_tutor'
  | 'no_encontrado'
  | 'fallecido'
  | 'falsa_alarma'
  | 'duplicado';
```

La UI dirige las cuatro razones de desenlace a `/resolve`; las cuatro razones
de destino estable van a `/close`. Ambos caminos producen `closedAt`,
`closureReason`, actor y evento, pero no compiten por la misma intención.

La pantalla de confirmación debe explicar:

> El caso saldrá de los pendientes. El equipo, las actualizaciones y el
> historial seguirán disponibles.

No exige una “foto feliz” para permitir cerrar. Puede recomendar una última
actualización, pero no bloquear casos reales con desenlaces difíciles. Publicar
una historia es una acción opcional y separada.

Una persona puede archivar o silenciar su participación sin cerrar el caso para
los demás. Cerrar por error es reversible durante siete días para responsables
del caso; moderación puede reabrir después con motivo auditado.

### K.8 Estado objetivo del cliente para varios casos

`reportFlow` continúa siendo un estado efímero del formulario. Al crear el caso,
se limpia después de incorporar la respuesta canónica a `cases.byId`.

El rescate inmediato puede tener una sesión local, pero la fuente durable es el
caso:

```ts
interface CaseWorkspaceState {
  activeCaseId: number | null;
  myCaseIdsByBucket: {
    requiresAttention: number[];
    active: number[];
    following: number[];
    closed: number[];
  };
  workspaceByCaseId: Record<number, {
    loadedAt: string | null;
    selectedTab: 'summary' | 'team' | 'updates' | 'tasks';
  }>;
}

interface CoordinationState {
  byCaseId: Record<number, {
    messagesById: Record<string, CoordinationMessage>;
    orderedIds: string[];
    unreadCount: number;
    lastReadMessageId: string | null;
  }>;
}

interface FollowUpState {
  updatesById: Record<string, CaseUpdate>;
  updateIdsByCaseId: Record<number, string[]>;
  tasksById: Record<string, CaseTask>;
  taskIdsByCaseId: Record<number, string[]>;
}
```

No existe un único `currentCase` como autoridad global. `activeCaseId` expresa
qué espacio está visible; todos los casos activos permanecen normalizados y se
pueden actualizar por socket o push.

### K.9 Ledger longitudinal adicional

Estas acciones amplían I.4:

| ID | Pantalla / acción | Cambio del servidor | Confirmación y cambio local |
|---|---|---|---|
| A44 | Mis casos / cargar | construye la proyección del usuario con roles, atención, no leídos y siguiente acción | reemplazar ids por bucket; upsert de resúmenes sin borrar detalles |
| A45 | Equipo / enviar mensaje | persiste una vez por `clientMessageId` y emite al room privado del caso | upsert por id; estado `sending/failed/sent` |
| A46 | Equipo / marcar leído | avanza el cursor de lectura del miembro | actualizar `lastReadMessageId` y contador canónico |
| A47 | Evolución / publicar avance | crea `CaseUpdate`, relaciona media, evento y completa tareas vinculadas | reemplazar upload local por update remoto y aplicar `seq` |
| A48 | Tareas / crear o asignar | crea tarea con responsable y vencimiento | upsert; recalcular atención y siguiente acción |
| A49 | Tareas / completar | completa una sola vez y puede vincular un avance | reemplazar tarea; no inferir otro `CaseStatus` |
| A50 | Custodia / entregar | cierra custodia activa y abre la siguiente en una transacción | reemplazar custodio actual y conservar historial |
| A51 | Caso / publicar historia | crea historia y media pública | guardar `storyId`; el caso sigue activo si no estaba cerrado |
| A52 | Caso / cerrar | valida destino, custodia y tareas; sella `closedAt` | mover tarjeta a cerrados y dejar workspace en lectura |
| A53 | Mis casos / archivar o silenciar | cambia preferencia solo del usuario | retirar de su bucket o ajustar notificaciones; no mutar el caso |

### K.10 Superficie mínima del backend longitudinal

| Método | Ruta | Propósito |
|---|---|---|
| GET | `/users/me/cases?bucket=&role=&cursor=` | bandeja multi-caso ordenada por atención |
| PATCH | `/users/me/cases/:id/preferences` | silenciar, archivar o elegir resumen de notificaciones |
| GET/POST | `/cases/:id/coordination/messages` | conversación privada entre participantes |
| PUT | `/cases/:id/coordination/read` | cursor de lectura e indicador de no leídos |
| GET/POST | `/cases/:id/updates` | progreso longitudinal con media opcional |
| GET/POST | `/cases/:id/tasks` | pendientes y responsables |
| PATCH | `/cases/:id/tasks/:taskId` | completar, reasignar o cancelar |
| POST | `/cases/:id/custody-handoffs` | relevo atómico de custodia |
| POST | `/cases/:id/stories` | publicar historia sin cerrar |
| POST | `/cases/:id/close` | terminar coordinación operativa |

Todos estos endpoints producen eventos con `caseId`, `version` y `seq`, usan
idempotencia cuando mutan y actualizan la proyección de `Mis casos` mediante
outbox.

### K.11 Orden recomendado de implementación

| Fase | Resultado visible | Backend mínimo |
|---|---|---|
| **L0 · Reparar continuidad** | completar rescate actualiza el caso; un fallo no navega | `/rescue`, cierre real o CTA oculto, idempotencia de participantes |
| **L1 · Caso persistente** | después del rescate se abre Resumen/Equipo/Evolución/Tareas | workspace, coordinación grupal, updates, tareas, custodia |
| **L2 · Mis casos** | una persona puede llevar varios rescates sin perderse | proyección por usuario, no leídos, siguiente acción, preferencias |
| **L3 · Cierre honesto** | cierre, historia y archivo personal son independientes | `/close`, `/stories`, criterios, reapertura y auditoría |
| **L4 · Acompañamiento** | recordatorios útiles sin saturación | jobs, push por asignación/mención/vencimiento y resúmenes |

El MVP longitudinal se considera usable al terminar L2. No hace falta construir
donaciones, adopciones complejas o veterinarias aliadas para validar que una
persona pueda rescatar hoy, coordinar mañana y atender varios casos durante la
semana.

## L · Hallazgos de campo aplicados al refactor

El PDF [`hallazgos-lolo.pdf`](hallazgos-lolo.pdf) y su fuente
[`hallazgos-campo-rescate.md`](hallazgos-campo-rescate.md) agregan evidencia de
interacción a la traza técnica. No cambian la conclusión de K; precisan qué
debe corregirse primero para que el nuevo modelo se sienta coherente.

### L.1 Matriz hallazgo → causa → decisión

| Hallazgo | Causa de fondo | Decisión del refactor |
|---|---|---|
| H1 · título recortado | el cliente convierte descripción en identidad | IA devuelve `title` validado o `null`; fallback local por especie, tag y referencia; la edición del usuario gana |
| H2 · no hay “Mis casos” ni alertas | mapa usado como única bandeja | navegación `Mapa · Mis casos · Actividad · Perfil`; proyecciones personales independientes de la ubicación |
| H3 · rescates vivos invisibles | estado visual derivado de `comingCount` | hoja de casos `en_camino,en_rescate`; seguir es distinto de rescatar y no suma al contador |
| H4 · copy y contadores falsos | datos formateados o mergeados con heurísticas | valores crudos, cero como dato válido, ETA opcional y `otherViewersCount` calculado por el servidor |
| H5 · chat roto y sin fotos | se pinta texto libre y el cliente manda historial | `blocks[]`, cards explícitas, adjuntos privados y contexto armado por backend |
| H6 · la calle “baila” | cada tick geocodifica y compite con respuestas tardías | ubicación del caso canónica; la ubicación del observador solo actualiza distancia |
| H7 · no hay avisos ni grupo | listeners atados a la pantalla y chats mezclados | room privado del usuario para actividad; coordinación del equipo separada de Lolo |
| H8 · se olvida el rescate activo | compromiso guardado en `useState` local | barra global derivada de `Mis casos`; servidor como autoridad al reabrir |
| H9 · completar no muta el caso | el último paso solo cambia Redux | `POST /rescue` o transición atómica del último paso; éxito solo con snapshot canónico |

### L.2 Recorrido agradable durante la emergencia

```text
Mapa
  ├─ tocar “N en rescate” → hoja de casos vivos
  └─ abrir caso
       ├─ Seguir el caso          → observación y actividad pública
       ├─ Yo voy                 → participante en camino
       └─ Hablar con Lolo        → asistente privado

Yo voy
  → aparece ActiveRescueBar en toda la navegación
  → llegar confirma en_rescate
  → plan + grupo del caso + Lolo son accesos distintos
  → completar confirma rescatado
  → vuelve al workspace; “Contar cómo sigue” es opcional
```

El indicador de casos vivos depende de `status`, no de cuántas personas están
en camino. Un caso puede estar `en_rescate` con `comingCount = 0` si quien
estaba en camino ya llegó. Seguir usa `PUT /cases/:id/follow`; no concede el
plan ni la conversación privada del equipo.

`ActiveRescueBar` muestra únicamente compromisos inmediatos del usuario en
`en_camino` o `en_rescate`. Los casos ya `rescatado`, en cuidados o seguimiento
viven en `Mis casos`; mantenerlos eternamente en la barra convertiría una señal
urgente en otra bandeja.

### L.3 Presencia, actividad y notificaciones no son lo mismo

| Señal | Alcance | Persistencia | Ejemplo |
|---|---|---:|---|
| Presencia | detalle visible ahora | no | “2 personas están viendo” |
| Actividad | bandeja personal | sí | “Valeria te mencionó” |
| Banner in-app | aviso breve mientras usa la app | no | “Alguien llegó al caso” |
| Push | fuera de la app | entrega, no dominio | tarea crítica o cambio de custodia |

`case:join` solo se emite al abrir el detalle. Para recibir avisos de varios
casos, el socket autentica al usuario en un room privado y entrega
`user:activityAdded` y `user:caseInboxChanged`. Un `case:join` global sería
incorrecto: sumaría espectadores que no están mirando y abriría rooms
innecesarios.

El backend personaliza `otherViewersCount` excluyendo todas las conexiones del
destinatario. La resta `count - 1` en el frontend no es un contrato válido:
falla con dos dispositivos, dos ventanas o antes del ack de entrada.

### L.4 Dirección y ubicación: dos entidades, no un solo string

Durante el reporte existen:

1. coordenadas capturadas y su precisión;
2. una dirección propuesta por geocodificación;
3. una dirección canónica confirmada al publicar;
4. `mapLocation`, proyección exacta o aproximada para descubrimiento;
5. la ubicación móvil del observador, usada para `distanceM`.

Solo 1–4 pertenecen al caso. El watcher puede actualizar 5 cada pocos metros,
pero no debe volver a nombrar la calle del animal. Las respuestas tardías se
descartan por request o timestamp. Nearby puede difuminar un pin por privacidad,
pero `mapLocation` nunca pisa `location` del detalle autorizado.

### L.5 Chat con Lolo como interfaz estructurada

La salida final persistida contiene:

```ts
interface AssistantMessage {
  id: string;
  content: string; // fallback textual y accesibilidad
  blocks: Array<
    | { type: 'paragraph'; text: string }
    | { type: 'list'; items: string[] }
    | { type: 'callout'; tone: 'info' | 'warning'; text: string }
  >;
  attachments: ConversationAttachment[];
  cards: AssistantCard[] | null;
}
```

El streaming puede mostrar texto provisional; `ai:done` reemplaza ese borrador
por el mensaje canónico con `messageId`, `blocks` y cards. El cliente nunca
persiste la respuesta por segunda vez, no manda `history[]` y no muestra una
referencia a veterinarias cuando `cards` está vacío.

Las fotos del chat pertenecen a la conversación privada y se suben antes de
enviar el mensaje. No se convierten en evolución pública ni evidencia del caso
sin una acción explícita del usuario.

### L.6 Correcciones locales y dependencias de backend

| Puede resolverse en el cliente actual | Exige contrato/backend v2 |
|---|---|
| “ahora mismo” como frase completa | `otherViewersCount` personalizado |
| permitir que arreglos vacíos bajen contadores a cero | follow/unfollow idempotente |
| ocultar “llega en” cuando no hay ETA | `Mis casos` y feed de actividad |
| confirmación visual de publicación sin señal roja | room privado `user:*` y push |
| descartar geocodificación local fuera de orden | dirección canónica con fuente y precisión |
| mostrar error y reintento en lugar de navegar en falso | transición `/rescue` canónica |
| bienvenida de chat anclada arriba | `blocks[]`, cards y adjuntos privados |
| fallback de título sin cortar palabras | `title` del análisis |

No se incorpora MMKV solo para recordar la barra. Al arrancar, la autoridad es
`GET /users/me/cases`; mientras responde puede reutilizarse el almacenamiento
persistente existente como caché degradada, nunca como verdad independiente.

### L.7 Prioridad revisada

| Orden | Entrega | Criterio observable |
|---:|---|---|
| 1 | continuidad y honestidad | completar el plan deja el backend en `rescatado`; un error no muestra éxito |
| 2 | correcciones de verdad visual | tiempos legibles, contadores en cero, ETA condicional, dirección estable |
| 3 | rescate recuperable | barra global y cancelación; reiniciar la app conserva el compromiso |
| 4 | bandeja multi-caso | `Mis casos` y Actividad funcionan lejos del mapa |
| 5 | coordinación | grupo operativo, seguimiento sin responsabilidad y avisos fuera del detalle |
| 6 | conversación útil | respuesta estructurada, cards reales y fotos privadas |
| 7 | ciclo longitudinal | avances, tareas, custodia, cierre y reapertura honestos |

El gate del refactor no es “todas las pantallas existen”. Es demostrar en dos
cuentas y dos casos que cada intención produce una sola mutación, que el estado
puede reconstruirse por id después de reiniciar y que ninguna pantalla presenta
como completada una operación que el servidor no confirmó.
