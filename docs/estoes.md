# estoes — Tasks para Cursor · Chat, Rescue & State

> Cada sección es una task independiente para pasarle a Cursor.
> Copia la sección completa incluyendo los archivos de contexto indicados.

---

## FIX-1 · Evitar doble postulación "Voy por él"

**Contexto para Cursor:**
- `src/app/(main)/case/[id].tsx`
- `src/types/case.ts`
- `src/services/api/adapters/caseAdapter.ts`

**Problema:**
`going` es `useState(false)` — se resetea cada vez que el componente monta.
Si el usuario ya hizo `markComing`, al volver al detalle el botón dice
"Yo lo rescato" de nuevo y lo deja postularse otra vez.

**Depende de backend:** el campo `rescuers[].userId` en `GET /cases/:id`.
Sin ese campo, la lógica funciona pero no puede detectar si el usuario ya está.

---

### Paso 1 — `src/types/case.ts`

Agregar `userId` opcional a `CaseComing`:

```ts
// ANTES:
export interface CaseComing {
  name:   string;
  avatar: string;
  eta:    string;
  mode:   string;
}

// DESPUÉS:
export interface CaseComing {
  userId?: string | number;
  name:    string;
  avatar:  string;
  eta:     string;
  mode:    string;
}
```

---

### Paso 2 — `src/services/api/adapters/caseAdapter.ts`

Mapear `userId`, `eta` y `mode` del rescuer:

```ts
// ANTES:
const coming = (raw.rescuers ?? []).map((r) => ({
  name:   r.name   ?? `Usuario #${r.id}`,
  avatar: r.avatar ?? '',
  eta:    '',
  mode:   'a pie',
}));

// DESPUÉS:
const coming = (raw.rescuers ?? []).map((r) => ({
  userId: r.userId ?? r.id,
  name:   r.name   ?? `Usuario #${r.id}`,
  avatar: r.avatar ?? '',
  eta:    r.eta    ?? '',
  mode:   r.mode   ?? 'a pie',
}));
```

---

### Paso 3 — `src/app/(main)/case/[id].tsx`

**3a. Agregar import del selector:**

```ts
import { useAppSelector } from '@/store/hooks';
```

**3b. Leer `userData` del store (agregar junto a los otros hooks al tope del componente):**

```ts
const userData = useAppSelector((s) => s.auth.userData);
```

**3c. Reemplazar `useState(false)` de `going`:**

```ts
// ANTES:
const [going, setGoing] = useState(false);

// DESPUÉS:
const isAlreadyGoing = Boolean(
  userData?.id &&
  caseItem?.coming?.some((c) => String(c.userId) === String(userData.id))
);
const [going, setGoing] = useState(isAlreadyGoing);
```

**3d. Agregar `useEffect` que sincroniza cuando `caseItem` llega del backend
(stale-while-revalidate — la primera render puede no tener el dato):**

```ts
useEffect(() => {
  if (!caseItem || !userData?.id) return;
  const alreadyGoing = caseItem.coming.some(
    (c) => String(c.userId) === String(userData.id)
  );
  setGoing(alreadyGoing);
}, [caseItem, userData?.id]);
```

---

**Done when:**
- Usuario que ya hizo `markComing` ve "¡Vas en camino!" desde el primer render.
- El botón no dispara un segundo `markComing`.
- `npx tsc --noEmit` exits 0.

---

---

## FIX-2 · Ocultar "Yo lo rescato" si soy el reportero

**Contexto para Cursor:**
- `src/app/(main)/case/[id].tsx`
- `src/types/case.ts`
- `src/services/api/adapters/caseAdapter.ts`

> Dar junto con FIX-1 — tocan los mismos archivos. Aplicar en la misma sesión.

**Problema:**
El usuario que reportó el caso ve el botón "Yo lo rescato" igual que cualquier otro.
No tiene sentido que el reportero se postule para rescatar su propio avistamiento.

**Depende de backend:** campo `reporterId` en `GET /cases/:id`.

---

### Paso 1 — `src/types/case.ts`

Agregar `reporterId` a `RescueCase`:

```ts
export interface RescueCase {
  // ... campos existentes sin cambio ...
  reporterId?: string | number;   // ← agregar al final del interface
}
```

---

### Paso 2 — `src/services/api/adapters/caseAdapter.ts`

Mapear `reporterId` en el return de `adaptBackendCase`:

```ts
// En el objeto return, agregar junto a los otros campos:
reporterId: raw.reporterId ? String(raw.reporterId) : undefined,
```

---

### Paso 3 — `src/app/(main)/case/[id].tsx`

**3a. Calcular `isOwnCase` (agregar junto a `isAlreadyGoing` de FIX-1):**

```ts
const isOwnCase = Boolean(
  userData?.id &&
  caseItem?.reporterId &&
  String(userData.id) === String(caseItem.reporterId)
);
```

**3b. Modificar `showBottomBar`:**

```ts
// ANTES:
const showBottomBar = !HIDDEN_BAR_STATUSES.includes(caseItem.status);

