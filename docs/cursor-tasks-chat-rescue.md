# Cursor Tasks — Chat, Rescue & State Fixes

> **Fecha:** 2026-05-24  
> **Prerequisito:** el backend implementó los campos de `docs/backend-requirements-chat-rescue.md §P0`.  
> Cada task es autocontenida y le puedes pasar directamente a Cursor como contexto.
>
> **Orden de ejecución:** FIX-1 y FIX-2 son independientes entre sí (tocan el mismo archivo,
> hacerlos en secuencia). FIX-3 primero, luego FIX-4. FIX-5 y FIX-6 independientes.

---

## FIX-1 · Evitar doble postulación "Voy por él"

**Archivo:** `src/app/(main)/case/[id].tsx`  
**Depende de backend:** `rescuers[].userId` en `GET /cases/:id`  
**Tipo de cambio:** mecánico — agregar selector + lógica de inicialización

### Problema

`going` se inicializa en `useState(false)` en cada mount. Si el usuario ya hizo
`markComing` en una sesión anterior, al volver al detalle el botón vuelve a decir
"Yo lo rescato" y permite postularse de nuevo.

### Cambios

**1. Importar el selector de auth al top del archivo:**

```ts
// Agregar a los imports existentes:
import { useAppSelector } from '@/store/hooks';
```

**2. Leer `userData` del store dentro de `CaseDetailScreen`:**

```ts
// Agregar después de la línea: const { id } = useLocalSearchParams<{ id: string }>();
const userData = useAppSelector((s) => s.auth.userData);
```

**3. Reemplazar `useState(false)` de `going` por inicialización derivada del caso:**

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

**4. Sincronizar `going` cuando `caseItem` cargue (stale-while-revalidate):**

```ts
// Agregar useEffect después del bloque de efectos existentes:
useEffect(() => {
  if (!caseItem || !userData?.id) return;
  const alreadyGoing = caseItem.coming.some(
    (c) => String(c.userId) === String(userData.id)
  );
  setGoing(alreadyGoing);
}, [caseItem, userData?.id]);
```

**5. En `CaseComing` type — agregar `userId`:**

Archivo: `src/types/case.ts`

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
  userId?: string | number;  // viene del backend cuando existe
  name:    string;
  avatar:  string;
  eta:     string;
  mode:    string;
}
```

**6. En `caseAdapter.ts` — mapear `userId` del rescuer:**

Archivo: `src/services/api/adapters/caseAdapter.ts`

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

**Done when:**
- Si el usuario ya hizo `markComing`, al volver al detalle el botón dice "¡Vas en camino!" desde el primer render.
- El botón no permite un segundo `markComing` sobre el mismo caso.
- `npx tsc --noEmit` exits 0.

---

## FIX-2 · Ocultar "Yo lo rescato" si soy el reportero

**Archivo:** `src/app/(main)/case/[id].tsx`  
**Depende de backend:** `reporterId` en `GET /cases/:id`  
**Tipo de cambio:** mecánico — agregar guard + UI alternativa

### Problema

El usuario que reportó el caso ve el botón "Yo lo rescato" como cualquier otro.
Si lo toca, se postula como rescatista de su propio caso.

### Cambios

**1. Agregar `reporterId` a `RescueCase` type:**

Archivo: `src/types/case.ts`

```ts
export interface RescueCase {
  // ... campos existentes ...
  reporterId?: string | number;  // añadir
}
```

**2. Mapear `reporterId` en el adapter:**

Archivo: `src/services/api/adapters/caseAdapter.ts`

```ts
// En el return de adaptBackendCase, agregar:
reporterId: String(raw.reporterId),
```

**3. En `CaseDetailScreen`, calcular `isOwnCase`:**

```ts
// Agregar junto a la línea de isAlreadyGoing (FIX-1):
const isOwnCase = Boolean(
  userData?.id &&
  caseItem?.reporterId &&
  String(userData.id) === String(caseItem.reporterId)
);
```

**4. Modificar la sección 9 — sticky bottom bar:**

```tsx
// ANTES: showBottomBar depende solo del status
const showBottomBar = !HIDDEN_BAR_STATUSES.includes(caseItem.status);

