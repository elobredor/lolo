# Lolo · guía de implementación front-end en Expo

> **Lolo** es la app que enciende la señal cuando un perro callejero (raza Caramelo) necesita ayuda. Esta guía describe cómo llevar el prototipo HTML (`Lolo.html`) a una app real con **Expo + React Native + TypeScript**, con el mínimo de dependencias y todo el flujo fundamental funcionando.
>
> Este documento es complementario a `docs/rescaPET.md` (la especificación de producto y backend). Si hay diferencias, este `.md` manda para todo lo que sea **front-end mobile**.

---

## Tabla de contenidos

1. [Setup del proyecto](#1-setup-del-proyecto)
2. [Dependencias](#2-dependencias)
3. [Estructura de carpetas](#3-estructura-de-carpetas)
4. [Sistema de diseño (tokens)](#4-sistema-de-diseño-tokens)
5. [Componentes de marca](#5-componentes-de-marca)
6. [Navegación · 6 pantallas](#6-navegación--6-pantallas)
7. [Pantalla 1 · Mapa en vivo](#7-pantalla-1--mapa-en-vivo)
8. [Pantalla 2 · Cámara con geolocalización](#8-pantalla-2--cámara-con-geolocalización)
9. [Pantalla 3 · Reportar avistamiento](#9-pantalla-3--reportar-avistamiento)
10. [Pantalla 4 · Detalle · Yo lo rescato](#10-pantalla-4--detalle--yo-lo-rescato)
11. [Pantalla 5 · Rescate activo · IA + planner](#11-pantalla-5--rescate-activo--ia--planner)
12. [Pantalla 6 · Evolución · cierre del ciclo](#12-pantalla-6--evolución--cierre-del-ciclo)
13. [Estado global (Redux Toolkit)](#13-estado-global-redux-toolkit)
14. [Integración con la IA (Lolo chatbot)](#14-integración-con-la-ia-lolo-chatbot)
15. [WebSockets · señal en vivo](#15-websockets--señal-en-vivo)
16. [Push notifications](#16-push-notifications)
17. [Permisos · cámara, ubicación, galería](#17-permisos--cámara-ubicación-galería)
18. [Build y deploy (EAS)](#18-build-y-deploy-eas)
19. [Checklist QA](#19-checklist-qa)

---

## 1. Setup del proyecto

```bash
npx create-expo-app@latest lolo --template
# elige: Blank (TypeScript)

cd lolo

# Expo Router (file-based)
npx expo install expo-router react-native-safe-area-context react-native-screens \
  expo-linking expo-constants expo-status-bar
```

**`app.json`** (extracto):

```json
{
  "expo": {
    "name": "Lolo",
    "slug": "lolo",
    "scheme": "lolo",
    "orientation": "portrait",
    "icon": "./assets/app-icon.png",
    "userInterfaceStyle": "light",
    "splash": {
      "image": "./assets/splash.png",
      "resizeMode": "contain",
      "backgroundColor": "#FFF4E0"
    },
    "plugins": [
      "expo-router",
      ["expo-camera",      { "cameraPermission": "Lolo necesita la cámara para tomar la foto del can." }],
      ["expo-location",    { "locationAlwaysAndWhenInUsePermission": "Lolo registra dónde encontraste al can." }],
      ["expo-image-picker",{ "photosPermission": "Lolo necesita acceso a tu galería." }],
      ["expo-notifications", { "icon": "./assets/notif.png", "color": "#E08A2E" }]
    ],
    "android": {
      "package": "co.lolo.app",
      "adaptiveIcon": { "foregroundImage": "./assets/adaptive.png", "backgroundColor": "#F4B85A" },
      "permissions": ["CAMERA","ACCESS_FINE_LOCATION","ACCESS_COARSE_LOCATION"]
    },
    "ios": {
      "bundleIdentifier": "co.lolo.app",
      "supportsTablet": false,
      "infoPlist": {
        "NSCameraUsageDescription": "Lolo necesita la cámara para tomar la foto del can.",
        "NSLocationWhenInUseUsageDescription": "Lolo registra dónde encontraste al can.",
        "NSPhotoLibraryUsageDescription": "Lolo necesita acceso a tu galería."
      }
    }
  }
}
```

---

## 2. Dependencias

```bash
# Mapas, cámara, ubicación, fotos
npx expo install react-native-maps expo-camera expo-location expo-image-picker expo-image-manipulator

# Estado y redes
npm i @reduxjs/toolkit react-redux
npm i socket.io-client
npm i react-native-mmkv

# Formularios y validación
npm i react-hook-form zod @hookform/resolvers

# Iconos (vectoriales, sin emoji)
npx expo install react-native-svg
npm i lucide-react-native       # o construye los iconos a mano (recomendado para identidad propia)

# Animaciones
npx expo install react-native-reanimated react-native-gesture-handler
npm i moti

# Notificaciones
npx expo install expo-notifications expo-device

# Tipografía
npx expo install expo-font @expo-google-fonts/nunito
```

> **Importante** — no uses emoji en la UI. Toda iconografía se hace con `react-native-svg` (componentes propios) o con `lucide-react-native`. Esto mantiene la marca consistente y permite teñirlos con el color caramelo.

---

## 3. Estructura de carpetas

```
lolo/
├── app/                              # Expo Router
│   ├── (tabs)/
│   │   └── index.tsx                 # Mapa (pantalla principal)
│   ├── camera.tsx                    # Pantalla 2
│   ├── report.tsx                    # Pantalla 3
│   ├── case/
│   │   ├── [id].tsx                  # Pantalla 4 — detalle
│   │   ├── [id]/rescue.tsx           # Pantalla 5 — IA + planner
│   │   └── [id]/evolution.tsx        # Pantalla 6 — cierre
│   └── _layout.tsx                   # Redux Provider + theme + fonts
├── src/
│   ├── theme/
│   │   ├── tokens.ts                 # Paleta caramelo, radios, sombras
│   │   └── ThemeProvider.tsx
│   ├── brand/
│   │   ├── LoloMark.tsx              # huella redonda
│   │   ├── LoloLogo.tsx              # mark + wordmark
│   │   ├── LoloSignal.tsx            # ilustración "bat-signal"
│   │   └── LoloAppIcon.tsx
│   ├── components/
│   │   ├── Button.tsx
│   │   ├── Pill.tsx
│   │   ├── Avatar.tsx
│   │   ├── Icon.tsx                  # wrapper SVG (paw, hand, flag, location…)
│   │   ├── MapPin.tsx
│   │   ├── ChatBubble.tsx
│   │   └── PlannerStep.tsx
│   ├── features/
│   │   ├── map/        screen + hooks
│   │   ├── camera/     screen + hooks (camera + GPS)
│   │   ├── report/     screen + form (RHF + zod)
│   │   ├── case/       detalle + rescate + evolución
│   │   └── ai/         chat con Lolo (IA)
│   ├── api/
│   │   ├── baseApi.ts                # RTK Query
│   │   ├── casesApi.ts
│   │   ├── aiApi.ts                  # /ai/chat, /ai/plan, /ai/photo-checkin
│   │   └── alliesApi.ts              # vets/hogares cerca
│   ├── store/
│   │   ├── index.ts
│   │   ├── authSlice.ts
│   │   ├── locationSlice.ts
│   │   └── liveSlice.ts              # WS por caso
│   ├── realtime/
│   │   └── socket.ts
│   ├── hooks/
│   │   ├── useLocation.ts
│   │   ├── useCamera.ts
│   │   └── useAIChat.ts
│   ├── utils/
│   │   ├── format.ts
│   │   └── distance.ts
│   └── types/
│       ├── case.ts
│       └── user.ts
├── assets/
│   ├── app-icon.png                  # 1024×1024 (exportado del LoloAppIcon)
│   ├── adaptive.png
│   ├── splash.png
│   └── fonts/                        # Nunito si se sirve local
└── eas.json
```

---

## 4. Sistema de diseño (tokens)

`src/theme/tokens.ts`:

```ts
export const tokens = {
  color: {
    bg:           '#FFF4E0',
    surface:      '#FFFFFF',
    surfaceAlt:   '#FFE9C2',
    surfaceDeep:  '#3C2A19',
    text:         '#2A1E14',
    textSoft:     '#7A6650',
    textOnDark:   '#FFF4E0',
    primary:      '#E08A2E',  // caramel deep — acción
    primaryDeep:  '#B5651D',
    primarySoft:  '#FFE2BC',
    accent:       '#F4B400',  // miel — señal
    danger:       '#E84545',  // coral — crítico
    success:      '#2BB673',  // mint — rescatado
    pastelPink:   '#FFD9D9',
    pastelMint:   '#CFEFDE',
    pastelSky:    '#D6E9F7',
    border:       '#F0DEB8',
    borderSoft:   '#FAEDD2',
  },
  radius: { sm: 14, md: 18, lg: 24, pill: 999 },
  spacing: { xs: 4, sm: 8, md: 14, lg: 20, xl: 28 },
  shadow: {
    sm: { shadowColor:'#B5651D', shadowOpacity:0.08, shadowRadius:14, shadowOffset:{width:0,height:4}, elevation:3 },
    md: { shadowColor:'#B5651D', shadowOpacity:0.12, shadowRadius:30, shadowOffset:{width:0,height:10}, elevation:8 },
  },
  font: {
    head: 'Nunito_900Black',
    body: 'Nunito_700Bold',
    soft: 'Nunito_600SemiBold',
  },
} as const;

export type Theme = typeof tokens;
```

Provider:

```tsx
// src/theme/ThemeProvider.tsx
import { createContext, useContext } from 'react';
import { tokens } from './tokens';
const Ctx = createContext(tokens);
export const useTheme = () => useContext(Ctx);
export const ThemeProvider = ({ children }: { children: React.ReactNode }) =>
  <Ctx.Provider value={tokens}>{children}</Ctx.Provider>;
```

Fonts:

```tsx
// app/_layout.tsx
import { useFonts, Nunito_600SemiBold, Nunito_700Bold, Nunito_900Black } from '@expo-google-fonts/nunito';
```

---

## 5. Componentes de marca

### 5.1 `LoloMark` (huella redonda)

```tsx
// src/brand/LoloMark.tsx
import Svg, { Circle, G, Path } from 'react-native-svg';
import { View } from 'react-native';

export function LoloMark({ size = 40, ring = true, dark = false }: { size?: number; ring?: boolean; dark?: boolean }) {
  const cream = '#FFF4E0';
  const caramel = '#F4B85A';
  return (
    <View style={{ width: size, height: size }}>
      <Svg viewBox="0 0 80 80" width={size} height={size}>
        {ring && <Circle cx="40" cy="40" r="39" fill={dark ? '#FFD79A' : '#FFE2BC'} />}
        <Circle cx="40" cy="40" r={ring ? 32 : 39} fill={caramel} />
        <G fill={cream}>
          <Circle cx="30" cy="35" r="4.4" />
          <Circle cx="40" cy="30" r="4.4" />
          <Circle cx="50" cy="35" r="4.4" />
          <Circle cx="24.5" cy="44.5" r="3.5" />
          <Circle cx="55.5" cy="44.5" r="3.5" />
          <Path d="M27.5 50 Q40 41 52.5 50 Q57 62 40 62 Q23 62 27.5 50 Z" />
        </G>
        <Path d="M34 56 Q40 60 46 56" stroke="#E08A2E" strokeWidth="1.6" strokeLinecap="round" fill="none" opacity={0.5} />
      </Svg>
    </View>
  );
}
```

### 5.2 `LoloLogo` (lockup)

```tsx
import { View, Text } from 'react-native';
import { LoloMark } from './LoloMark';

export function LoloLogo({ size = 56 }: { size?: number }) {
  return (
    <View style={{ flexDirection:'row', alignItems:'center', gap: size*0.22 }}>
      <LoloMark size={size} />
      <Text style={{
        fontFamily:'Nunito_900Black', fontSize: size * 0.78,
        color:'#2A1E14', letterSpacing: -size * 0.04,
      }}>lolo</Text>
    </View>
  );
}
```

### 5.3 `LoloSignal`

La ilustración hero (la huella en el cielo sobre la silueta de Barranquilla) se exporta del prototipo HTML como SVG estático y se renderiza con `react-native-svg-transformer` o se incrusta como componente `LoloSignal.tsx` con `Svg` + primitivas.

### 5.4 `Icon` (wrapper SVG)

Construye tus iconos a mano para no depender de una librería externa y mantener el strokeWidth uniforme:

```tsx
// src/components/Icon.tsx
import Svg, { Path, Circle, Rect } from 'react-native-svg';

const PATHS: Record<string, JSX.Element> = {
  hand: <Path d="M9 11V5.5a1.25 1.25 0 012.5 0V11 M11.5 11V4a1.25 1.25 0 012.5 0v7 M14 11V5a1.25 1.25 0 012.5 0v8c0 3.8-2.4 6-6 6s-6-2.2-6-6v-2a1.25 1.25 0 012.5 0v1" />,
  paw:  <>
    <Circle cx="7" cy="9" r="1.8"/><Circle cx="12" cy="6.5" r="1.8"/><Circle cx="17" cy="9" r="1.8"/>
    <Circle cx="5" cy="14" r="1.5"/><Circle cx="19" cy="14" r="1.5"/>
    <Path d="M8 18c0-2.5 1.8-4 4-4s4 1.5 4 4-1.8 3-4 3-4-.5-4-3z"/>
  </>,
  // location, send, share, camera, plus, bell, arrowLeft, close, check, checkCircle,
  // chat, list, flag, flip, gallery, vet, heart, bolt, eye, dots ...
};

export function Icon({ name, size = 20, color = '#2A1E14', sw = 2 }: any) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
      {PATHS[name] ?? null}
    </Svg>
  );
}
```

---

## 6. Navegación · 6 pantallas

Con Expo Router (file-based) las rutas son las propias carpetas:

| # | Ruta                       | Componente           | Cómo se llega                                     |
|---|----------------------------|----------------------|---------------------------------------------------|
| 1 | `/`                        | `MapScreen`          | Entrada al app (default tab)                      |
| 2 | `/camera`                  | `CameraScreen`       | Botón **+** del mapa (modal full-screen)          |
| 3 | `/report`                  | `ReportScreen`       | Disparado al obturar la cámara                    |
| 4 | `/case/[id]`               | `CaseDetailScreen`   | Tap a un pin en el mapa                           |
| 5 | `/case/[id]/rescue`        | `RescueScreen`       | Botón **Yo lo rescato** en detalle                |
| 6 | `/case/[id]/evolution`     | `EvolutionScreen`    | Notificación push o tap en chat → "ver evolución" |

Camera y Report se presentan **como modales fullscreen** (sin tab bar) — usa `presentation: 'fullScreenModal'` en el stack.

---

## 7. Pantalla 1 · Mapa en vivo

### Tecnología

- `react-native-maps` con `provider: PROVIDER_GOOGLE` (necesita key en `app.json`).
- Estilo de mapa **claro/cálido** (`mapStyle` JSON custom para teñir las calles en cream y los bloques en caramelo claro). El JSON se genera con [snazzymaps.com](https://snazzymaps.com) y se guarda en `assets/map-style.json`.
- Pins customizados con `<Marker>` + `<Callout>` o un `<View>` absoluto cuando se requiera el efecto pulsante (usa `Animated`/`Reanimated`).

### Pseudocódigo

```tsx
// app/(tabs)/index.tsx
const { coords } = useLocation();         // expo-location
const { data: pins } = useGetCasesNearbyQuery({ lat: coords.latitude, lng: coords.longitude, radius: 3 });

<MapView
  provider={PROVIDER_GOOGLE}
  customMapStyle={MAP_STYLE_LOLO}
  showsUserLocation
  initialRegion={{ latitude: 10.9878, longitude: -74.7889, latitudeDelta: 0.02, longitudeDelta: 0.02 }}
>
  {pins?.map(p => (
    <Marker key={p.id} coordinate={p.location} onPress={() => router.push(`/case/${p.id}`)}>
      <PinDrop photo={p.thumbnail} critical={p.urgency === 'critical'} raisedHands={p.comingCount}/>
    </Marker>
  ))}
</MapView>
```

> Coordenadas iniciales: **Catedral Metropolitana María Reina, Barranquilla** `(10.9959, -74.7898)`.

### Botón **+** flotante

Un `Pressable` redondo de 76×76 con `boxShadow` caramelo. Al tap → `router.push('/camera')`.

---

## 8. Pantalla 2 · Cámara con geolocalización

### Tecnología

- `expo-camera`: `<CameraView>` con `ref` para `takePictureAsync()`.
- `expo-location`: `getCurrentPositionAsync` para coordenadas + `reverseGeocodeAsync` para dirección legible (Cra 46 #53-15…).
- `expo-image-manipulator`: redimensionar + comprimir la foto antes de subirla.

### Pseudocódigo

```tsx
// app/camera.tsx
const camRef = useRef<CameraView>(null);
const [perm, requestPerm] = useCameraPermissions();
const { address, coords } = useLocation();    // hook propio: arranca un watchPositionAsync

async function shoot() {
  const photo = await camRef.current!.takePictureAsync({ quality: 0.85, exif: true });
  const compressed = await ImageManipulator.manipulateAsync(
    photo.uri, [{ resize: { width: 1600 } }], { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG }
  );
  router.push({ pathname:'/report', params:{
    photoUri: compressed.uri,
    lat: coords.latitude.toString(),
    lng: coords.longitude.toString(),
    address,
  }});
}

return (
  <View style={{flex:1, backgroundColor:'#000'}}>
    <CameraView ref={camRef} style={StyleSheet.absoluteFill} facing="back"/>
    <GpsPill address={address} live/>
    <FocusReticle/>
    <ShutterDock onShoot={shoot}/>
  </View>
);
```

El **GPS pill** muestra `address` en tiempo real (se actualiza con `watchPositionAsync` cada 3-5 m); cuando hay nueva posición, se anima con un pequeño fade.

---

## 9. Pantalla 3 · Reportar avistamiento

### Tecnología

- `react-hook-form` + `zod` para el formulario.
- Foto y ubicación llegan por `params` desde la cámara.
- Tags (Herido / Asustado / Flaco / Con collar / Perdido) son chips multi-select.

### Esquema

```ts
const schema = z.object({
  photoUri:    z.string(),
  urgency:     z.enum(['critico','urgente','observacion']),
  species:     z.enum(['perro','gato','otro']),
  description: z.string().min(10).max(280),
  tags:        z.array(z.string()).max(5),
  location:    z.object({ lat: z.number(), lng: z.number(), address: z.string() }),
});
type ReportInput = z.infer<typeof schema>;
```

### Submit

```ts
const [reportCase] = useReportCaseMutation();
async function onSubmit(values: ReportInput) {
  // 1) subir foto a S3 (presigned)
  const photoUrl = await uploadPhoto(values.photoUri);
  // 2) crear caso
  const created = await reportCase({ ...values, photos:[photoUrl] }).unwrap();
  // 3) navegar al detalle del caso recién creado
  router.replace(`/case/${created.id}`);
}
```

El CTA del bottom dice **"Encender la señal · publicar"**, en `danger` (coral). Cuando se publica, anima un "haz de luz" desde el botón hacia arriba (Reanimated) — refuerza la metáfora.

---

## 10. Pantalla 4 · Detalle · Yo lo rescato

- Hero: `Image` con gradient overlay.
- Badge **EN VIVO · N viendo** usa `liveSlice` (WS event `case:viewersCount`).
- Mini-mapa: usa el mismo `MapView` con `liteMode` (Android) o `cacheEnabled` (iOS) para abaratar; muestra la ruta como `Polyline` dasheada desde la posición del usuario.
- Comunidad mirando: avatares apilados (negative margin), texto contador.
- CTA inferior **Yo lo rescato** → `imOnMyWay` mutation + navega a `/case/[id]/rescue`.

```ts
const { data: c } = useGetCaseQuery(id);
const [imOnMyWay] = useImOnMyWayMutation();

async function rescue() {
  await imOnMyWay({ caseId: id, eta: 240, mode: 'walking' });
  router.push(`/case/${id}/rescue`);
}
```

---

## 11. Pantalla 5 · Rescate activo · IA + planner

Es la pantalla más rica. Dos tabs pill (Chat con Lolo / Plan de cuidado).

### Tab Chat

- Lista `FlatList` invertida con `ChatBubble` (avatar = `LoloMark` para los mensajes del bot).
- El input inferior es un `<TextInput>` redondo con dos botones: cámara (envía foto) y enviar.
- Al hacer **Yo lo rescato**, el cliente dispara una petición de bienvenida al backend de IA:

```ts
// useAIChat.ts
async function startRescueFlow(caseId: string, location: Address) {
  const messages = await aiApi.endpoints.startRescue.initiate({ caseId, location });
  // backend devuelve mensajes pre-armados + lista de vets cercanos + recomendaciones
}
```

El backend de IA (en `/ai/chat`) toma:
- `caseId`
- `location` (lat, lng, address)
- estado del caso (timeline, status)
- y devuelve mensajes con cards (vets, hogares, próximos pasos).

### Tab Planner

- Card hero con progreso del plan (X de 5 pasos).
- Lista de `PlannerStep` con 4 estados: `done` / `active` / `next` / `pending`.
- El plan se obtiene del backend (`GET /ai/plan/:caseId`) y se actualiza al confirmar acciones.

```tsx
<PlannerStep idx={1} status="done"   title="Rescatar al can" sub="Confirmado hoy · 14:30"/>
<PlannerStep idx={2} status="active" title="Baño y limpieza inicial" sub="Antes de 24h · puede hacerse en casa"/>
<PlannerStep idx={3} status="next"   title="Chequeo médico" sub="Animal Care BAQ · hoy 17:30 (agendado)"/>
```

---

## 12. Pantalla 6 · Evolución · cierre del ciclo

- Card de mensaje de Lolo pidiendo foto (con CTA "Subir foto de evolución" → abre cámara o galería).
- **Galería tipo mosaico**: `FlatList` con `numColumns={2}` o un `<Masonry>` manual con flex. Cada foto tiene una etiqueta de día (Día 1, Día 2, Día 5, Día 9).
- Card de comunidad celebrando: avatares apilados + reacciones recientes.
- **Cerrar el ciclo**: botón con gradient `success → success-deep`, abre un modal de composición tipo Instagram para publicar la historia final al feed público.

```ts
const [closeCycle] = useCloseCycleMutation();
async function publish() {
  await closeCycle({ caseId, finalPhoto, caption });
  router.replace(`/case/${caseId}/published`);
}
```

---

## 13. Estado global (Redux Toolkit)

```
store/
  index.ts         → configureStore({ reducer: { auth, location, live, [casesApi.reducerPath], [aiApi.reducerPath], [alliesApi.reducerPath] } })
  authSlice.ts     → token, user
  locationSlice.ts → coords, address, permissions
  liveSlice.ts     → mapa caseId → { viewersCount, comingCount, lastTimelineEvent }
```

`liveSlice` se alimenta del listener de Socket.IO; los componentes lo leen con `useSelector`. RTK Query se usa para todo lo HTTP y se invalida cuando entran eventos WS relevantes (`api.util.invalidateTags`).

---

## 14. Integración con la IA (Lolo chatbot)

El front **no llama a OpenAI/Anthropic directamente**. Toda la inteligencia vive detrás de tu backend, que decide qué modelo usar y mantiene el contexto del caso.

Endpoints clave:

| Método | Ruta                        | Propósito                                                                 |
|--------|-----------------------------|---------------------------------------------------------------------------|
| `POST` | `/ai/rescue/start`          | Genera la bienvenida + lista vets/hogares en X km                         |
| `POST` | `/ai/chat`                  | Mensaje libre del usuario → respuesta de Lolo (streaming opcional via SSE)|
| `POST` | `/ai/photo-checkin`         | Sube foto de evolución → Lolo comenta + actualiza el plan                 |
| `GET`  | `/ai/plan/:caseId`          | Plan vigente (5 pasos con estado)                                         |
| `PATCH`| `/ai/plan/:caseId/:stepId`  | Marcar paso como hecho / saltado                                          |

**System prompt** (sugerido para el modelo):

> Eres **Lolo**, un asistente cálido que acompaña a rescatistas de perros callejeros en Latinoamérica. Hablas en español neutro con tono amable, sin emojis. Conoces vets, hogares temporales y refugios de la zona del usuario. Tu objetivo: que el rescate termine bien en 7-10 días.

Para el streaming usa **Server-Sent Events** desde Expo:

```ts
const es = new EventSource(`${API}/ai/chat?caseId=${id}`, { headers });
es.addEventListener('chunk', (e) => append(JSON.parse(e.data)));
es.addEventListener('done', () => es.close());
```

---

## 15. WebSockets · señal en vivo

`src/realtime/socket.ts`:

```ts
import { io, Socket } from 'socket.io-client';
let socket: Socket | null = null;

export function connectSocket(token: string) {
  socket = io('wss://rt.lolo.app', { auth: { token }, transports: ['websocket'] });
  return socket;
}
export function getSocket() { return socket; }
```

Eventos relevantes para el front:

| Evento                  | Cuándo                                                    | Qué hace el front                              |
|-------------------------|-----------------------------------------------------------|------------------------------------------------|
| `zone:newCase`          | Caso nuevo en mi geohash                                  | Insertar pin en el mapa + haptic ligero        |
| `case:viewersCount`     | El contador del caso cambió                               | Update en `liveSlice`                          |
| `case:newComing`        | Alguien levantó la mano                                   | Mostrar en avatars + push si yo soy el reporter|
| `case:statusChanged`    | El caso pasó a `rescatado` / `hogar_temporal`             | Actualizar timeline + ofrecer cerrar el ciclo  |
| `chat:message`          | Chat grupal del caso                                      | Insert en lista                                |

---

## 16. Push notifications

- `expo-notifications` + tokens FCM/APNs vía Expo Push.
- Registrar el token en `/devices` al login.
- Canal Android `critical` (sonido fuerte) para casos en geocerca crítica.
- Tipos: ver `docs/rescaPET.md §12`.

Cuando llegue una push con `data.type === 'case.new.critical'`, deep-link al caso:

```ts
Notifications.addNotificationResponseReceivedListener(r => {
  const { caseId } = r.notification.request.content.data as any;
  if (caseId) router.push(`/case/${caseId}`);
});
```

---

## 17. Permisos · cámara, ubicación, galería

Pide los permisos **on-demand**, justo antes de la acción, con un **rationale screen** (modal explicativo de una sola vista) que muestra:
- el ícono caramelo,
- una frase corta ("Lolo necesita ver dónde estás para encender la señal en el lugar correcto"),
- un botón **Permitir** que dispara `requestPermissionsAsync`.

```ts
const [perm, askPerm] = useForegroundPermissions();
if (perm?.status !== 'granted') {
  return <PermissionRationale icon="location" onAccept={askPerm}/>;
}
```

Si el usuario rechaza, mantén la app **usable en modo lectura** (puede ver el mapa centrado en Barranquilla aunque no comparta su ubicación exacta).

---

## 18. Build y deploy (EAS)

```bash
npm i -g eas-cli
eas login
eas build:configure
```

`eas.json`:

```json
{
  "cli": { "version": ">= 12.0.0" },
  "build": {
    "preview":     { "distribution": "internal", "android": { "buildType": "apk" } },
    "production":  { "autoIncrement": true }
  },
  "submit":  { "production": {} }
}
```

```bash
eas build --platform android --profile preview      # APK para probar interno
eas build --platform ios     --profile production
eas submit --platform ios
```

OTA updates con `eas update --channel production`.

---

## 19. Checklist QA

Antes de publicar al store, revisa:

- [ ] Permiso de cámara y ubicación piden con copy en español neutro.
- [ ] El botón **+** abre la cámara en menos de 500 ms.
- [ ] El GPS pill se actualiza con la dirección real al moverse 5 m.
- [ ] Foto se sube comprimida (<350 KB) y EXIF GPS se remueve antes del CDN público.
- [ ] El mapa funciona offline para ver el último estado conocido (MMKV caché).
- [ ] Los iconos son SVG (no emoji) en todas las superficies — busca emoji con regex `[\\u{1F300}-\\u{1FAFF}]/u`.
- [ ] Tipografía Nunito carga en cold start (uso de `useFonts` con splash).
- [ ] Reanimated 3 sin warnings en consola.
- [ ] Push entra estando con la app cerrada (background + killed).
- [ ] Modo claro únicamente (`userInterfaceStyle: light`) hasta v2.
- [ ] WCAG: contraste AA en todos los botones primarios.
- [ ] Strings revisados: nada de "rescaPET" residual, todo "Lolo".

---

## Apéndice · mapping prototipo → producción

| Componente del prototipo (`Lolo.html`) | Equivalente en Expo                          |
|----------------------------------------|----------------------------------------------|
| `LoloScreenMap`                        | `app/(tabs)/index.tsx`                       |
| `LoloScreenCamera`                     | `app/camera.tsx`                             |
| `LoloScreenReport`                     | `app/report.tsx`                             |
| `LoloScreenDetail`                     | `app/case/[id].tsx`                          |
| `LoloScreenRescue`                     | `app/case/[id]/rescue.tsx`                   |
| `LoloScreenEvolution`                  | `app/case/[id]/evolution.tsx`                |
| `LoloMap` (canvas estilizado)          | `<MapView>` + `customMapStyle` (Google Maps) |
| `LoloChatBubble`                       | `src/components/ChatBubble.tsx`              |
| `LoloPlannerStep`                      | `src/components/PlannerStep.tsx`             |
| `LoloMark` / `LoloLogo` / `LoloSignal` | `src/brand/*.tsx`                            |
| `LoloIco` + `RPIcon`                   | `src/components/Icon.tsx`                    |
| `LOLO_T` (tema)                        | `src/theme/tokens.ts`                        |

---

*Lolo · hecho con cariño en Barranquilla.*
