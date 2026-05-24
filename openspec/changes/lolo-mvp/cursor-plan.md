# Cursor Plan — Lolo MVP · M2 Core Flow
# Tasks para Cursor: T15 · T17 · T20 · T21

> Este archivo es la instrucción completa para Cursor.
> Cada task es independiente. Hacelas en orden: T15 → T17 → T20 → T21.
> Después de cada task: corrés `npx tsc --noEmit` y `npx expo lint`. Cero errores antes de pasar a la siguiente.
>
> Tasks que NO están acá (T16, T18, T19) las maneja pi con sdd-apply — no las toques.

---

## Contexto del proyecto

- **Stack:** React Native + Expo 54, TypeScript strict, Expo Router file-based routing
- **Path alias:** `@/*` → `src/*`
- **Convenciones clave:**
  - Tabs para indentación (no espacios)
  - Default exports en componentes, named exports en hooks/utils
  - Strings de usuario en español, identificadores en inglés
  - Nunca `AsyncStorage` directo — siempre vía `src/utils/storageUtils.ts`
  - Nunca inline `StyleSheet` en el componente si hay archivo de estilos separado
- **Verificación obligatoria después de cada task:**
  ```bash
  npx tsc --noEmit
  npx expo lint
  ```

---

## T15 · Fix type system + consolidate mocks

**Estado:** ⬜ pendiente · **Blocker para:** T16, T20

### Archivos a modificar

| Archivo | Acción |
|---------|--------|
| `src/types/case.ts` | MODIFICAR — agregar interface + campo |
| `src/mocks/cases.ts` | MODIFICAR — agregar `timeline` a los 4 casos |

### `src/types/case.ts` — qué agregar

Agregar la nueva interface **antes** de `interface RescueCase`:

```ts
export interface CaseTimelineEvent {
	t:      string;
	who:    string;
	action: string;
	icon:   'report' | 'eye' | 'run' | 'check' | 'home' | 'med';
}
```

Agregar al final de `interface RescueCase` (antes del cierre `}`):

```ts
	timeline: CaseTimelineEvent[];
```

### `src/mocks/cases.ts` — qué agregar

Agregar el campo `timeline` a cada uno de los 4 objetos en `MOCK_CASES`.
El campo va al final de cada objeto, antes del cierre `}`:

**p1** (id: 'p1', Sin nombre, critico):
```ts
timeline: [
  { t: 'hace 4 min',  who: 'María J.',   action: 'reportó el caso',       icon: 'report' },
  { t: 'hace 2 min',  who: 'Carlos R.',  action: 'va en camino · 4 min',  icon: 'run'    },
  { t: 'hace 1 min',  who: 'Sofía M.',   action: 'va en camino · 12 min', icon: 'run'    },
],
```

**p2** (id: 'p2', Caramelo, urgente):
```ts
timeline: [
  { t: 'hace 17 min', who: 'Andrés P.', action: 'reportó el caso',       icon: 'report' },
  { t: 'hace 12 min', who: 'Andrés P.', action: 'va en camino · 6 min',  icon: 'run'    },
],
```

**p3** (id: 'p3', gato, observacion):
```ts
timeline: [
  { t: 'hace 32 min', who: 'Luis F.',   action: 'reportó el caso',       icon: 'report' },
],
```

**p4** (id: 'p4', Negrito, rescatado):
```ts
timeline: [
  { t: 'hace 1 h',    who: 'Sofía M.',   action: 'reportó el caso',      icon: 'report' },
  { t: 'hace 55 min', who: 'Diego R.',   action: 'rescató',              icon: 'check'  },
  { t: 'hace 50 min', who: 'Vet Amigos', action: 'en hogar temporal',    icon: 'home'   },
],
```

### Done when

- `npx tsc --noEmit` → 0 errores (los 5 errores de `home.tsx` desaparecen del tipo, quedan solo los de `lat`/`lng`)
- Los 4 objetos en `MOCK_CASES` tienen `timeline`

---

## T17 · Extend Icon + fix lint warnings

**Estado:** ⬜ pendiente · **Depende de:** ninguna · **Bloqueada por:** nada

### Archivos a modificar