// DESPUÉS: también ocultar si es el propio caso
const showBottomBar = !HIDDEN_BAR_STATUSES.includes(caseItem.status) && !isOwnCase;
```

**5. Agregar banner "Reportaste este caso" cuando `isOwnCase`:**

Agregar ANTES del ScrollView o al inicio de la sección main card:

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

Estilos a agregar:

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

**Done when:**
- El usuario que reportó el caso no ve el bottom bar con "Yo lo rescato".
- Ve el banner "Reportaste este caso".
- Otros usuarios siguen viendo el botón normalmente.
- `npx tsc --noEmit` exits 0.

---

## FIX-3 · Persistencia local del chat (redux-persist + MMKV)

**Archivos:** `src/store/index.ts`, `package.json`  
**Depende de backend:** ninguno — es persistencia local  
**Tipo de cambio:** infraestructura — redux-persist con MMKV storage

### Problema

`chatSlice` y `rescuePlanSlice` viven solo en memoria. Al matar la app, se pierden
el historial de chat y el progreso del plan. El usuario vuelve a recibir el greeting
de Lolo como si fuera la primera vez.

### Instalación

```bash
npm install redux-persist
# react-native-mmkv ya está instalado (M1)
```

### Cambios

**1. Crear storage adapter para MMKV:**

Archivo nuevo: `src/store/mmkvStorage.ts`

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

**2. Envolver `chatSlice` y `rescuePlanSlice` con persistReducer:**

Archivo: `src/store/index.ts`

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

// Solo persistir chat y plan — auth y cases se rehidratan del backend
const chatPersistConfig = {
  key:     'chat',
  storage: mmkvStorage,
  // Persistir threads y greeted. NO persistir estado efímero si se agrega.
};

const rescuePlanPersistConfig = {
  key:     'rescuePlan',
  storage: mmkvStorage,
};

const rootReducer = combineReducers({
  auth:        authReducer,
  cases:       casesReducer,
  chat:        persistReducer(chatPersistConfig, chatReducer),
  rescuePlan:  persistReducer(rescuePlanPersistConfig, rescuePlanReducer),
});

export const store = configureStore({
  reducer: rootReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        // redux-persist actions son no-serializables — ignorar
        ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
      },
    }),
});

export const persistor = persistStore(store);

export type RootState   = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
```

**3. Envolver la app con `PersistGate`:**

Archivo: `src/app/_layout.tsx`

```tsx
// Agregar imports:
import { PersistGate } from 'redux-persist/integration/react';
import { persistor }   from '@/store';

// En el render, envolver el Provider:
<Provider store={store}>
  <PersistGate loading={null} persistor={persistor}>
    <LoloThemeProvider>
      {/* ... resto del layout ... */}
    </LoloThemeProvider>
  </PersistGate>
</Provider>
```

**Done when:**
- Matar la app y reabrir → el historial del chat sigue cargado.
- `greeted[threadId]` persiste → Lolo no repite el greeting.
- El progreso del plan de rescate (pasos completados) persiste entre sesiones.
- `npx tsc --noEmit` exits 0.

---

## FIX-4 · Cargar historial del backend al abrir rescue screen

**Archivos:** `src/realtime/useAiChat.ts`, `src/services/api/chat.ts` (nuevo), `src/realtime/socketClient.ts`  
**Depende de:** FIX-3 instalado + backend implementó `GET /cases/:id/conversation` + evento `ai:history`  
**Tipo de cambio:** feature nueva — conectar hook al endpoint de conversación

### Nuevo archivo: `src/services/api/chat.ts`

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

export interface ConversationResponse {
  data: {
    id:        string;
    caseId:    number;
    userId:    number;
    messages:  StoredMessage[];
    createdAt: string;
  };
}