// DESPUÉS:
const showBottomBar = !HIDDEN_BAR_STATUSES.includes(caseItem.status) && !isOwnCase;
```

**3c. Agregar banner cuando `isOwnCase` es true.
Colocarlo justo antes del `<ScrollView>` principal:**

```tsx
{isOwnCase && (
  <View style={styles.ownCaseBanner}>
    <Icon name="flag" size={16} color={tokens.color.primary} />
    <Text style={styles.ownCaseBannerText}>
      Reportaste este caso · gracias por encender la señal
    </Text>
  </View>
)}
```

**3d. Agregar estilos al `StyleSheet.create` existente:**

```ts
ownCaseBanner: {
  flexDirection:    'row',
  alignItems:       'center',
  gap:              8,
  backgroundColor:  tokens.color.primarySoft,
  borderRadius:     tokens.radius.md,
  padding:          12,
  marginHorizontal: 16,
  marginBottom:     8,
},
ownCaseBannerText: {
  fontFamily: tokens.font.soft,
  fontSize:   13,
  color:      tokens.color.primary,
  flex:       1,
},
```

---

**Done when:**
- Reportero del caso: no ve el bottom bar, ve el banner caramelo.
- Cualquier otro usuario: comportamiento sin cambio.
- `npx tsc --noEmit` exits 0.

---

---

## FIX-3 · Persistencia local del chat (redux-persist + MMKV)

**Contexto para Cursor:**
- `src/store/index.ts`
- `src/app/_layout.tsx`
- `package.json` (para ver qué está instalado)

**Problema:**
`chatSlice` y `rescuePlanSlice` viven en memoria RAM. Al matar la app, el historial
del chat y el progreso del plan desaparecen. Lolo vuelve a saludar como si fuera
la primera vez.

**Depende de backend:** ninguno — es infraestructura local.

---

### Paso 1 — Instalar

```bash
npm install redux-persist
# react-native-mmkv ya está instalado
```

---

### Paso 2 — Crear `src/store/mmkvStorage.ts` (archivo nuevo)

```ts
import { MMKV } from 'react-native-mmkv';
import type { Storage } from 'redux-persist';

const mmkv = new MMKV({ id: 'lolo-redux-persist' });

export const mmkvStorage: Storage = {
  setItem: (key, value) => {
    mmkv.set(key, value);
    return Promise.resolve(true);
  },
  getItem: (key) => {
    const value = mmkv.getString(key);
    return Promise.resolve(value ?? null);
  },
  removeItem: (key) => {
    mmkv.delete(key);
    return Promise.resolve();
  },
};
```

---

### Paso 3 — Reemplazar `src/store/index.ts`

```ts
import { configureStore, combineReducers } from '@reduxjs/toolkit';
import {
  persistStore,
  persistReducer,
  FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER,
} from 'redux-persist';
import { mmkvStorage } from './mmkvStorage';