| Archivo | Acción |
|---------|--------|
| `src/components/ui/Icon.tsx` | MODIFICAR — 16 iconos nuevos + limpiar import |
| `src/app/_layout.tsx` | MODIFICAR — mover `require` Reactotron |
| `src/utils/storageUtils.ts` | MODIFICAR — eliminar 4 directivas `eslint-disable` |

---

### `src/components/ui/Icon.tsx`

#### 1. Limpiar el import SVG

Línea actual:
```ts
import Svg, { Circle, Path, Rect } from 'react-native-svg';
```
Cambiar a (eliminar `Rect` — no se usa):
```ts
import Svg, { Circle, Path } from 'react-native-svg';
```

#### 2. Extender `IconName` union

Reemplazar la union actual con esta (agrega los 16 nuevos al final):

```ts
export type IconName =
	| 'location'
	| 'bell'
	| 'search'
	| 'filter'
	| 'plus'
	| 'eye'
	| 'run'
	| 'arrow'
	| 'share'
	| 'hand'
	| 'layers'
	| 'camera'
	| 'close'
	| 'arrowLeft'
	| 'heart'
	| 'send'
	| 'check'
	| 'checkCircle'
	| 'chat'
	| 'bolt'
	| 'clock'
	| 'home'
	| 'med'
	| 'gift'
	| 'flag'
	| 'flip'
	| 'gallery';
```

#### 3. Agregar las 16 entradas al objeto `PATHS`

Todas las rutas vienen de `inspiration/src/ui.jsx` (`RPIcon` `paths` object).
Agregalas al final del objeto `PATHS`, antes del cierre `}`:

```tsx
camera: (
  <>
    <Path d="M4 8h3l2-3h6l2 3h3v11H4z" />
    <Circle cx="12" cy="13.5" r="3.5" />
  </>
),
close: (
  <Path d="M6 6l12 12M18 6L6 18" />
),
arrowLeft: (
  <Path d="M19 12H5M11 6l-6 6 6 6" />
),
heart: (
  <Path d="M12 20s-7-4.5-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.5-7 10-7 10z" />
),
send: (
  <Path d="M4 12l16-8-5 18-3-7-8-3z" />
),
check: (
  <Path d="M4 12l5 5L20 6" />
),
checkCircle: (
  <>
    <Circle cx="12" cy="12" r="9" />
    <Path d="M8 12l3 3 5-5" />
  </>
),
chat: (
  <>
    <Path d="M4 5h16v10H8l-4 4V5z" />
    <Path d="M8 9h8M8 12h5" />
  </>
),
bolt: (
  <Path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" />
),
clock: (
  <>
    <Circle cx="12" cy="12" r="9" />
    <Path d="M12 7v5l3 2" />
  </>
),
home: (
  <Path d="M4 11L12 4l8 7v9h-5v-6H9v6H4v-9z" />
),
med: (
  <>
    <Path d="M4 8h16v12H4z" />
    <Path d="M8 8V5h8v3M12 12v4M10 14h4" />
  </>
),
gift: (
  <>
    <Path d="M4 9h16v11H4zM2 9h20M12 9v11" />
    <Path d="M9 9c-3 0-4-4-1-4s3 4 3 4zM15 9c3 0 4-4 1-4s-3 4-3 4z" />
  </>
),
flag: (
  <Path d="M12 2a6 6 0 016 6c0 4-6 13-6 13S6 12 6 8a6 6 0 016-6z" />
),
flip: (
  <>
    <Path d="M20 7H4M4 7l4-4M4 7l4 4M4 17h16M16 17l4 4M16 17l4-4" />
  </>
),
gallery: (
  <>
    <Path d="M3 3h18v18H3z" />
    <Circle cx="8.5" cy="8.5" r="1.5" />
    <Path d="M21 15l-5-5L5 21" />
  </>
),
```

> **Nota:** `run` ya existe en el archivo — **no lo agregues de nuevo**. El path actual `<circle cx="13" cy="4" r="2"/><path d="M7 10l4-3 3 3 3 2-2 4M10 15l-3 6M14 14l3 6"/>` coincide con `ui.jsx`. OK.

---

### `src/app/_layout.tsx`

**Problema:** el bloque `if (__DEV__) require(...)` está al inicio del archivo, antes de los imports estáticos. Eso genera 12 warnings `import/first`.

