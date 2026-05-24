# M4 — Evolution & Polish · Task Planning for Parallel Agents

> **Generado:** 2026-05-24  
> **Estado M3:** 100% aplicado (working tree sin commit)  
> **Postman actualizado:** sí — contratos REST vigentes confirmados  
> **Nueva feature agregada:** IA post-foto para descripción automática (editable) en report screen  
>
> **Prerequisito de todos los agentes:** hacer commit limpio de M2+M3 antes de arrancar M4.

---

## Mapa de paralelismo

```
COMMIT-GATE (secuencial — antes de todo)
    └─ git add -A && tsc + lint → commit "feat: M2+M3 complete"

Luego, 3 tracks en paralelo:

  TRACK A              TRACK B              TRACK C
  ────────────         ────────────         ────────────
  T24 · AI foto        T25 · Evolución      T26 · Push notif
  (report screen)      (screen 6)           (notif infra)
       │                    │                    │
  T24b · adapter       T25b · API real      T26b · handler UI
  desc editable        evolución            mapa + deeplink
       │                    │
       └────────────────────┘
              │
         T27 · EAS builds
              │
         T28 · QA final
```

**Reglas de aislamiento:**
- Track A toca: `src/app/(main)/report.tsx`, `src/services/api/cases.ts` (leer), nuevo `src/services/api/aiPhoto.ts`
- Track B toca: `src/app/(main)/case/[id]/evolution.tsx`, `src/services/api/cases.ts` (leer), `src/types/case.ts`
- Track C toca: `src/app/_layout.tsx`, `src/hooks/usePushNotifications.ts` (nuevo), `src/features/map/MapScreen.tsx`
- **Ningún track modifica el mismo archivo.** `cases.ts` es read-only para A y B; escribirá solo un agente en T25b con review previo.

---

## COMMIT-GATE · Pre-M4 (secuencial, antes de abrir tracks)

**Responsable:** agente único o parent directamente.

```bash
cd /Users/elobredor/Desktop/lolo/lolo
npx tsc --noEmit        # debe ser 0 errores
npx expo lint           # debe ser 0 errores
git add -A
git commit -m "feat: M2+M3 complete — camera, report, case detail, rescue, AI chat, evolution stubs"
```

**Done when:** `git status` limpio. Sin esto, no abrir ningún track.

---

## TRACK A — IA post-foto · descripción automática editable

> **Nueva feature.** El usuario saca una foto → antes de llegar al form de reporte,
> la IA analiza la imagen y genera una descripción pre-cargada (especie, urgencia sugerida,
> tags). El usuario puede editarla antes de publicar.

### T24 · Endpoint `POST /ai/analyze-photo` y hook

**Agente:** worker con contexto de `camera.tsx`, `report.tsx`, `src/services/api/`

**Archivos que toca:**
- `src/services/api/aiPhoto.ts` — CREAR
- `src/hooks/usePhotoAnalysis.ts` — CREAR

**Contrato con el backend:**

```
POST /api/ai/analyze-photo
Authorization: Bearer <token>
Content-Type: multipart/form-data

Body:
  photo   File   imagen comprimida (mismo URI que se pasa al reporte)

Response 200:
{
  "data": {
    "species":     "perro" | "gato" | "otro",
    "urgency":     "critico" | "urgente" | "observacion",
    "description": "Perro de raza mediana, pelaje caramelo, con herida visible en pata trasera izquierda.",
    "tags":        ["herido", "asustado"]
  }
}
```

**`src/services/api/aiPhoto.ts`:**

```ts
import { httpClient } from '@/services/httpClient';
import { buildPhotoFile, appendPhotoToForm } from '@/services/api/upload';

export interface PhotoAnalysis {
  species:     'perro' | 'gato' | 'otro';
  urgency:     'critico' | 'urgente' | 'observacion';
  description: string;
  tags:        string[];
}

export interface AnalyzePhotoResponse {
  data: PhotoAnalysis;
}

export const aiPhotoApi = {
  analyze: async (photoUri: string): Promise<PhotoAnalysis> => {
    const form = new FormData();
    appendPhotoToForm(form, buildPhotoFile(photoUri));

    const res = await httpClient.post<AnalyzePhotoResponse>(
      '/ai/analyze-photo',
      form,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    return res.data.data;
  },
};
```

