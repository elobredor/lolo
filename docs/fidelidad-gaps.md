# Lolo — Gaps de fidelidad vs Lolo-Implementacion.html

> Generado: 2026-05-24  
> Referencia visual: `Lolo-Implementacion.html` + `inspiration/src/lolo-screens.jsx`  
> Fidelidad global estimada: **~78 %**  
> Estado base: M1 ✅ · M2 ✅ · M3 ✅ · M4 ⬜

Este documento está dividido en **Fase A** (cosmético / quick-wins independientes entre sí)
y **Fase B** (estructural / M4), para poder trabajar dos ramas en paralelo sin conflictos.

Cada gap tiene su propio bloque **✅ Criterios de Done** al final.
La **Tabla maestra** al final del documento consolida todos los criterios para QA rápido.

---

## Fase A — Quick-wins (pueden hacerse en paralelo, sin dependencias entre sí)

Cada sección A.x es independiente.  
Agrupación sugerida para trabajo paralelo:

- **Rama 1:** A1 · A2 · A3 · A4 (cámara + reporte — no tocan `[id].tsx`)
- **Rama 2:** A5 · A6 · A7 · A8 (case detail — solo `[id].tsx`)

---

### A1 · FAB wiggle animation — Mapa

**Archivo:** `src/features/map/components/MapFab.tsx`  
**Referencia inspiration:** `inspiration/src/lolo-screens.jsx` línea ~277  
```js
animation: 'rpWiggle 3.5s ease-in-out infinite'
// keyframes: 0%,90%,100% rotate(0) · 93% rotate(-7deg) · 96% rotate(7deg) · 99% rotate(-3deg)
```
**Referencia HTML:** `Lolo-Implementacion.html` Pantalla 1 Step 5  
> "Redondo 76×76 con sombra caramelo y micro-animación *wiggle* cada 3.5s para llamar la atención."

**Problema:** El FAB existe con tamaño correcto pero no tiene la animación wiggle periódica.

**Fix:**
- Importar `Animated` de Reanimated en `MapFab.tsx`.
- `useSharedValue(0)` para el ángulo de rotación.
- `withRepeat` con un `withSequence` que reproduce la secuencia de rotación cada 3500ms.
- Envolver el `<Pressable>` del FAB en `<Animated.View style={animatedStyle}>`.
- `reduceMotion: ReduceMotion.Never` — es señal semántica, no decorativa.

**Scope:** solo `MapFab.tsx`. No tocar `MapScreen.tsx`.

---

#### ✅ Criterios de Done — A1

- [ ] El FAB rota con la secuencia wiggle cada ~3.5 s, visible en simulador iOS y Android.
- [ ] La animación no se detiene cuando el OS tiene "Reduce Motion" ON (`ReduceMotion.Never`).
- [ ] No aparece ningún warning de Reanimated en Metro al montar `MapScreen`.
- [ ] `npx tsc --noEmit` exits 0 después del cambio.
- [ ] El tap en el FAB sigue funcionando (no bloqueado por el `Animated.View`).

---

### A2 · Flash/torch button — Cámara

**Archivo:** `src/app/(main)/camera.tsx`  
**Referencia inspiration:** `inspiration/src/lolo-screens.jsx` línea ~316  
```jsx
<button> <RPIcon name="bolt" size={18} color="#fff"/> </button>
```
**Referencia HTML:** `Lolo-Implementacion.html` Pantalla 2  
> Botón bolt en top bar. La cámara no abre un formulario — mínima fricción.

**Problema:** El ícono `bolt` aparece en la barra superior pero no controla nada. En `expo-camera` v14 el flash se controla con la prop `flash` de `<CameraView>`.

**Fix:**
```ts
// Agregar estado
const [flash, setFlash] = useState<'off' | 'on' | 'auto'>('off');

// Pasar al CameraView
<CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing={facing} flash={flash} />

// El Pressable del bolt cicla:
onPress={() => setFlash(f => f === 'off' ? 'on' : f === 'on' ? 'auto' : 'off')}

// Feedback visual del ícono según estado:
// 'off'  → opacity 0.45, color '#fff'
// 'on'   → opacity 1,    color tokens.color.accent
// 'auto' → opacity 1,    color '#fff'
```