export const chatApi = {
  /**
   * Fetches the existing conversation for a case.
   * Returns null if 404 (first time — no conversation yet).
   */
  getConversation: async (caseId: string): Promise<StoredMessage[] | null> => {
    try {
      const res = await httpClient.get<ConversationResponse>(
        `/cases/${caseId}/conversation`
      );
      return res.data.data.messages;
    } catch (err: unknown) {
      // 404 = no conversation yet — not an error
      if ((err as { response?: { status?: number } })?.response?.status === 404) {
        return null;
      }
      throw err;
    }
  },

  /**
   * Persists a single message in background (fire-and-forget).
   * Does not throw — failure is non-critical.
   */
  saveMessage: async (
    caseId: string,
    message: { role: string; content: string; cards?: ChatMessage['cards'] },
  ): Promise<void> => {
    try {
      await httpClient.post(`/cases/${caseId}/conversation/messages`, message);
    } catch {
      // Non-critical — local persistence (FIX-3) handles offline case
    }
  },
};
```

### Cambios en `src/realtime/useAiChat.ts`

**1. Importar `chatApi` y `appendMessage`:**

```ts
import { chatApi } from '@/services/api/chat';
import { prependMessage, appendMessage, markGreeted, clearThread } from '@/store/slices/chatSlice';
```

**2. Agregar estado `historyLoaded`:**

```ts
const [historyLoaded, setHistoryLoaded] = useState(false);
```

**3. Agregar efecto para cargar historial del backend al montar:**

Agregar ANTES del efecto de `auto-greet` existente:

```ts
// Load conversation history from backend on first mount.
// Only runs once per threadId. If messages already in Redux (FIX-3 rehydration),
// skip the API call — local cache wins.
useEffect(() => {
  if (caseId == null)         return;
  if (messages.length > 0)   { setHistoryLoaded(true); return; }  // already have local cache
  if (historyLoaded)          return;

  chatApi.getConversation(String(caseId)).then((stored) => {
    if (stored && stored.length > 0) {
      // Load in chronological order (oldest first = displayed at bottom in inverted FlatList)
      const chatMessages: ChatMessage[] = stored
        .slice()
        .reverse()                              // API returns newest first
        .map((m) => ({
          id:      m.id,
          role:    m.role,
          content: m.content,
          cards:   m.cards,
        }));

      // Use appendMessage to load in order without disturbing existing messages
      chatMessages.forEach((msg) => {
        dispatch(appendMessage({ threadId, message: msg }));
      });

      // Mark as greeted — history means the user already had the conversation
      dispatch(markGreeted(threadId));
    }
    setHistoryLoaded(true);
  }).catch(() => {
    // API unavailable — proceed without history
    setHistoryLoaded(true);
  });
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [caseId]);
```

**4. Modificar la guardia del auto-greet para esperar `historyLoaded`:**

```ts
// ANTES:
useEffect(() => {
  if (caseId == null) return;
  if (hasGreeted)     return;
  if (messages.length > 0) return;
  // ...
}, [caseId, hasGreeted, messages.length]);

// DESPUÉS — agregar historyLoaded como guard:
useEffect(() => {
  if (caseId == null)     return;
  if (!historyLoaded)     return;   // ← nuevo: esperar a que se cargue el historial
  if (hasGreeted)         return;
  if (messages.length > 0) return;
  // ... resto igual
}, [caseId, historyLoaded, hasGreeted, messages.length]);
```

**5. Persistir mensajes del usuario en background (en `sendMessage`):**

```ts
const sendMessage = useCallback((text: string) => {
  // ... código existente ...

  // Persist user message in background
  if (caseId != null) {
    chatApi.saveMessage(String(caseId), { role: 'user', content: text });
  }
}, [caseId, threadId, dispatch]);
```

**6. Persistir respuesta del assistant en `onDone`:**

```ts
const onDone = ({ reply, messageId }: { reply: string; model: string; caseId?: number; messageId?: string }) => {
  bufferRef.current = '';
  setIsTyping(false);
  setStreamingText('');
  dispatch(prependMessage({
    threadId,
    message: {
      id:      messageId ?? `assistant-${Date.now()}`,  // usa el id del backend si existe
      role:    'assistant',
      content: reply,
    },
  }));

  // Only save if backend didn't already persist it (no messageId = backend didn't persist)
  if (caseId != null && !messageId) {
    chatApi.saveMessage(String(caseId), { role: 'assistant', content: reply });
  }
};
```

**7. Agregar `ai:history` listener para cuando el backend envía historial previo via socket:**

```ts
const onHistory = ({ messages: stored }: { messages: StoredMessage[] }) => {
  if (!stored?.length) return;

  const chatMessages: ChatMessage[] = stored
    .slice()
    .reverse()
    .map((m) => ({
      id:      m.id,
      role:    m.role,
      content: m.content,
      cards:   m.cards,
    }));

  chatMessages.forEach((msg) => {
    dispatch(appendMessage({ threadId, message: msg }));
  });

  dispatch(markGreeted(threadId));
};

socket.on('ai:history', onHistory);
// En el cleanup:
socket.off('ai:history', onHistory);
```

**8. Actualizar tipo de `StoredMessage` en el import de `socketClient.ts`:**

Archivo: `src/realtime/socketClient.ts`

```ts
// Agregar a ServerToClientEvents:
'ai:history': (data: {
  caseId: number;
  messages: Array<{
    id: string;
    role: 'user' | 'assistant';
    content: string;
    cards?: unknown;
    createdAt: string;
  }>;
}) => void;
```

**Done when:**
- Matar la app y reabrir rescue screen → el historial carga desde backend (si hay) o desde MMKV (si está cacheado).
- Lolo no repite el greeting si ya hay historial.
- Los mensajes nuevos se guardan en background en el backend.
- `npx tsc --noEmit` exits 0.

---

## FIX-5 · Sincronizar plan de rescate con el backend

**Archivos:** `src/services/api/plan.ts` (nuevo), `src/app/(main)/case/[id]/rescue.tsx`  
**Depende de backend:** `GET /ai/plan/:caseId` + `PATCH /ai/plan/:caseId/:stepId`  
**Tipo de cambio:** conectar el mock de Redux al backend real

### Nuevo archivo: `src/services/api/plan.ts`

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

interface BackendPlanResponse {
  data: {
    caseId:      number;
    userId:      number;
    currentStep: number;
    steps:       BackendStep[];
    updatedAt:   string;
  };
}

export const planApi = {
  /**
   * Fetches the rescue plan for a case.
   * Returns null if 404 (plan not initialized yet — use local default).
   */
  getPlan: async (caseId: string): Promise<RescuePlan | null> => {
    try {
      const res = await httpClient.get<BackendPlanResponse>(`/ai/plan/${caseId}`);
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
   * Updates a step status. Fire-and-forget — local Redux is source of truth for UI.
   */
  updateStep: async (caseId: string, stepId: string, status: StepStatus): Promise<void> => {
    try {
      await httpClient.patch(`/ai/plan/${caseId}/${stepId}`, { status });
    } catch {
      // Non-critical — Redux already updated locally
    }
  },
};
```

### Cambios en `src/app/(main)/case/[id]/rescue.tsx`

**1. Importar `planApi`:**

```ts
import { planApi } from '@/services/api/plan';
```

**2. Modificar el `useEffect` de mount para cargar el plan del backend:**

```ts
// ANTES (solo init local):
dispatch(initPlan(id));

// DESPUÉS (cargar del backend, fallback a local):
planApi.getPlan(id).then((backendPlan) => {
  if (backendPlan) {
    // Backend tiene plan — úsalo directamente (sobrescribe el local si existía)
    dispatch({ type: 'rescuePlan/setPlan', payload: backendPlan });
  } else {
    // 404 — inicializar plan local por defecto
    dispatch(initPlan(id));
  }
}).catch(() => {
  // API error — usar local
  dispatch(initPlan(id));
});
```

**3. Agregar `setPlan` action a `rescuePlanSlice`:**

Archivo: `src/store/slices/rescuePlanSlice.ts`

```ts
// Agregar en reducers:
setPlan: (state, action: PayloadAction<RescuePlan>) => {
  state.plans[action.payload.caseId] = action.payload;
},
```

```ts
// Exportar:
export const { initPlan, advanceStep, skipStep, resetPlan, setPlan } = rescuePlanSlice.actions;
```

**4. Sincronizar al avanzar paso:**

En el handler de "Completar paso" en rescue.tsx, agregar la llamada al backend:

```ts
// ANTES:
dispatch(advanceStep(id));

// DESPUÉS:
dispatch(advanceStep(id));
// Fire-and-forget al backend
planApi.updateStep(id, currentStepId, 'done');
```

**Done when:**
- Al abrir rescue screen, el plan carga desde el backend si existe.
- Si es primera vez (404), usa el plan local de 5 pasos por defecto.
- Al completar un paso, se persiste en el backend en background.
- El progreso del plan sobrevive reinstalaciones (viene del backend).
- `npx tsc --noEmit` exits 0.

---

## FIX-6 · UI del chat — mejoras visuales que faltan

**Archivo:** `src/app/(main)/case/[id]/rescue.tsx`  
**Depende de backend:** ninguno  
**Tipo de cambio:** UI pura — agregar componentes que el hook ya soporta pero no se renderizan

### 6.1 Burbuja "Lolo está escribiendo…" con puntos animados

El hook tiene `isTyping` y `streamingText`. Cuando `isTyping === true` y `streamingText === ''`
(el servidor todavía no mandó el primer chunk), mostrar un indicador de typing.

```tsx
// Componente a agregar dentro de rescue.tsx (antes del return principal):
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
        ])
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
        backgroundColor:  tokens.color.surfaceAlt,
        borderRadius:     tokens.radius.lg,
        padding:          14,
        flexDirection:    'row',
        alignItems:       'center',
        gap:              5,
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

**Renderizar en el FlatList (como `ListFooterComponent` o elemento condicional):**

```tsx
// Arriba de la FlatList en el tab Chat, agregar:
{isTyping && !streamingText && <TypingBubble />}

// Si hay streamingText pero todavía no terminó, mostrarlo como burbuja parcial:
{streamingText.length > 0 && (
  <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 14, marginBottom: 12 }}>
    <LoloMark size={28} />
    <View style={styles.assistantBubble}>
      <Text style={styles.assistantText}>{streamingText}</Text>
    </View>
  </View>
)}
```

### 6.2 VetCards renderizadas

El tipo `ChatMessage.cards` existe y puede ser `{ type: 'vets', items: VetCard[] }`.
Agregar el renderer de cards debajo de cada burbuja del assistant:

```tsx
// Dentro del renderItem del FlatList, después del texto de la burbuja:
{msg.cards?.type === 'vets' && (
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
          <View style={[styles.vetOpenBadge, { backgroundColor: vet.open ? tokens.color.pastelMint : tokens.color.pastelPink }]}>
            <Text style={[styles.vetOpenText, { color: vet.open ? tokens.color.success : tokens.color.danger }]}>
              {vet.open ? 'Abierto' : 'Cerrado'}
            </Text>
          </View>
        </View>
        <Text style={styles.vetCardDistance}>{vet.distance} · {vet.address ?? ''}</Text>
        {vet.phone && (
          <Text style={styles.vetCardPhone}>{vet.phone}</Text>
        )}
      </Pressable>
    ))}
  </View>
)}
```

**Estilos a agregar:**

```ts
vetCardsWrap:    { gap: 8, marginTop: 8 },
vetCard: {
  backgroundColor: tokens.color.surface,
  borderRadius:    tokens.radius.md,
  padding:         12,
  borderWidth:     1,
  borderColor:     tokens.color.border,
},
vetCardHeader: {
  flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4,
},
vetCardName: {
  fontFamily: tokens.font.body, fontSize: 14, color: tokens.color.text, flex: 1,
},
vetOpenBadge: {
  paddingHorizontal: 7, paddingVertical: 2, borderRadius: tokens.radius.pill,
},
vetOpenText: {
  fontFamily: tokens.font.head, fontSize: 10,
},
vetCardDistance: {
  fontFamily: tokens.font.soft, fontSize: 12, color: tokens.color.textSoft,
},
vetCardPhone: {
  fontFamily: tokens.font.body, fontSize: 13, color: tokens.color.primary, marginTop: 4,
},
```

### 6.3 Error de chat visible

```tsx
// Agregar sobre el input bar, cuando error !== null:
{error && (
  <View style={styles.chatError}>
    <Icon name="bolt" size={14} color={tokens.color.danger} />
    <Text style={styles.chatErrorText}>{error}</Text>
  </View>
)}
```

```ts
chatError: {
  flexDirection:   'row',
  alignItems:      'center',
  gap:             6,
  backgroundColor: tokens.color.pastelPink,
  padding:         10,
  marginHorizontal: 12,
  borderRadius:    tokens.radius.sm,
  marginBottom:    6,
},
chatErrorText: {
  fontFamily: tokens.font.soft,
  fontSize:   12,
  color:      tokens.color.danger,
  flex:       1,
},
```

**Done when:**
- Cuando Lolo está "pensando" (antes del primer chunk), aparecen los 3 puntos animados.
- El texto de streaming aparece en una burbuja parcial mientras llega.
- Las VetCards se renderizan como cards tapeables con nombre, distancia y teléfono.
- Los errores de conexión aparecen sobre el input.
- `npx tsc --noEmit` exits 0.

---

## Resumen — orden para Cursor

| Orden | Task | Archivos tocados | Depende de |
|---|---|---|---|
| 1 | **FIX-1** · Doble postulación | `case/[id].tsx`, `types/case.ts`, `caseAdapter.ts` | Backend: `rescuers[].userId` |
| 2 | **FIX-2** · isOwnCase guard | `case/[id].tsx`, `types/case.ts`, `caseAdapter.ts` | Backend: `reporterId` |
| 3 | **FIX-3** · redux-persist | `store/index.ts`, `store/mmkvStorage.ts` (nuevo), `app/_layout.tsx` | Ninguno |
| 4 | **FIX-4** · Historial backend | `realtime/useAiChat.ts`, `services/api/chat.ts` (nuevo), `realtime/socketClient.ts` | FIX-3 + backend conv |
| 5 | **FIX-5** · Plan backend | `services/api/plan.ts` (nuevo), `case/[id]/rescue.tsx`, `store/slices/rescuePlanSlice.ts` | Backend: `/ai/plan` |
| 6 | **FIX-6** · UI chat | `case/[id]/rescue.tsx` | Ninguno |

FIX-1 y FIX-2 se pueden dar **juntos a Cursor** con el mismo contexto (`case/[id].tsx` + `types/case.ts` + `caseAdapter.ts`).  
FIX-6 se puede hacer **en paralelo** con FIX-3/4/5 — no comparte archivos.