import authReducer       from './slices/authSlice';
import casesReducer      from './slices/casesSlice';
import chatReducer       from './slices/chatSlice';
import rescuePlanReducer from './slices/rescuePlanSlice';

const chatPersistConfig = {
  key:     'chat',
  storage: mmkvStorage,
};

const rescuePlanPersistConfig = {
  key:     'rescuePlan',
  storage: mmkvStorage,
};

const rootReducer = combineReducers({
  auth:       authReducer,
  cases:      casesReducer,
  chat:       persistReducer(chatPersistConfig, chatReducer),
  rescuePlan: persistReducer(rescuePlanPersistConfig, rescuePlanReducer),
});

export const store = configureStore({
  reducer: rootReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
      },
    }),
});

export const persistor = persistStore(store);

export type RootState   = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
```

---

### Paso 4 — Modificar `src/app/_layout.tsx`

Agregar `PersistGate` envolviendo el árbol de providers:

```tsx
// Agregar imports:
import { PersistGate } from 'redux-persist/integration/react';
import { persistor }   from '@/store';

// Modificar el render — envolver con PersistGate dentro del Provider:
<Provider store={store}>
  <PersistGate loading={null} persistor={persistor}>
    <LoloThemeProvider>
      {/* ... resto sin cambio ... */}
    </LoloThemeProvider>
  </PersistGate>
</Provider>
```

---

**Done when:**
- Matar la app y reabrir → historial del chat intacto.
- `greeted[threadId]` persiste → Lolo no repite el greeting.
- Progreso del plan (pasos done/active) persiste entre sesiones.
- `npx tsc --noEmit` exits 0.

---

---

## FIX-4 · Cargar historial del backend al abrir rescue screen

**Contexto para Cursor:**
- `src/realtime/useAiChat.ts`
- `src/realtime/socketClient.ts`
- `src/store/slices/chatSlice.ts`

**Problema:**
Si el usuario reinstala la app o cambia de dispositivo, `redux-persist` no tiene datos.
El historial real está en el backend pero nunca se consulta. Lolo vuelve a saludar.

**Depende de backend:** `GET /api/cases/:id/conversation` (ver `backend-requirements-chat-rescue.md §2.2`)
y evento socket `ai:history` (ver §2.4.1).

---

### Paso 1 — Crear `src/services/api/chat.ts` (archivo nuevo)

```ts
import { httpClient } from '@/services/httpClient';
import type { ChatMessage } from '@/realtime/useAiChat';

export interface StoredMessage {
  id:        string;
  role:      'user' | 'assistant';
  content:   string;
  cards?:    ChatMessage['cards'];
  createdAt: string;
}

export const chatApi = {
  /**
   * Returns conversation messages or null if no conversation exists yet (404).
   */
  getConversation: async (caseId: string): Promise<StoredMessage[] | null> => {
    try {
      const res = await httpClient.get<{
        data: { messages: StoredMessage[] };
      }>(`/cases/${caseId}/conversation`);
      return res.data.data.messages;
    } catch (err: unknown) {
      if ((err as { response?: { status?: number } })?.response?.status === 404) {
        return null;
      }
      throw err;
    }
  },

  /**
   * Fire-and-forget — failure is non-critical (FIX-3 handles offline).
   */
  saveMessage: async (
    caseId: string,
    message: { role: string; content: string; cards?: ChatMessage['cards'] },
  ): Promise<void> => {
    try {
      await httpClient.post(`/cases/${caseId}/conversation/messages`, message);
    } catch {
      // intentionally swallowed
    }
  },
};
```

---

### Paso 2 — Modificar `src/store/slices/chatSlice.ts`

Agregar action `appendMessage` (para cargar historial en orden):

```ts
// Agregar en reducers (ya existe prependMessage, agregar appendMessage):
appendMessage: (
  state,
  action: PayloadAction<{ threadId: string; message: ChatMessage }>,
) => {
  const { threadId, message } = action.payload;
  if (!state.threads[threadId]) state.threads[threadId] = [];
  state.threads[threadId].push(message);
},
```

```ts
// Agregar al export:
export const { prependMessage, appendMessage, markGreeted, clearThread, clearAllThreads } =
  chatSlice.actions;