**Scope:** solo `camera.tsx`.

---

#### ✅ Criterios de Done — A2

- [ ] Tap en bolt cicla visualmente entre `off` (opaco) → `on` (amarillo accent) → `auto` (blanco) → `off`.
- [ ] En modo `on`, el flash de hardware se activa al disparar la foto (verificar en dispositivo físico).
- [ ] El estado de flash no se persiste entre sesiones (se resetea a `'off'` al montar el screen).
- [ ] `npx tsc --noEmit` exits 0.
- [ ] Sin warnings en Metro.

---

### A3 · `description` min(10) en Zod — Reporte

**Archivo:** `src/app/(main)/report.tsx`  
**Referencia HTML:** `Lolo-Implementacion.html` Pantalla 3 Step 1  
```ts
description: z.string().min(10).max(280)
```

**Problema:** El schema Zod actual tiene `description` sin `min(10)`. El HTML lo exige para forzar descripciones útiles.

**Fix:** Localizar el schema Zod en `report.tsx` (~línea 70) y cambiar:
```ts
// Antes
description: z.string().max(300).optional(),

// Después
description: z.string().min(10, 'Mínimo 10 caracteres').max(300).optional(),
```
> Si `optional()` se mantiene, `min(10)` aplica solo cuando el campo tiene contenido (Zod comportamiento estándar). Decidir en contexto si la descripción debe ser obligatoria.

**Scope:** 1 línea en `report.tsx`.

---

#### ✅ Criterios de Done — A3

- [ ] Intentar publicar con descripción de 1–9 caracteres muestra el mensaje `"Mínimo 10 caracteres"` inline bajo el campo (comportamiento RHF con `zodResolver`).
- [ ] Publicar sin descripción (campo vacío) funciona sin error (sigue siendo `optional`).
- [ ] Publicar con descripción de 10+ caracteres continúa el flujo normal.
- [ ] `npx tsc --noEmit` exits 0.

---

### A4 · Tags en Zod schema + payload al API — Reporte

**Archivos:**
- `src/app/(main)/report.tsx`
- `src/services/api/cases.ts`

**Referencia HTML:** `Lolo-Implementacion.html` Pantalla 3 Step 3  
> "Tags: Herido, Asustado, Flaco, Con collar, Perdido — multi-select hasta 5."

**Referencia inspiration:** `inspiration/src/lolo-screens.jsx` línea ~490  
```jsx
{['Herido','Asustado','Flaco','Con collar','Perdido'].map(tag => (
  <button style={{ background: on ? t.danger : t.surfaceAlt }}>{tag}</button>
))}
```

**Problema:** Los 5 quick-tags existen en la UI y se pueden seleccionar visualmente, pero:
1. No están en el tipo `FormValues` ni en el schema Zod.
2. No se incluyen en el payload de `api.cases.create()`.

**Fix en `report.tsx`:**
```ts
// 1. Agregar al schema Zod
tags: z.array(z.string()).max(5).optional(),

// 2. Agregar a defaultValues
tags: [],

// 3. En onSubmit — incluir en el payload
tags: values.tags,
```

**Fix en `src/services/api/cases.ts`:**
```ts
// Agregar al tipo CreateCasePayload
tags?: string[];

// Serializar en FormData dentro de create()
if (payload.tags?.length) {
  form.append('tags', JSON.stringify(payload.tags));
}
```

**Scope:** `report.tsx` + `cases.ts` (~15 líneas total).

---

#### ✅ Criterios de Done — A4

- [ ] `FormValues` incluye `tags: string[]` y el schema Zod lo valida con `max(5)`.
- [ ] Seleccionar tags y publicar: el payload de red (verificar con Reactotron o logs) incluye el campo `tags` con los valores seleccionados.
- [ ] Seleccionar más de 5 tags muestra error de validación (o la UI lo impide — cualquiera de los dos).
- [ ] Publicar sin tags no genera error (campo opcional).
- [ ] `npx tsc --noEmit` exits 0.
- [ ] `expo lint` exits 0.