**Fix:** mover el bloque `require` para que quede **después** de todos los imports estáticos, justo antes del `SplashScreen.preventAutoHideAsync()`.

El archivo actual empieza así:
```ts
// Reactotron — debe importarse antes que cualquier cosa que use Redux,
// para que el enhancer ya esté disponible cuando se cree el store.
if (__DEV__) {
  require('../../ReactotronConfig');
}

import { ... } from '@expo-google-fonts/nunito';
// ... resto de imports
```

Debe quedar así:
```ts
import { ... } from '@expo-google-fonts/nunito';
// ... todos los imports estáticos primero ...

// Reactotron — conditional dev import
// eslint-disable-next-line @typescript-eslint/no-require-imports
if (__DEV__) require('../../ReactotronConfig');

SplashScreen.preventAutoHideAsync();
```

---

### `src/utils/storageUtils.ts`

Eliminar las 4 líneas `// eslint-disable-next-line no-console` que están encima de cada `console.warn(...)`. La regla `no-console` no está activa en este proyecto — las directivas están generando warnings de "unused directive".

Estas son las 4 ocurrencias a eliminar (líneas 22, 38, 48, 57 aprox):
```ts
// eslint-disable-next-line no-console   ← eliminar SOLO esta línea, dejar el console.warn
console.warn(`[storageUtils] setData("${key}") falló:`, err);
```

### Done when

- `npx expo lint` → 0 errores, 0 warnings
- `npx tsc --noEmit` → 0 errores (mismo estado que dejó T15/T16)
- Los 27 icons están en `PATHS` sin duplicados

---

## T20 · Case detail screen (full)

**Estado:** ⬜ pendiente · **Depende de:** T15 (tipos), T17 (icons)

### Archivos a modificar

| Archivo | Acción |
|---------|--------|
| `src/app/(main)/case/[id].tsx` | REEMPLAZAR stub completo |

### Referencia visual

Portear **`RPScreenDetail`** de `inspiration/src/screen-detail.jsx` a React Native.
Ese archivo es la fuente de verdad para layout, colores y comportamiento.
Diferencias clave al portar de web a RN:

| Web | React Native |
|-----|-------------|
| `div` con `background: url(...)` | `<Image>` de `expo-image` |
| `position: sticky; bottom: 0` | `position: 'absolute'` + `useSafeAreaInsets().bottom` |
| `linear-gradient(...)` CSS | `<LinearGradient>` de `expo-linear-gradient` |
| `animation: rpBlink` CSS | `Animated.loop(Animated.sequence([...]))` de React Native |
| `onClick` | `onPress` |
| `style={{ fontFamily: t.fontHead }}` | `fontFamily: tokens.font.head` |

### Implementación — 9 secciones en orden

**Imports necesarios:**
```tsx
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import {
  Animated, Linking, Pressable, ScrollView,
  StyleSheet, Text, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/ui/Avatar';
import { Icon } from '@/components/ui/Icon';
import { Pill } from '@/components/ui/Pill';
import { getCaseById } from '@/mocks/cases';
import { tokens } from '@/theme/tokens';
import type { CaseTimelineEvent } from '@/types/case';
```

---

**Sección 1 — Hero image**
```tsx
<View style={{ position: 'relative', height: 280 }}>
  <Image source={{ uri: caseItem.photo }} style={StyleSheet.absoluteFill} contentFit="cover" />
  <LinearGradient
    colors={['transparent', tokens.color.bg]}
    style={[StyleSheet.absoluteFill, { top: '40%' }]}
  />
</View>
```

---

**Sección 2 — Top nav overlay** (absolute sobre el hero, `top: 12, left: 12, right: 12`)
```tsx
<View style={styles.topNav}>
  <Pressable style={styles.navBtn} onPress={() => router.back()}>
    <Icon name="arrowLeft" size={18} color={tokens.color.text} />
  </Pressable>
  <View style={{ flexDirection: 'row', gap: 8 }}>
    <Pressable style={styles.navBtn}>
      <Icon name="share" size={17} color={tokens.color.text} />
    </Pressable>
    <Pressable style={styles.navBtn}>
      <Icon name="heart" size={17} color={tokens.color.danger} />
    </Pressable>
  </View>
</View>
```
`navBtn` style: `width:40, height:40, borderRadius:20, bg: tokens.color.surface, ...tokens.shadow.sm, alignItems/justifyContent: center`