**`src/hooks/usePhotoAnalysis.ts`:**

```ts
import { useCallback, useState } from 'react';
import { aiPhotoApi, type PhotoAnalysis } from '@/services/api/aiPhoto';

type Status = 'idle' | 'loading' | 'done' | 'error';

export function usePhotoAnalysis() {
  const [status, setStatus]     = useState<Status>('idle');
  const [analysis, setAnalysis] = useState<PhotoAnalysis | null>(null);
  const [error, setError]       = useState<string | null>(null);

  const analyze = useCallback(async (photoUri: string) => {
    setStatus('loading');
    setError(null);
    try {
      const result = await aiPhotoApi.analyze(photoUri);
      setAnalysis(result);
      setStatus('done');
      return result;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al analizar la foto');
      setStatus('error');
      return null;
    }
  }, []);

  const reset = useCallback(() => {
    setStatus('idle');
    setAnalysis(null);
    setError(null);
  }, []);

  return { analyze, reset, status, analysis, error };
}
```

**Done when:**
- `aiPhotoApi.analyze(uri)` compila sin errores.
- `usePhotoAnalysis` retorna `{ analyze, status, analysis, error }`.
- `npx tsc --noEmit` exits 0.

---

### T24b · Integrar análisis IA en `report.tsx`

**Agente:** mismo worker de T24 (continuidad de contexto).

**Archivo que toca:** `src/app/(main)/report.tsx`

**Flujo completo:**

```
camera.tsx navega a report con { photoUri, lat, lng, address }
      ↓
report.tsx monta
      ↓
useEffect → usePhotoAnalysis.analyze(photoUri)   [spinner "Lolo está analizando la foto…"]
      ↓
análisis llega → setValue('description', analysis.description)
             → setValue('urgency', analysis.urgency)
             → setValue('species', analysis.species)
             → setSelectedTags(analysis.tags)
      ↓
UI muestra banner "Descripción generada por Lolo IA · puedes editarla"
      ↓
usuario edita a gusto → pulsa "Publicar reporte"
```

**UI a agregar en `report.tsx`:**

1. **Banner de análisis IA** — aparece mientras `status === 'loading'`:
   ```tsx
   // Antes del formulario, si isAnalyzing:
   <View style={styles.aiAnalyzingBanner}>
     <LoloMark size={28} />
     <Text style={styles.aiAnalyzingText}>Lolo está analizando la foto…</Text>
     <ActivityIndicator color={tokens.color.primary} />
   </View>
   ```

2. **Badge "generado por IA"** en la sección de descripción — aparece cuando `status === 'done'`:
   ```tsx
   <View style={styles.aiGeneratedBadge}>
     <Icon name="bolt" size={13} color={tokens.color.primary} />
     <Text style={styles.aiGeneratedText}>Generado por Lolo IA · puedes editarlo</Text>
   </View>
   ```

3. **Error silencioso** — si el análisis falla, el form sigue funcionando sin pre-fill. Mostrar un texto sutil bajo la foto: "No pudimos analizar la foto automáticamente."

4. **`useEffect`** que dispara el análisis al montar:
   ```ts
   useEffect(() => {
     if (photoUri) analyze(photoUri);
   }, [photoUri]);  // solo al montar
   ```

5. **`setValue` con `shouldDirty: false`** para que el usuario no vea los campos como "modificados" antes de interactuar.