---

### A5 · Scale-bump en viewer counter — Detalle

**Archivo:** `src/app/(main)/case/[id].tsx`  
**Referencia HTML:** `Lolo-Implementacion.html` Pantalla 4 Step 2  
> "Cada vez que cambia [viewersCount], el badge anima un sutil scale-bump."

**Problema:** El socket `case:viewersCount` actualiza `viewers` en estado pero el número cambia sin ninguna animación de feedback.

**Fix:**
```ts
// Agregar shared value cerca de blink (ya existe)
const bumpScale = useSharedValue(1);

// En el useEffect que escucha case:viewersCount (~línea 120):
const onViewers = (data: { caseId: number; count: number }) => {
  if (data.caseId === numericId) {
    setViewers(data.count);
    bumpScale.value = withSequence(
      withTiming(1.35, { duration: 120 }),
      withTiming(1,    { duration: 200 }),
    );
  }
};

// useAnimatedStyle para el contenedor del viewer badge en headerRight:
const bumpStyle = useAnimatedStyle(() => ({
  transform: [{ scale: bumpScale.value }],
}));

// En navigation.setOptions → headerRight → envolver el liveSmallBadge en Animated.View:
<Animated.View style={bumpStyle}>
  <View style={styles.liveSmallBadge}>...</View>
</Animated.View>
```

**Scope:** solo `[id].tsx` — ~12 líneas adicionales.

---

#### ✅ Criterios de Done — A5

- [ ] Cuando llega un evento `case:viewersCount` en tiempo real, el badge del header escala brevemente a ~1.35x y vuelve a 1x.
- [ ] El bump no interfiere con el blink del punto EN VIVO (son animaciones independientes).
- [ ] Sin evento de viewer, el badge no hace bump al montar.
- [ ] `npx tsc --noEmit` exits 0.

---

### A6 · Copy "Yo lo rescato" — Detalle

**Archivo:** `src/app/(main)/case/[id].tsx`  
**Referencia inspiration:** `inspiration/src/lolo-screens.jsx` línea ~607  
```jsx
'Yo lo rescato'
```
**Referencia HTML:** `Lolo-Implementacion.html` Pantalla 4 CTA  
> "CTA Yo lo rescato — Botón caramelo de 58px de alto, fijo abajo."

**Problema:** El botón dice `"Voy por él"` en la implementación. El diseño dice `"Yo lo rescato"`.

**Fix:** En el JSX de la bottom bar (~línea 380 de `[id].tsx`):
```ts
// Antes
{going ? '¡Vas en camino!' : 'Voy por él'}

// Después
{going ? '¡Vas en camino!' : 'Yo lo rescato'}
```

**Scope:** 1 token de texto en `[id].tsx`.

---

#### ✅ Criterios de Done — A6

- [ ] El botón muestra `"Yo lo rescato"` cuando `going === false`.
- [ ] El botón muestra `"¡Vas en camino!"` cuando `going === true` (sin cambios en ese estado).
- [ ] El ícono asociado (`run` / `checkCircle`) no cambia — solo el texto.
- [ ] `npx tsc --noEmit` exits 0.

---

### A7 · Polyline dasheada en mini-mapa — Detalle

**Archivo:** `src/app/(main)/case/[id].tsx`  
**Referencia HTML:** `Lolo-Implementacion.html` Pantalla 4 Step 3  
> "`<MapView liteMode>` centrado entre el usuario y el pin, con `<Polyline>` dasheada caramelo conectándolos."

**Referencia inspiration:** `inspiration/src/lolo-screens.jsx` línea ~575  
```jsx
<LoloMap pins={[...]} youAt={{x:50, y:78}} showRoute={true}/>
// showRoute dibuja un path SVG dasheado entre youAt y el pin
```

**Problema:** El mini-mapa existe con `Marker` pero sin `Polyline` de ruta dasheada usuario → caso.