```

---

### Paso 3 — Modificar `src/realtime/useAiChat.ts`

**3a. Agregar imports:**

```ts
import { chatApi, type StoredMessage } from '@/services/api/chat';
import { prependMessage, appendMessage, markGreeted, clearThread } from '@/store/slices/chatSlice';
```

**3b. Agregar estado `historyLoaded`:**

```ts
const [historyLoaded, setHistoryLoaded] = useState(false);
```

**3c. Agregar efecto de carga de historial (colocar ANTES del efecto de auto-greet):**

```ts
useEffect(() => {
  if (caseId == null) return;

  // Si ya hay mensajes en Redux (por FIX-3 rehydration), usarlos directamente
  if (messages.length > 0) {
    setHistoryLoaded(true);
    return;
  }

  if (historyLoaded) return;

  chatApi.getConversation(String(caseId))
    .then((stored) => {
      if (stored && stored.length > 0) {
        // La API devuelve newest-first; invertir para cargar oldest-first
        [...stored].reverse().forEach((m) => {
          dispatch(appendMessage({
            threadId,
            message: { id: m.id, role: m.role, content: m.content, cards: m.cards },
          }));
        });
        // Historial existente = ya saludó antes
        dispatch(markGreeted(threadId));
      }
      setHistoryLoaded(true);
    })
    .catch(() => setHistoryLoaded(true));
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [caseId]);
```

**3d. Agregar `!historyLoaded` como guard en el efecto de auto-greet (el existente):**

```ts
// Agregar esta línea al principio del useEffect de auto-greet:
if (!historyLoaded) return;
// y agregar historyLoaded al array de dependencias
```

**3e. Persistir mensaje del usuario en `sendMessage`:**

```ts
// Al final del callback sendMessage, antes del cierre:
if (caseId != null) {
  chatApi.saveMessage(String(caseId), { role: 'user', content: text });
}
```

**3f. Persistir respuesta del assistant en `onDone`:**

```ts
// Modificar onDone para aceptar messageId opcional:
const onDone = ({ reply, messageId }: { reply: string; model: string; caseId?: number; messageId?: string }) => {
  bufferRef.current = '';
  setIsTyping(false);
  setStreamingText('');
  dispatch(prependMessage({
    threadId,
    message: {
      id:      messageId ?? `assistant-${Date.now()}`,
      role:    'assistant',
      content: reply,
    },
  }));
  // Solo guardar si el backend no lo persistió él mismo (sin messageId = no persistido)
  if (caseId != null && !messageId) {
    chatApi.saveMessage(String(caseId), { role: 'assistant', content: reply });
  }
};
```

---

### Paso 4 — Agregar evento `ai:history` en `src/realtime/socketClient.ts`

```ts
// En ServerToClientEvents, agregar:
'ai:history': (data: {
  caseId:   number;
  messages: Array<{
    id:        string;
    role:      'user' | 'assistant';
    content:   string;
    cards?:    unknown;
    createdAt: string;
  }>;
}) => void;
```

Y en `useAiChat.ts`, registrar el listener dentro del `useEffect` de socket events:

```ts
const onHistory = ({ messages: stored }: { messages: StoredMessage[] }) => {
  if (!stored?.length) return;
  [...stored].reverse().forEach((m) => {
    dispatch(appendMessage({
      threadId,
      message: { id: m.id, role: m.role, content: m.content, cards: m.cards as ChatMessage['cards'] },
    }));
  });
  dispatch(markGreeted(threadId));
};

socket.on('ai:history', onHistory);
// En el cleanup:
socket.off('ai:history', onHistory);
```

---

**Done when:**
- Primera apertura: carga historial del backend → no repite greeting.
- Segunda apertura (con MMKV): usa cache local, no hace la API call.
- Mensajes nuevos se guardan en background.
- `npx tsc --noEmit` exits 0.

---

---

## FIX-5 · Plan de rescate conectado al backend

**Contexto para Cursor:**
- `src/store/slices/rescuePlanSlice.ts`
- `src/app/(main)/case/[id]/rescue.tsx`

**Problema:**
El plan de 5 pasos vive solo en Redux como mock. Si el usuario reinstala, el plan
vuelve al paso 0. El backend tiene `GET /ai/plan/:caseId` y
`PATCH /ai/plan/:caseId/:stepId` para persistirlo.

**Depende de backend:** endpoints `GET /ai/plan/:caseId` y `PATCH /ai/plan/:caseId/:stepId`
(ver `backend-requirements-chat-rescue.md §3`). Si devuelve 404, el plan local se usa como fallback.

---

### Paso 1 — Crear `src/services/api/plan.ts` (archivo nuevo)

```ts
import { httpClient } from '@/services/httpClient';
import type { RescuePlan, RescueStep, StepStatus } from '@/store/slices/rescuePlanSlice';

interface BackendStep {
  id:          string;
  title:       string;
  description: string;
  icon:        RescueStep['icon'];
  status:      StepStatus;
}

export const planApi = {
  /**
   * Returns null if 404 — caller falls back to local default plan.
   */
  getPlan: async (caseId: string): Promise<RescuePlan | null> => {
    try {
      const res = await httpClient.get<{
        data: { caseId: number; currentStep: number; steps: BackendStep[] };
      }>(`/ai/plan/${caseId}`);
      const { data } = res.data;
      return {
        caseId,
        currentStep: data.currentStep,
        steps: data.steps.map((s) => ({
          id:          s.id,
          title:       s.title,
          description: s.description,
          icon:        s.icon,
          status:      s.status,
        })),
      };
    } catch (err: unknown) {
      if ((err as { response?: { status?: number } })?.response?.status === 404) {
        return null;
      }
      throw err;
    }
  },

  /**
   * Fire-and-forget — Redux is source of truth for UI.
   */
  updateStep: async (caseId: string, stepId: string, status: StepStatus): Promise<void> => {
    try {
      await httpClient.patch(`/ai/plan/${caseId}/${stepId}`, { status });
    } catch {
      // intentionally swallowed
    }
  },
};
```

---

### Paso 2 — Agregar `setPlan` a `src/store/slices/rescuePlanSlice.ts`

```ts
// En reducers, agregar junto a initPlan:
setPlan: (state, action: PayloadAction<RescuePlan>) => {
  state.plans[action.payload.caseId] = action.payload;
},
```

```ts
// En el export:
export const { initPlan, advanceStep, skipStep, resetPlan, setPlan } =
  rescuePlanSlice.actions;
```

---

### Paso 3 — Modificar `src/app/(main)/case/[id]/rescue.tsx`

**3a. Agregar import:**

```ts
import { planApi } from '@/services/api/plan';
import { initPlan, advanceStep, skipStep, setPlan } from '@/store/slices/rescuePlanSlice';
```

**3b. Reemplazar `dispatch(initPlan(id))` en el `useEffect` de mount:**

```ts
// ANTES:
dispatch(initPlan(id));

// DESPUÉS:
planApi.getPlan(id)
  .then((backendPlan) => {
    if (backendPlan) {
      dispatch(setPlan(backendPlan));
    } else {
      dispatch(initPlan(id));
    }
  })
  .catch(() => dispatch(initPlan(id)));
```

**3c. Al avanzar un paso, sincronizar con el backend.
Buscar el handler que llama `dispatch(advanceStep(id))` y agregar:**

```ts
dispatch(advanceStep(id));
// Obtener el stepId del paso que se acaba de completar y sincronizar
const currentPlanStep = plan?.steps[plan.currentStep];
if (currentPlanStep) {
  planApi.updateStep(id, currentPlanStep.id, 'done');
}
```

---

**Done when:**
- Al abrir rescue screen, el plan carga del backend si existe.
- Si es 404 (primera vez), usa el plan local de 5 pasos.
- Al completar un paso, se persiste en background.
- Reinstalar la app → el plan arranca desde donde lo dejó.
- `npx tsc --noEmit` exits 0.

---

---

## FIX-6 · UI del chat — mejoras visuales

**Contexto para Cursor:**
- `src/app/(main)/case/[id]/rescue.tsx`

**Puede hacerse en paralelo con FIX-3/4/5 — no comparte archivos.**

**Problema:**
El hook `useAiChat` ya tiene `isTyping`, `streamingText`, `error` y soporte para
`cards` en los mensajes. Pero la UI no los renderiza — el usuario no ve ninguno
de estos estados.

---

### 6.1 — Componente `TypingBubble`

Agregar dentro de `rescue.tsx` antes del `return` principal:

```tsx
function TypingBubble() {
  const dot1 = useRef(new Animated.Value(0)).current;
  const dot2 = useRef(new Animated.Value(0)).current;
  const dot3 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = (dot: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(dot, { toValue: -6, duration: 300, useNativeDriver: true }),
          Animated.timing(dot, { toValue: 0,  duration: 300, useNativeDriver: true }),
        ]),
      );
    const a1 = anim(dot1, 0);
    const a2 = anim(dot2, 150);
    const a3 = anim(dot3, 300);
    a1.start(); a2.start(); a3.start();
    return () => { a1.stop(); a2.stop(); a3.stop(); };
  }, [dot1, dot2, dot3]);

  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 14, marginBottom: 12 }}>
      <LoloMark size={28} />
      <View style={{
        backgroundColor: tokens.color.surfaceAlt,
        borderRadius:    tokens.radius.lg,
        padding:         14,
        flexDirection:   'row',
        alignItems:      'center',
        gap:             5,
      }}>
        {[dot1, dot2, dot3].map((dot, i) => (
          <Animated.View
            key={i}
            style={{
              width:           7,
              height:          7,
              borderRadius:    4,
              backgroundColor: tokens.color.primary,
              transform:       [{ translateY: dot }],
            }}
          />
        ))}
      </View>
    </View>
  );
}
```

**Renderizar en el tab Chat, arriba del FlatList:**

```tsx
{/* Typing indicator — visible antes del primer chunk */}
{isTyping && !streamingText && <TypingBubble />}