**Estilos nuevos** (agregar al `StyleSheet.create` existente):
```ts
aiAnalyzingBanner: {
  flexDirection: 'row', alignItems: 'center', gap: 8,
  backgroundColor: tokens.color.surfaceAlt,
  borderRadius: tokens.radius.md, padding: 12,
  marginBottom: 12,
},
aiAnalyzingText: {
  fontFamily: tokens.font.soft, fontSize: 13, color: tokens.color.textSoft, flex: 1,
},
aiGeneratedBadge: {
  flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 6,
},
aiGeneratedText: {
  fontFamily: tokens.font.soft, fontSize: 11, color: tokens.color.primary,
},
```

**Done when:**
- Al entrar a report desde cámara, spinner de análisis aparece.
- Al completar, descripción, urgencia y tags se pre-llenan.
- El usuario puede editar libremente.
- Si el análisis falla, el form sigue funcional.
- `npx tsc --noEmit` exits 0.

---

## TRACK B — Pantalla 6 Evolución (real)

> `evolution.tsx` existe con mocks. Hay que conectar al backend y completar el flujo de cierre.

### T25 · Conectar galería de evolución al backend

**Agente:** worker con contexto de `evolution.tsx`, `src/services/api/cases.ts`, `src/types/case.ts`

**Archivos que toca:**
- `src/app/(main)/case/[id]/evolution.tsx` — reemplazar mocks por datos reales
- `src/types/case.ts` — verificar/agregar `EvolutionPhoto`, `CaseFeedComment`

**Endpoint disponible (confirmado en Postman):**

```
GET /api/cases/:id/timeline
Authorization: Bearer <token>

Response 200:
{ "data": EvolutionPhoto[] }
```

**Flujo en `evolution.tsx`:**

1. Al montar: `casesApi.getTimeline(id)` → reemplaza `MOCK_TIMELINE`.
2. Mientras carga: skeleton de 4 celdas (2 col grid).
3. Error: mensaje "No hay fotos aún · sé el primero en documentar" + CTA de subir foto.
4. Subir foto (ya existe el flow con `ImagePicker`) → llamar `casesApi.addEvolutionPhoto(id, photoUri, caption)` (ver T25b para el método nuevo).
5. Cerrar ciclo: `casesApi.closeCycle(id, { finalPhoto, caption })` — ya existe en `cases.ts`.

**Tipos a verificar en `src/types/case.ts`:**

```ts
export interface EvolutionPhoto {
  day:   number;
  tag?:  string;
  uri:   string;
  big?:  boolean;
  wide?: boolean;
  caption?: string;
}

export interface CaseFeedComment {
  id:     string;
  user:   string;
  avatar?: string;
  text:   string;
  ago:    string;
}
```

**Done when:**
- Galería carga desde `GET /cases/:id/timeline`.
- Loading y error states visibles.
- Subir foto llama al backend (o falla silenciosamente si T25b no está listo).
- `npx tsc --noEmit` exits 0.

---

### T25b · Agregar `addEvolutionPhoto` a `cases.ts`

**Agente:** mismo worker de T25.

> **⚠️ Este es el ÚNICO archivo compartido entre tracks. El agente de Track B escribe este método, Track A solo lee `cases.ts`.**

**Archivo que toca:** `src/services/api/cases.ts`

**Método a agregar:**

```ts
addEvolutionPhoto: async (
  id: string,
  photoUri: string,
  caption?: string,
): Promise<void> => {
  const form = new FormData();
  appendPhotoToForm(form, buildPhotoFile(photoUri));
  if (caption) form.append('caption', caption);

  await httpClient.post(`/cases/${id}/evolution`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
},
```

> **Nota:** `POST /cases/:id/evolution` no está en Postman actual — es endpoint esperado M4.
> Si el backend no lo tiene, el form falla con 404 y evolution.tsx lo maneja silenciosamente.

**Imports a agregar al top de `cases.ts`:**
```ts
import { appendPhotoToForm, buildPhotoFile } from '@/services/api/upload';
```

**Done when:** `casesApi.addEvolutionPhoto(id, uri)` compila. `npx tsc --noEmit` exits 0.

---

## TRACK C — Push Notifications

### T26 · Infraestructura de push notifications

**Agente:** worker con contexto de `app.json`, `_layout.tsx`, paquetes instalados.