**Fix:**
```tsx
// 1. Importar Polyline
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';

// 2. Obtener coords del usuario — agregar al screen:
import { useLocation } from '@/hooks/useLocation';
const { coords } = useLocation();

// 3. Ajustar initialRegion para centrar entre ambos puntos cuando hay coords:
const midLatitude  = coords
  ? (coords.latitude  + caseItem.latitude)  / 2
  : caseItem.latitude;
const midLongitude = coords
  ? (coords.longitude + caseItem.longitude) / 2
  : caseItem.longitude;

// 4. En el <MapView> de la sección Ubicación, agregar:
{coords && (
  <Polyline
    coordinates={[
      { latitude: coords.latitude,  longitude: coords.longitude  },
      { latitude: caseItem.latitude, longitude: caseItem.longitude },
    ]}
    strokeColor={tokens.color.primary}
    strokeWidth={2}
    lineDashPattern={[6, 6]}
  />
)}
```

**Scope:** `[id].tsx` — ~20 líneas. El `MapView` ya existe, solo se expande.

---

#### ✅ Criterios de Done — A7

- [ ] Cuando el GPS del usuario está disponible, el mini-mapa muestra una línea discontinua caramelo (`tokens.color.primary`) conectando la posición del usuario con el pin del caso.
- [ ] Cuando el GPS no está disponible o es null, el mini-mapa se muestra igual que antes (sin Polyline, sin crash).
- [ ] El `initialRegion` centra la vista entre el usuario y el caso cuando hay coords, o sobre el caso en solitario cuando no las hay.
- [ ] `liteMode` permanece activo (`scrollEnabled={false}`, `zoomEnabled={false}`).
- [ ] `npx tsc --noEmit` exits 0.

---

### A8 · Bloque "N personas viendo" con avatares apilados — Detalle

**Archivo:** `src/app/(main)/case/[id].tsx`  
**Referencia inspiration:** `inspiration/src/lolo-screens.jsx` líneas ~590–605  
```jsx
<div style={{display:'flex'}}>
  {[47,12,25,33].map((id, i) => (
    <div key={id} style={{marginLeft: i===0 ? 0 : -10}}>
      <RPAvatar src={`https://i.pravatar.cc/60?img=${id}`} size={32} border={t.surface}/>
    </div>
  ))}
</div>
<div>
  <b>32 personas</b> de El Prado están viendo este caso