---

**Sección 3 — EN VIVO badge** (absolute, centrado sobre el hero, `top: 14`)

El punto parpadea con `Animated.loop`:
```tsx
const blink = useRef(new Animated.Value(1)).current;
useEffect(() => {
  Animated.loop(
    Animated.sequence([
      Animated.timing(blink, { toValue: 0, duration: 600, useNativeDriver: true }),
      Animated.timing(blink, { toValue: 1, duration: 600, useNativeDriver: true }),
    ])
  ).start();
}, [blink]);
```
Badge: fondo `tokens.color.danger`, texto `EN VIVO · {viewers} viendo`, punto blanco animado.

---

**Sección 4 — Main card** (`marginTop: -40, zIndex: 2`, fondo `tokens.color.surface`, `borderRadius: tokens.radius.lg`, `padding: 16`, shadow)

Contenido:
- Fila nombre + `<Pill>` urgencia + `<Pill>` status
- Fila meta: `<Icon name="location" size={13}>` + `{location} · a {distance} · {ago}`
- Párrafo descripción
- Fila reporter: `<Avatar uri={reporterAvatar} size={36}>` + nombre + botón "Seguir" (ghost, `tokens.color.primarySoft`)

Colores urgencia para Pill:
```ts
const URGENCY_COLOR = {
  critico:     tokens.color.danger,
  urgente:     tokens.color.accent,
  observacion: tokens.color.success,
} as const;
```

---

**Sección 5 — Coming card** (solo si `caseItem.comingCount > 0`)

Fondo `tokens.color.accent`, `borderRadius: tokens.radius.lg`, `padding: 16`.

- Header: `<Icon name="run" size={20}>` + `"{comingCount} rescatista(s) van en camino"`
- Por cada `coming[i]`: fila con `<Avatar>` + nombre + modo + ETA + botón chat (deshabilitado, `opacity: 0.4`)
- Separador entre filas: `borderTopWidth: 1, borderColor: 'rgba(0,0,0,0.08)'` (excepto el primero)

---

**Sección 6 — Timeline card** (fondo `tokens.color.surface`, shadow)

Header: `<Icon name="clock" size={18} color={tokens.color.primary}>` + "Línea de tiempo"

Para cada evento en `caseItem.timeline`:
- Línea vertical: `position: absolute, left: 16, top: 8, bottom: 8, width: 2, bg: tokens.color.border`
- Nodo icono: círculo 34×34, fondo `tokens.color.accent` si es el último, `tokens.color.primarySoft` si no
- Mapeo de iconos:
  ```ts
  const TIMELINE_ICON: Record<CaseTimelineEvent['icon'], IconName> = {
    report: 'flag',
    eye:    'eye',
    run:    'run',
    check:  'checkCircle',
    home:   'home',
    med:    'med',
  };
  ```
- Texto: `<b>{event.who}</b> {event.action}` + timestamp abajo

---

**Sección 7 — Location mini-map** (fondo `tokens.color.surface`, shadow)

Header: "Ubicación" + "Abrir en mapa →" (Pressable, color `tokens.color.primary`)
```ts
onPress={() => Linking.openURL(
  `https://maps.google.com/?q=${caseItem.latitude},${caseItem.longitude}`
)}
```
Placeholder del mapa: `View height:120, borderRadius: tokens.radius.sm, bg: tokens.color.surfaceAlt`
con un mini pin SVG centrado (puede ser `<Icon name="flag" size={24} color={tokens.color.danger}>`).

---

**Sección 8 — Donation card** (solo si `status === 'rescatado' || status === 'en_rescate'`)

Fondo gradiente `[tokens.color.primary, tokens.color.primaryDeep]` (LinearGradient), `borderRadius: tokens.radius.lg`.
- Header: `<Icon name="gift" size={20} color="#fff">` + "Ayuda con sus gastos vet"
- Subtítulo: "Meta: $450.000 · Van $180.000 de 23 personas" (hardcoded mock)
- Barra progreso: fondo `rgba(255,255,255,0.25)`, fill `tokens.color.accent`, `width: '40%'`
- Botón: "Donar · desde $5.000", fondo blanco, texto `tokens.color.primary`

---

**Sección 9 — Sticky bottom bar**

Ocultar cuando `status` es `'rescatado' | 'hogar_temporal' | 'adoptado'`.

```tsx
const [going, setGoing] = useState(false);

