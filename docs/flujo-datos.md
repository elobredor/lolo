# Flujo de datos, pantalla por pantalla

> **Fecha:** 2026-07-28
> **Qué es:** el recorrido completo del flujo principal —reportar → ir → rescatar → documentar → cerrar el ciclo— con la estructura de datos exacta que cambia en cada paso, y el defecto concreto donde el flujo se rompe.
> **Cómo se hizo:** leyendo el código, no las specs. Cada afirmación lleva `archivo:línea`.
> **Documentos hermanos:** `backend-contract.md` (contrato vigente) · `backend-architecture.md` (backend objetivo).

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

## Mapa del recorrido

```
  0 bootstrap ──▶ 1 login ──▶ 2 mapa ──▶ 3 cámara ──▶ 4 reporte
                                 ▲                        │
                                 │                        ▼  avistado
                                 └──────────────── 5 detalle del caso
                                                          │  en_camino
                                                          ▼
                                              6 rescate (chat + plan)
                                                          │  en_rescate
                                                          ▼
                                              ✂️  ROTO: nadie llama /rescue
                                                          │  rescatado
                                                          ▼
                                                  8 evolución
                                                          │  hogar_temporal
                                                          ▼  adoptado
                                                    ciclo cerrado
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

Si el token está en `MOCK_TOKENS` ([index.tsx:20](../src/app/index.tsx#L20)) borra todo el storage y manda al login. El `AuthGuard` de [`_layout.tsx:42-58`](../src/app/_layout.tsx#L42-L58) espera `bootstrapped` para redirigir.

🔴 **Hoy** — `clearAll()` ([index.tsx:47](../src/app/index.tsx#L47)) borra **todo** AsyncStorage, incluidas las claves `persist:chat` y `persist:rescuePlan`, pero corre **después** de que `persistStore` ya rehidrató el store ([store/index.ts:56](../src/store/index.ts#L56)). La primera acción posterior vuelve a escribir el estado rehidratado a disco: el borrado es efímero.

🎯 **Objetivo** — el `slice` de auth se persiste con `redux-persist` como los demás y el bootstrap desaparece. Una sola fuente de hidratación en vez de dos.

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

🔴 **Hoy** — ese token mock lo inyecta el interceptor en **todas** las llamadas REST ([httpClient.ts:15-21](../src/services/httpClient.ts#L15-L21)). El servidor responde 401 → intenta refresh con `mock-refresh-explorer` → falla → `forceLogout()`. **El modo exploración se cierra solo en el primer fetch del mapa.** El guard `isMockSession` existe únicamente en [`useSocket.ts:19`](../src/realtime/useSocket.ts#L19), no en el interceptor.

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

🔴 **Hoy** — `assertPhotoSize` ([upload.ts:51-64](../src/services/api/upload.ts#L51-L64)) importa `getInfoAsync` de `expo-file-system`, que **ya no existe en el módulo principal en SDK 54** (migró a `expo-file-system/legacy`). Lanza `TypeError`, el propio `catch` se lo traga porque el mensaje no empieza con "La foto", y **el límite de 5 MB nunca se valida**. Te enteras cuando el backend responda 413 — pasados 15 s de timeout.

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

🔴 **Hoy** — tres divergencias:

1. `advanceStep` despacha a Redux **primero** y el `PATCH` va después sin verificar ([plan.ts:55-61](../src/services/api/plan.ts#L55-L61) traga el error). Redux queda adelantado respecto al servidor, y como el slice está **persistido**, la divergencia sobrevive a reinicios.
2. `handleSkip` ([rescue.tsx:346](../src/app/(main)/case/[id]/rescue.tsx#L346)) **no hace ninguna llamada HTTP**. El estado `skipped` nunca sale del dispositivo.
3. El plan está keyed **solo por `caseId`** ([rescuePlanSlice.ts:32](../src/store/slices/rescuePlanSlice.ts#L32)) y `initPlan` es no-op si ya existe. Usuario A avanza 4 de 5 pasos → logout → usuario B abre el mismo caso → **ve el progreso de A** y se salta los pasos de seguridad que nunca ejecutó.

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

🎯 **Objetivo** — `close` pasa a multipart, y las tres fotos (reporte, evolución, cierre) colapsan en una entidad `case_media` con discriminador `kind`.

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

### 2 · Datos que sobreviven al cambio de usuario

| Qué | Se limpia en logout manual | Se limpia en logout forzado (401) |
|---|---|---|
| `auth` | ✅ | ✅ |
| `chat` (persistido) | ✅ `clearAllThreads` | ❌ |
| `rescuePlan` (persistido) | ❌ **nunca** | ❌ |
| `cases` (memoria) | ❌ | ❌ |

`resetPlan` está definido ([rescuePlanSlice.ts:158-160](../src/store/slices/rescuePlanSlice.ts#L158-L160)) y **nunca se despacha**. `forceLogout` ([httpClient.ts:33-38](../src/services/httpClient.ts#L33-L38)) solo toca auth.

**Consecuencia:** usuario B lee las conversaciones de A con Lolo y hereda su progreso de plan.

### 3 · El token refrescado no vuelve a Redux

[`httpClient.ts:78-79`](../src/services/httpClient.ts#L78-L79) escribe el `accessToken` nuevo **solo en AsyncStorage**. `state.auth.token` queda con el JWT viejo, y `useSocket` depende de ese selector.

**Consecuencia:** REST sigue funcionando, pero el socket vivo tiene el token viejo en su handshake. Cuando expire o haya reconexión, el servidor lo rechaza y **no vuelve**. Todo el realtime muere en silencio mientras el badge "EN VIVO" sigue parpadeando sobre datos congelados.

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
10. **[httpClient.ts:78-79](../src/services/httpClient.ts#L78-L79)** — el realtime muere tras el primer refresh de token.

**Arreglar (1) enciende sola la puerta (2) y deja borrar el parche (3).** Es la palanca más barata del conjunto.