</div>
```
**Referencia HTML:** `Lolo-Implementacion.html` Pantalla 4 Step 4  
> "Avatares apilados (negative margin -10px). El backend pasa la lista en `GET /cases/:id`."

**Problema:** No existe ningún bloque visual de "viewers" en la pantalla de detalle. El contador va solo al header nativo pero el diseño tiene una card dedicada en el scroll.

**Fix — JSX** (insertar entre la reporter card y la coming card):
```tsx
{/* Sección — Personas viendo */}
{(viewers ?? caseItem.viewers) > 0 && (
  <View style={styles.card}>
    <View style={styles.viewersRow}>
      <View style={styles.stackedAvatars}>
        {[...Array(Math.min(viewers ?? caseItem.viewers, 4))].map((_, i) => (
          <View
            key={i}
            style={[styles.stackedAvatar, i > 0 && { marginLeft: -10 }]}
          >
            <Avatar size={32} name={`V${i + 1}`} />
          </View>
        ))}
      </View>
      <Text style={styles.viewersText}>
        <Text style={styles.viewersBold}>{viewers ?? caseItem.viewers} personas</Text>
        {' '}de la zona están viendo este caso
      </Text>
    </View>
  </View>
)}
```

**Fix — Styles** (agregar al `StyleSheet.create`):
```ts
viewersRow: {
  flexDirection: 'row',
  alignItems:    'center',
  gap:           12,
},
stackedAvatars: {
  flexDirection: 'row',
  alignItems:    'center',
},
stackedAvatar: {
  borderWidth:  2,
  borderColor:  tokens.color.surface,
  borderRadius: 16,
},
viewersText: {
  flex:       1,
  fontFamily: tokens.font.soft,
  fontSize:   13,
  color:      tokens.color.text,
  lineHeight: 18,
},
viewersBold: {
  fontFamily: tokens.font.head,
  color:      tokens.color.text,
},
```

**Scope:** `[id].tsx` — ~35 líneas JSX + styles. No toca otros archivos.

---

#### ✅ Criterios de Done — A8

- [ ] Cuando `viewers > 0` (o `caseItem.viewers > 0`), la card aparece entre la reporter card y la coming card en el scroll.
- [ ] Se muestran hasta 4 avatares apilados con `marginLeft: -10` a partir del segundo, con borde blanco de 2px para separación visual.
- [ ] Cuando `viewers === 0`, la card no se renderiza (sin espacio vacío).
- [ ] El número en negrita (`viewersBold`) coincide con el valor actual del contador del header.
- [ ] `npx tsc --noEmit` exits 0.

---

## Fase B — M4 Evolution (pantalla completa)

> Trabajar en rama separada — no tiene dependencias con Fase A.  
> Referencia completa: `inspiration/src/lolo-screens.jsx` líneas 790–896 (`LoloScreenEvolution`)  
> Referencia HTML: `Lolo-Implementacion.html` Pantalla 6 — "Evolución · cerrar ciclo"

**Archivo principal:** `src/app/(main)/case/[id]/evolution.tsx` ← actualmente solo stub  
**Layout:** `src/app/(main)/_layout.tsx` — route `case/[id]/evolution` ya configurada ✅  
**Dependencias instaladas:** `expo-image-picker` ✅ · `expo-image` ✅ · `expo-linear-gradient` ✅

---

### B1 · Card "Lolo pide foto"

**Referencia inspiration:** `inspiration/src/lolo-screens.jsx` línea ~800  
```jsx
<div> // card surface + shadow
  <LoloMark size={36}/>
  <div>
    <div>Lolo · hace 2 min</div>
    <div>¡Hola! Pasaron 3 días... <b>¿Puedes enviarme una foto de cómo sigue?</b></div>
    <button> <RPIcon name="camera"/> Subir foto de evolución </button>
  </div>
</div>
```

**Implementar:**
- Card `surface` con shadow, `LoloMark` (size 36) como avatar izquierdo.
- Texto del bot: `"¡Hola! Pasaron 3 días desde la última foto. ¿Puedes enviarme una de cómo sigue [nombre]?"`
- CTA `"Subir foto de evolución"` → `ImagePicker.launchCameraAsync({ quality: 0.8 })`.
- Tras selección: `POST /ai/photo-checkin` (mock → `console.log` hasta que el endpoint exista).
- En MVP la card es siempre visible (no se calcula diff de días aún).

**Archivos:** `evolution.tsx`

---

#### ✅ Criterios de Done — B1

- [ ] La card se renderiza con `LoloMark` visible a la izquierda del texto.
- [ ] Tap en "Subir foto de evolución" abre el selector de cámara/galería nativo.
- [ ] Tras selección de foto, se dispara el mock de upload (log o `console.log` de la URI).
- [ ] No hay crash si el usuario cancela el picker sin seleccionar foto.
- [ ] `npx tsc --noEmit` exits 0.

---

### B2 · Mosaico de evolución

**Referencia inspiration:** `inspiration/src/lolo-screens.jsx` líneas ~820–846  
```jsx
// grid 1fr 1fr, celdas de altura variable
{ day:'Día 1', tag:'Rescate', big:true,  height:180 }  // span 2 cols
{ day:'Día 2', tag:'Vet',               height:130 }
{ day:'Día 5', tag:'Hogar',             height:130 }
{ day:'Día 9', tag:'Mejora', wide:true, height:130 }  // span 2 cols
```
**Referencia HTML:** `Lolo-Implementacion.html` Pantalla 6 Step 2  
> "`FlatList numColumns={2}` con celdas de altura variable. Día 1 destacado (span 2), Día 9 wide."

**Implementar:**
- `ScrollView` con filas manuales (no `FlatList numColumns` — React Native no soporta `colspan` nativo).
- Renderizar las fotos con `expo-image` `contentFit="cover"`.
- Pill de día: `View` absoluto top-left, fondo blanco 95% opacidad, texto `"Día N"` en 10px bold.
- Tag: texto blanco bold absoluto bottom-left, sombra de texto.
- Items `big` o `wide`: ancho total de la fila, height 180. Resto: mitad de ancho, height 130.
- Source: array mock local de 4 fotos (datos de `inspiration`) hasta que `GET /cases/:id/timeline` exista.

**Tipo a crear en `src/types/case.ts`:**
```ts
export interface EvolutionPhoto {
  day:   number;
  tag:   string;
  uri:   string;
  big?:  boolean;  // ocupa ancho completo, height 180
  wide?: boolean;  // ocupa ancho completo, height 130
}
```

**Archivos:** `evolution.tsx` · `src/types/case.ts`

---

#### ✅ Criterios de Done — B2

- [ ] El mosaico muestra al menos 4 fotos (mock).
- [ ] El ítem `big` (Día 1) ocupa el ancho completo con height 180.
- [ ] Los ítems normales ocupan la mitad del ancho con height 130.
- [ ] Cada celda muestra pill de día (blanco, esquina superior izquierda) y tag (blanco, esquina inferior izquierda).
- [ ] Las fotos no se distorsionan (`contentFit="cover"`).
- [ ] `npx tsc --noEmit` exits 0.

---

### B3 · Reacciones de la comunidad

**Referencia inspiration:** `inspiration/src/lolo-screens.jsx` líneas ~847–870  
```jsx
<div> // card surface
  <div>❤ La comunidad celebra</div>
  <div style={{display:'flex'}}>
    {[47,12,25,33,5].map((id,i) => (
      <RPAvatar src={`https://i.pravatar.cc/60?img=${id}`} style={{marginLeft: i===0?0:-10}}/>
    ))}
  </div>
  <div>María, Carlos y 118 más</div>
  // 2 comentarios con fondo surfaceAlt