// Sticky bar: position absolute, bottom: insets.bottom, left: 0, right: 0
// backdropColor: `${tokens.color.surface}f0`, borderTop: tokens.color.border
<View style={[styles.bottomBar, { bottom: insets.bottom }]}>
  <Pressable
    style={[styles.goBtn, { backgroundColor: going ? tokens.color.success : tokens.color.accent }]}
    onPress={() => setGoing(v => !v)}
  >
    <Icon name={going ? 'checkCircle' : 'run'} size={20} color={going ? '#fff' : tokens.color.text} />
    <Text style={styles.goBtnText}>{going ? '¡Vas en camino!' : 'Voy por él'}</Text>
  </Pressable>
  <Pressable style={[styles.chatBtn, { opacity: 0.4 }]}>
    <Icon name="chat" size={22} color="#fff" />
  </Pressable>
</View>
```

---

**Fallback (id no encontrado):**
```tsx
if (!caseItem) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.color.bg }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <Text style={{ fontFamily: tokens.font.head, fontSize: 18, color: tokens.color.text }}>
          Caso no encontrado
        </Text>
        <Button label="Volver" onPress={() => router.back()} variant="ghost" />
      </View>
    </SafeAreaView>
  );
}
```

### Done when

- Las 9 secciones renderizan con datos de `getCaseById(id)` de los mocks
- "Voy por él" cambia a "¡Vas en camino!" al tocar
- "Abrir en mapa →" abre Google Maps
- `id` inválido muestra el fallback
- `npx tsc --noEmit` → 0 errores nuevos

---

## T21 · API layer: cases + sightings

**Estado:** ⬜ pendiente · **Depende de:** T15 (tipos)

### Archivos a crear/modificar

| Archivo | Acción |
|---------|--------|
| `src/services/api/cases.ts` | CREAR (nuevo) |
| `src/services/api/sightings.ts` | CREAR (nuevo) |
| `src/services/api/index.ts` | MODIFICAR — reemplazar contenido actual |

### `src/services/api/cases.ts` — crear completo

```ts
import { httpClient } from '@/services/httpClient';
import type { RescueCase } from '@/types/case';

export const casesApi = {
	getAll:  () => httpClient.get<RescueCase[]>('/cases'),
	getById: (id: string) => httpClient.get<RescueCase>(`/cases/${id}`),
	claim:   (id: string) => httpClient.post(`/cases/${id}/claim`),
};
```

### `src/services/api/sightings.ts` — crear completo

```ts
import { httpClient } from '@/services/httpClient';
import type { RescueCase } from '@/types/case';

export interface CreateSightingPayload {
	urgency:      'critico' | 'urgente' | 'observacion';
	species:      'perro' | 'gato' | 'otro';
	description?: string;
	latitude:     number;
	longitude:    number;
	location:     string;
	photoUri:     string;
}

export const sightingsApi = {
	create: (payload: CreateSightingPayload) => {
		const form = new FormData();
		(Object.keys(payload) as (keyof CreateSightingPayload)[]).forEach((k) =>
			form.append(k, String(payload[k]))
		);
		return httpClient.post<RescueCase>('/sightings', form, {
			headers: { 'Content-Type': 'multipart/form-data' },
		});
	},
};
```

### `src/services/api/index.ts` — reemplazar contenido actual

El archivo actual solo tiene `export const api = {} as const`.
Reemplazarlo con:

```ts
import { casesApi }     from './cases';
import { sightingsApi } from './sightings';

export const api = {
	cases:     casesApi,
	sightings: sightingsApi,
} as const;

export type Api = typeof api;
```

### Done when

- Los 3 archivos existen con el contenido exacto
- `npx tsc --noEmit` → 0 errores
- `api.cases.getAll()` y `api.sightings.create()` son callable

---

## Checklist de entrega

Cuando termines los 4 tasks, corrés esto y pegás el output acá:

```bash
npx tsc --noEmit && echo "TS: OK" || echo "TS: ERRORS"
npx expo lint && echo "LINT: OK" || echo "LINT: WARNINGS"
```

El resultado esperado:
```
TS: OK
LINT: OK
```