{/* Burbuja de streaming parcial — visible mientras llegan los chunks */}
{streamingText.length > 0 && (
  <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 14, marginBottom: 12 }}>
    <LoloMark size={28} />
    <View style={styles.assistantBubble}>
      <Text style={styles.assistantText}>{streamingText}</Text>
    </View>
  </View>
)}
```

---

### 6.2 — VetCards renderizadas

En el `renderItem` del FlatList, después de la burbuja de texto del assistant:

```tsx
{msg.role === 'assistant' && msg.cards?.type === 'vets' && (
  <View style={styles.vetCardsWrap}>
    {msg.cards.items.map((vet, i) => (
      <Pressable
        key={i}
        style={styles.vetCard}
        onPress={() => vet.phone && Linking.openURL(`tel:${vet.phone}`)}
      >
        <View style={styles.vetCardHeader}>
          <Icon name="vet" size={16} color={tokens.color.primary} />
          <Text style={styles.vetCardName}>{vet.name}</Text>
          <View style={[
            styles.vetOpenBadge,
            { backgroundColor: vet.open ? tokens.color.pastelMint : tokens.color.pastelPink },
          ]}>
            <Text style={[
              styles.vetOpenText,
              { color: vet.open ? tokens.color.success : tokens.color.danger },
            ]}>
              {vet.open ? 'Abierto' : 'Cerrado'}
            </Text>
          </View>
        </View>
        <Text style={styles.vetCardDistance}>{vet.distance} · {vet.address ?? ''}</Text>
        {vet.phone && <Text style={styles.vetCardPhone}>{vet.phone}</Text>}
      </Pressable>
    ))}
  </View>
)}
```

---

### 6.3 — Error visible sobre el input

Agregar justo encima de la barra de input:

```tsx
{error && (
  <View style={styles.chatError}>
    <Icon name="bolt" size={14} color={tokens.color.danger} />
    <Text style={styles.chatErrorText}>{error}</Text>
  </View>
)}
```

---

### Estilos nuevos (agregar al `StyleSheet.create` existente)

```ts
vetCardsWrap: { gap: 8, marginTop: 8 },
vetCard: {
  backgroundColor: tokens.color.surface,
  borderRadius:    tokens.radius.md,
  padding:         12,
  borderWidth:     1,
  borderColor:     tokens.color.border,
},
vetCardHeader: {
  flexDirection: 'row',
  alignItems:    'center',
  gap:           6,
  marginBottom:  4,
},
vetCardName: {
  fontFamily: tokens.font.body,
  fontSize:   14,
  color:      tokens.color.text,
  flex:       1,
},
vetOpenBadge: {
  paddingHorizontal: 7,
  paddingVertical:   2,
  borderRadius:      tokens.radius.pill,
},
vetOpenText: {
  fontFamily: tokens.font.head,
  fontSize:   10,
},
vetCardDistance: {
  fontFamily: tokens.font.soft,
  fontSize:   12,
  color:      tokens.color.textSoft,
},
vetCardPhone: {
  fontFamily: tokens.font.body,
  fontSize:   13,
  color:      tokens.color.primary,
  marginTop:  4,
},
chatError: {
  flexDirection:    'row',
  alignItems:       'center',
  gap:              6,
  backgroundColor:  tokens.color.pastelPink,
  padding:          10,
  marginHorizontal: 12,
  borderRadius:     tokens.radius.sm,
  marginBottom:     6,
},
chatErrorText: {
  fontFamily: tokens.font.soft,
  fontSize:   12,
  color:      tokens.color.danger,
  flex:       1,
},
```

---

**Done when:**
- Cuando Lolo está procesando y aún no mandó el primer chunk → 3 puntos animados.
- Mientras llegan los chunks → texto parcial en burbuja.
- Mensajes con VetCards → cards tapeables con nombre, distancia y teléfono.
- Error de conexión → banner rosa sobre el input.
- `npx tsc --noEmit` exits 0.

---

---

## Orden de ejecución recomendado

| Sesión | Tasks | Archivos tocados |
|---|---|---|
| 1 | FIX-1 + FIX-2 juntos | `case/[id].tsx`, `types/case.ts`, `caseAdapter.ts` |
| 2 | FIX-3 | `store/index.ts`, `store/mmkvStorage.ts` (nuevo), `app/_layout.tsx` |
| 3 | FIX-4 | `realtime/useAiChat.ts`, `services/api/chat.ts` (nuevo), `realtime/socketClient.ts`, `store/slices/chatSlice.ts` |
| 4 | FIX-5 | `services/api/plan.ts` (nuevo), `case/[id]/rescue.tsx`, `store/slices/rescuePlanSlice.ts` |
| 4 (paralelo) | FIX-6 | `case/[id]/rescue.tsx` — solo si FIX-5 ya terminó |

**FIX-6 comparte `rescue.tsx` con FIX-5 — no correr en paralelo en la misma sesión.**