</div>
```

**Implementar:**
- Card `surface` con header: `Icon name="heart"` + `"La comunidad celebra"`.
- 5 avatares apilados (misma técnica de A8: `marginLeft: -10` a partir del segundo).
- Texto `"María, Carlos y 118 más"`.
- 2 comentarios mock con fondo `surfaceAlt`, texto `"Carlos R. · 'Qué felicidad ver cómo está hoy'"`.

**Archivos:** `evolution.tsx`

---

#### ✅ Criterios de Done — B3

- [ ] La card se renderiza con el ícono `heart` rojo/danger en el header.
- [ ] 5 avatares apilados visibles con borde blanco entre ellos.
- [ ] Texto con los nombres y el conteo mock.
- [ ] 2 comentarios con fondo `surfaceAlt` visibles y con texto legible.
- [ ] `npx tsc --noEmit` exits 0.

---

### B4 · CTA "Cerrar el ciclo"

**Referencia inspiration:** `inspiration/src/lolo-screens.jsx` líneas ~862–882  
```jsx
<div style={{background:'linear-gradient(135deg, success, #1F8A5B)', color:'#fff'}}>
  <LoloIco name="flag" size={20}/> Cerrar el ciclo
  <div>Comparte el final feliz con la comunidad</div>
  <button style={{background:'#fff', color:t.success}}>
    Publicar historia de [nombre]
  </button>
</div>
```
**Referencia HTML:** `Lolo-Implementacion.html` Pantalla 6 Step 4  
```ts
await closeCycle({ caseId, finalPhoto, caption });
router.replace(`/case/${caseId}/published`);
```

**Implementar:**
- Card con `LinearGradient` colors `[tokens.color.success, '#1F8A5B']` direction `135deg`.
- Ícono `flag` blanco + título `"Cerrar el ciclo"` + subtítulo.
- Botón blanco con texto `"Publicar historia de [nombre]"` en verde (`tokens.color.success`).
- Al tap: abrir modal inline o usar `Alert.prompt` (iOS) / `TextInput` inline para el caption.
- Submit: `POST /cases/:id/close` (mock → `router.replace('/(main)/home')` hasta que exista).

**Endpoint a agregar en `src/services/api/cases.ts`:**
```ts
closeCycle: (id: string, payload: { finalPhoto?: string; caption: string }) =>
  httpClient.post(`/cases/${id}/close`, payload),