**Archivos que toca:**
- `src/hooks/usePushNotifications.ts` — CREAR
- `src/app/_layout.tsx` — agregar inicialización
- `src/services/api/index.ts` — agregar `notificationsApi` (ver abajo)

**Referencia:** `Lolo-Expo-Frontend.md §16`.

**`src/hooks/usePushNotifications.ts`:**

```ts
import { useEffect, useRef } from 'react';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { httpClient } from '@/services/httpClient';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge:  false,
    shouldShowBanner: true,
    shouldShowList:   true,
  }),
});

async function registerForPushNotificationsAsync(): Promise<string | null> {
  if (!Device.isDevice) return null;

  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;

  if (existing !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') return null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('lolo-alerts', {
      name: 'Alertas Lolo',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor:       '#E08A2E',
    });
  }

  const token = await Notifications.getExpoPushTokenAsync();
  return token.data;
}

export function usePushNotifications() {
  const notifListener    = useRef<Notifications.EventSubscription | null>(null);
  const responseListener = useRef<Notifications.EventSubscription | null>(null);

  useEffect(() => {
    registerForPushNotificationsAsync().then((token) => {
      if (!token) return;
      // Register token with backend
      httpClient.post('/users/push-token', { token }).catch(() => {
        // Non-critical — proceed silently
      });
    });

    notifListener.current = Notifications.addNotificationReceivedListener((notif) => {
      console.log('[Lolo] notification received:', notif.request.content.title);
    });

    responseListener.current = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as { caseId?: string };
      if (data?.caseId) {
        // Navigation handled by T26b deeplink handler
      }
    });

    return () => {
      notifListener.current?.remove();
      responseListener.current?.remove();
    };
  }, []);
}
```

**Integrar en `_layout.tsx`:**

```ts
import { usePushNotifications } from '@/hooks/usePushNotifications';

// Dentro de RootLayout, después de SplashScreen:
usePushNotifications();
```

**Done when:**
- App pide permiso de notificaciones en primer arranque.
- Token se registra en backend (falla silenciosamente si endpoint no existe).
- `npx tsc --noEmit` exits 0.

---

### T26b · Deeplink desde notificación → caso en mapa

**Agente:** mismo worker de T26.

**Archivo que toca:** `src/app/_layout.tsx`

**Problema:** cuando el usuario toca una notificación con `caseId`, debe navegar a `/(main)/case/[id]` aunque la app estuviera cerrada.

**Implementación:**

```ts
import { useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';

// Dentro de RootLayout — después de fontsLoaded:
const router = useRouter();

useEffect(() => {
  // Handle notification that opened the app from background/killed
  Notifications.getLastNotificationResponseAsync().then((response) => {
    if (!response) return;
    const data = response.notification.request.content.data as { caseId?: string };
    if (data?.caseId) {
      router.push(`/(main)/case/${data.caseId}`);
    }
  });

  // Handle notification tap while app is in foreground/background
  const sub = Notifications.addNotificationResponseReceivedListener((response) => {
    const data = response.notification.request.content.data as { caseId?: string };
    if (data?.caseId) {
      router.push(`/(main)/case/${data.caseId}`);
    }
  });

  return () => sub.remove();
}, [fontsLoaded]);
```

**Done when:**
- Tocar notificación con `caseId` navega a `/(main)/case/[caseId]`.
- Si la app estaba cerrada, abre y navega correctamente.
- No hay doble-navegación cuando la app está en primer plano.

---

## T27 · EAS builds producción (secuencial — después de A, B, C)

**Agente:** único — después de validar A+B+C.

**Archivos que toca:**
- `eas.json` — verificar perfil `production`
- `app.json` — verificar `bundleIdentifier` / `package` / versión

**Checklist antes de correr builds:**

```bash
# Verificar que todo compila
npx tsc --noEmit
npx expo lint

# Verificar version bump
# app.json: "version": "1.0.0", "buildNumber": "1", "versionCode": 1

# iOS build
eas build --platform ios --profile production

# Android build
eas build --platform android --profile production
```