```

**Archivos:** `evolution.tsx` · `src/services/api/cases.ts`

---

#### ✅ Criterios de Done — B4

- [ ] La card aparece con gradient verde visible al fondo del scroll.
- [ ] Botón blanco con texto en verde, tap abre campo de caption (inline o modal).
- [ ] Al confirmar caption, navega a home (mock) sin crash.
- [ ] Si el usuario cancela el composer, vuelve a `evolution.tsx` sin error.
- [ ] `npx tsc --noEmit` exits 0.

---

### B5 · Tipos y endpoints de Evolution

**Archivos:**
- `src/types/case.ts` — tipos nuevos
- `src/services/api/cases.ts` — métodos nuevos

**Tipos a agregar en `src/types/case.ts`:**
```ts
export interface EvolutionPhoto {
  day:   number;
  tag:   string;
  uri:   string;
  big?:  boolean;
  wide?: boolean;
}

export interface CaseFeedComment {
  author:  string;
  text:    string;
  ago:     string;
}
```

**Métodos a agregar en `src/services/api/cases.ts`:**
```ts
getTimeline: (id: string) =>
  httpClient
    .get<{ data: EvolutionPhoto[] }>(`/cases/${id}/timeline`)
    .then(r => r.data.data),

closeCycle: (id: string, payload: { finalPhoto?: string; caption: string }) =>
  httpClient.post(`/cases/${id}/close`, payload),
```

---

#### ✅ Criterios de Done — B5

- [ ] `EvolutionPhoto` y `CaseFeedComment` exportados desde `src/types/case.ts`.
- [ ] `api.cases.getTimeline(id)` y `api.cases.closeCycle(id, payload)` son callable sin errores de tipos.
- [ ] `npx tsc --noEmit` exits 0 con todos los cambios de B1–B4 incluidos.
- [ ] `expo lint` exits 0.

---

## Tabla maestra de criterios de Done

> Usar como checklist final de QA antes de merge/deploy.  
> Comando de verificación rápida: `npx tsc --noEmit && npx expo lint`

### Fase A — Quick-wins

| # | Gap | Criterio | ✓ |
|---|-----|----------|---|
| A1 | FAB wiggle | Wiggle visible cada ~3.5s en iOS y Android | ☐ |
| A1 | FAB wiggle | `ReduceMotion.Never` — activa incluso con accesibilidad ON | ☐ |
| A1 | FAB wiggle | Tap en FAB sigue funcionando | ☐ |
| A1 | FAB wiggle | Sin warnings Reanimated en Metro | ☐ |
| A2 | Flash bolt | Cicla off → on (amarillo) → auto (blanco) → off | ☐ |
| A2 | Flash bolt | Flash de hardware activo al disparar en modo `on` (dispositivo físico) | ☐ |
| A2 | Flash bolt | Estado resetea a `off` al montar el screen | ☐ |
| A3 | desc min(10) | Error inline al enviar 1–9 chars | ☐ |
| A3 | desc min(10) | Sin error al enviar campo vacío (sigue opcional) | ☐ |
| A3 | desc min(10) | Flujo normal con 10+ chars | ☐ |
| A4 | Tags payload | `tags` en `FormValues` y schema Zod | ☐ |
| A4 | Tags payload | Payload de red incluye `tags` al publicar | ☐ |
| A4 | Tags payload | Más de 5 tags: error de validación o UI lo impide | ☐ |
| A4 | Tags payload | Sin tags: sin error (opcional) | ☐ |
| A5 | Scale-bump viewers | Bump visible cuando llega evento socket `case:viewersCount` | ☐ |
| A5 | Scale-bump viewers | No interfiere con blink del dot EN VIVO | ☐ |
| A5 | Scale-bump viewers | Sin bump al montar (sin evento) | ☐ |
| A6 | Copy rescato | Dice "Yo lo rescato" antes de confirmar | ☐ |
| A6 | Copy rescato | Dice "¡Vas en camino!" después de confirmar | ☐ |
| A7 | Polyline mapa | Línea discontinua caramelo visible cuando hay GPS | ☐ |
| A7 | Polyline mapa | Sin crash cuando GPS es null | ☐ |
| A7 | Polyline mapa | `initialRegion` centra entre usuario y caso | ☐ |
| A7 | Polyline mapa | `liteMode` permanece activo | ☐ |
| A8 | Viewers card | Card aparece cuando `viewers > 0` | ☐ |
| A8 | Viewers card | Hasta 4 avatares apilados con `marginLeft: -10` | ☐ |
| A8 | Viewers card | Card oculta cuando `viewers === 0` | ☐ |
| A8 | Viewers card | Número coincide con el del header | ☐ |
| — | Global A | `npx tsc --noEmit` exits 0 | ☐ |
| — | Global A | `expo lint` exits 0 | ☐ |

### Fase B — M4 Evolution

| # | Gap | Criterio | ✓ |
|---|-----|----------|---|
| B1 | Card Lolo pide foto | `LoloMark` visible como avatar | ☐ |
| B1 | Card Lolo pide foto | Tap abre cámara/galería nativa | ☐ |
| B1 | Card Lolo pide foto | Cancelar picker → sin crash | ☐ |
| B2 | Mosaico evolución | Al menos 4 fotos mock visibles | ☐ |
| B2 | Mosaico evolución | Ítem `big` ocupa ancho completo, height 180 | ☐ |
| B2 | Mosaico evolución | Ítems normales: mitad ancho, height 130 | ☐ |
| B2 | Mosaico evolución | Pill de día y tag visibles en cada celda | ☐ |
| B2 | Mosaico evolución | Fotos sin distorsión (`contentFit="cover"`) | ☐ |
| B3 | Reacciones comunidad | Card con `heart` danger en header | ☐ |
| B3 | Reacciones comunidad | 5 avatares apilados con borde blanco | ☐ |
| B3 | Reacciones comunidad | 2 comentarios mock con fondo `surfaceAlt` | ☐ |
| B4 | Cerrar el ciclo | Card gradient verde visible en el scroll | ☐ |
| B4 | Cerrar el ciclo | Tap abre campo de caption | ☐ |
| B4 | Cerrar el ciclo | Confirmar → navega a home sin crash | ☐ |
| B4 | Cerrar el ciclo | Cancelar → vuelve a evolution sin error | ☐ |
| B5 | Tipos + endpoints | `EvolutionPhoto` y `CaseFeedComment` exportados | ☐ |
| B5 | Tipos + endpoints | `getTimeline` y `closeCycle` callable sin error de tipos | ☐ |
| — | Global B | `npx tsc --noEmit` exits 0 | ☐ |
| — | Global B | `expo lint` exits 0 | ☐ |

---

## Gaps fuera de alcance frontend (backend dependency)

> Documentados para no olvidar. No bloquean Fase A ni B.

| Gap | Endpoint faltante | Pantalla afectada |
|-----|-------------------|-------------------|
| ~~Vets cards estructuradas en chat~~ | ✅ **Implementado** — `VetCard` / `FosterCard` en `ChatMessage.cards`. Backend envía `{ type:'vets', items:[] }` via `ai:done`. | `useAiChat.ts` · `rescue.tsx` |
| Plan backend-driven | `GET /ai/plan/:caseId` · `PATCH /ai/plan/:caseId/:stepId` | `rescuePlanSlice` actualmente Redux local |
| Push notifications periódicas | Backend agenda reminders vía `expo-notifications` | `evolution.tsx` |
| Upload S3 presigned | `POST /uploads/presigned-url` | `report.tsx` — actualmente multipart directo |
| Avatares reales en viewers stacked | `GET /cases/:id` retorna `viewers[]` con URLs | A8 — usa initials como fallback |
| `timeline[]` real | `GET /cases/:id/timeline` | B2 mosaico · `[id].tsx` timeline colapsable |

Ver también: `docs/backend-gaps-m2.md`