**`eas.json` esperado:**

```json
{
  "cli": { "version": ">= 12.0.0" },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal"
    },
    "preview": {
      "distribution": "internal",
      "android": { "buildType": "apk" }
    },
    "production": {
      "autoIncrement": true,
      "env": {
        "EXPO_PUBLIC_API_URL": "http://192.168.31.139:3000/api"
      }
    }
  },
  "submit": { "production": {} }
}
```

**Done when:**
- iOS build completes in EAS dashboard.
- Android `.aab` completes.
- Builds disponibles para distribución interna.

---

## T28 · QA checklist final (secuencial — después de T27)

**Agente o humano:** reviewer + QA manual en dispositivo físico.

**Plataformas:** iOS (iPhone) + Android (físico).

### Flujo core

- [ ] App abre — splash cream → login screen con LoloLogo
- [ ] Login con email/password real → mapa carga con casos cercanos
- [ ] Pins animan (pulse crítico)
- [ ] Tap pin → bottom sheet → CTA → case detail
- [ ] Case detail: todas las secciones, timeline real (si backend lo tiene)
- [ ] "Voy por él" → rescue screen → chat IA funciona (streaming)
- [ ] Plan de 5 pasos avanza al confirmar
- [ ] Evolution screen: galería carga (o empty state)

### Feature nueva — IA post-foto

- [ ] Tap FAB → camera → foto tomada
- [ ] Spinner "Lolo analizando…" aparece en report screen
- [ ] Descripción se pre-llena con texto generado
- [ ] Usuario edita y publica → caso aparece en mapa
- [ ] Si análisis falla → form funciona sin pre-fill

### Push notifications

- [ ] App pide permiso en primer arranque
- [ ] Token se registra (verificar logs backend)
- [ ] Notificación de prueba (desde backend/EAS) llega al dispositivo
- [ ] Tap en notificación → navega al caso correcto

### Criterios de corte M4

- [ ] `npx tsc --noEmit` exits 0 en el build final
- [ ] `npx expo lint` exits 0
- [ ] 0 errores en Metro en cold start (dispositivo físico)
- [ ] Flujo completo en iOS y Android sin crashes

---

## Resumen de agentes y archivos

| Agente | Task | Archivos (escritura) | Paralelo con |
|--------|------|---------------------|--------------|
| commit-gate | COMMIT-GATE | (solo git) | nadie |
| worker-A | T24 + T24b | `aiPhoto.ts` (nuevo), `usePhotoAnalysis.ts` (nuevo), `report.tsx` | B y C |
| worker-B | T25 + T25b | `evolution.tsx`, `types/case.ts`, `cases.ts` (addEvolutionPhoto) | A y C |
| worker-C | T26 + T26b | `usePushNotifications.ts` (nuevo), `_layout.tsx` | A y B |
| worker-D | T27 | `eas.json`, `app.json` | nadie (post A+B+C) |
| reviewer | T28 | ninguno (QA) | nadie (último) |

**Conflictos conocidos a resolver antes de merge:**
- `_layout.tsx`: Track C agrega `usePushNotifications()`. Si otro track también tocó `_layout`, mergear manualmente.
- `cases.ts`: Track B agrega `addEvolutionPhoto`. Track A NO debe tocar este archivo.

---

## Backend gaps que bloquean M4

| Gap | Task afectada | Workaround si no está |
|-----|-------------|------------------------|
| `POST /api/ai/analyze-photo` | T24 | Desactivar análisis IA; form funciona sin pre-fill |
| `GET /api/cases/:id/timeline` (fotos evolución) | T25 | Mantener mock temporal `MOCK_TIMELINE` |
| `POST /api/cases/:id/evolution` | T25b | Botón "subir foto" muestra toast "próximamente" |
| `POST /api/users/push-token` | T26 | httpClient falla silenciosamente — no bloquea |
| EAS credentials iOS/Android | T27 | Configurar con `eas credentials` antes de build |
