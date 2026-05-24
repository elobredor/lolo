# Design: M1 — Foundation

## Decisions and tradeoffs

### D1 — Expo Router root: plugin option vs EXPO_ROUTER_APP_ROOT

**Options:**
- A) Set `EXPO_ROUTER_APP_ROOT=src/app` in a `.env` file.
- B) Configure the `expo-router` plugin in `app.json` with `{ "root": "./src/app" }`.

**Decision: B.**

Plugin option is committed to the repo and visible to EAS builds and CI without
additional env wiring. The env var approach requires every developer and every build
profile to carry the variable. Expo Router's plugin option was introduced specifically
to avoid this fragility.

**Impact:** `app.json` `plugins` array changes from `"expo-router"` (string shorthand)
to `["expo-router", { "root": "./src/app" }]`.

---

### D2 — Dependency installation strategy: `npx expo install` vs `npm install`

**Decision:** Use `npx expo install` for all Expo SDK packages (expo-camera,
expo-location, expo-image-picker, expo-image-manipulator, expo-notifications,
@expo-google-fonts/nunito) to get SDK-compatible versions pinned automatically.
Use `npm install` for non-Expo packages (axios, react-hook-form, zod,
@hookform/resolvers, socket.io-client, react-native-mmkv, moti).

**Rationale:** `npx expo install` resolves against the installed SDK version (56)
and writes exact peer-safe versions. Using plain `npm install` for Expo packages
risks version mismatches that only surface at build time.

---

### D3 — Dark mode: disabled for v1

`userInterfaceStyle` set to `"light"`. The existing `src/constants/theme.ts` has
both `light` and `dark` entries. Those are **not deleted** — they remain as legacy
for the two components that still use them (`themed-text`, `themed-view`).

The Lolo design system (`tokens.ts`) is light-only. Dark mode is a v2 concern.
No `useColorScheme` switching is wired into the Lolo theme layer.

---

### D4 — ThemeProvider placement in `_layout.tsx`

Mount order (outer → inner):

```
ReduxProvider
  GestureHandlerRootView
    SafeAreaProvider
      LoloThemeProvider        ← added here
        ThemeProvider (expo-router, for header styling)
          Stack
```

`LoloThemeProvider` wraps `ThemeProvider` from expo-router so that any screen that
needs both the Expo navigation theme and Lolo tokens can access both. The Expo
`ThemeProvider` is not replaced — it still controls the navigation header. They coexist.

---

### D5 — Font loading: `useFonts` + `SplashScreen.preventAutoHideAsync`

`expo-splash-screen` is already in `package.json`. The `_layout.tsx` will:
1. Call `SplashScreen.preventAutoHideAsync()` at module level (before component mount).
2. Load fonts with `useFonts`.
3. Call `SplashScreen.hideAsync()` in a `useEffect` when `fontsLoaded` is true.
4. Return `null` (not a spinner) while fonts are loading — the splash screen covers it.

**Tradeoff:** If `useFonts` fails (e.g. offline on first launch), the app shows
system fonts instead of crashing. The `onError` callback logs a warning but does not
block mount.

---

### D6 — `react-native-normalize` vs custom normalize

`Lolo-Expo-Frontend.md §8` and `MI-FORMA-DE-TRABAJAR.md §8` both specify
`react-native-normalize`. Use the package as-is — no custom shim.

All sizing values in `tokens.ts` are **raw numbers** (not pre-normalized). Consumers
call `normalize(tokens.spacing.lg)` when setting layout dimensions. Design token
values stay as design-intent numbers; normalization happens at the StyleSheet layer.

This is consistent with `MI-FORMA-DE-TRABAJAR.md`: *"Toda medida que dependa de
tamaño de pantalla pasa por normalize()"* — applied at usage, not at token definition.

---

### D7 — SVG Icon system: no external icon library

Per `Lolo-Expo-Frontend.md §5.4` and the HTML guide's QA checklist: *"Iconos son SVG
(sin emojis) — todos los iconos son SVG propios"*. Using `lucide-react-native` as a
fallback is explicitly rejected to maintain brand consistency and stroke uniformity.

**Icon component structure:**

```ts
// All paths declared in a PATHS record — easy to add new icons
const PATHS: Record<IconName, React.ReactNode> = { ... }

export function Icon({ name, size = 20, color, sw = 2 }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24"
         fill="none" stroke={color} strokeWidth={sw}
         strokeLinecap="round" strokeLinejoin="round">
      {PATHS[name] ?? null}
    </Svg>
  );
}
```

`IconName` is a string literal union derived from `keyof typeof PATHS` — TypeScript
autocomplete works without a manual type list.

---

### D8 — HTTP client: Axios + direct store import for 401 handler

The `401` interceptor must call `store.dispatch(logout())`. Since `httpClient.ts` is
outside React, it cannot use hooks. It imports `store` directly from `@/store`.

**Circular dependency risk:** `store` → `authSlice` → no HTTP imports. ✓ Safe.
`httpClient` → `store` (for dispatch) and `storageUtils` (for token read). ✓ No cycle.

**Request interceptor** reads the token asynchronously from AsyncStorage on every
request. This is intentional — the token may be refreshed between requests and the
in-memory Redux state is not used as the source of truth for the token (avoids
stale-closure issues on interceptor setup).

---

### D9 — `react-native-mmkv` deferred to M2

`react-native-mmkv` is installed in M1 (R2) because it requires a native build, but
it is **not integrated** in M1. The map cache (offline last-known state) is an M2
concern. AsyncStorage remains the only storage layer for M1.

---

## File-by-file implementation notes

### `app.json`

```json
"plugins": [
  ["expo-router", { "root": "./src/app" }],
  ["expo-splash-screen", { ... }],
  ["expo-camera",      { "cameraPermission": "Lolo necesita la cámara para tomar la foto del can." }],
  ["expo-location",    { "locationAlwaysAndWhenInUsePermission": "Lolo registra dónde encontraste al can." }],
  ["expo-image-picker",{ "photosPermission": "Lolo necesita acceso a tu galería." }],
  ["expo-notifications",{ "icon": "./assets/images/icon.png", "color": "#E08A2E" }]
],
"userInterfaceStyle": "light",
"android": {
  "permissions": ["CAMERA", "ACCESS_FINE_LOCATION", "ACCESS_COARSE_LOCATION", "NOTIFICATIONS"]
},
"ios": {
  "infoPlist": {
    "NSCameraUsageDescription": "Lolo necesita la cámara para tomar la foto del can.",
    "NSLocationWhenInUseUsageDescription": "Lolo registra dónde encontraste al can.",
    "NSPhotoLibraryUsageDescription": "Lolo necesita acceso a tu galería."
  }
}
```

Splash `backgroundColor` changes from `#208AEF` → `#FFF4E0`.

---

### `src/theme/tokens.ts`

Exact color values from `Lolo-Implementacion.html` CSS variables (authoritative source):

```
--bg:         #FFF4E0   → color.bg
--surface:    #FFFFFF   → color.surface
--soft:       #FFE9C2   → color.surfaceAlt
--deep:       #3C2A19   → color.surfaceDeep
--text:       #2A1E14   → color.text
--textSoft:   #7A6650   → color.textSoft
--primary:    #E08A2E   → color.primary
--primaryDeep:#B5651D   → color.primaryDeep
--accent:     #F4B400   → color.accent
--danger:     #E84545   → color.danger
--success:    #2BB673   → color.success
--border:     #F0DEB8   → color.border
```

Additional tokens from `Lolo-Expo-Frontend.md §4` (not in CSS vars):
```
textOnDark:  #FFF4E0
primarySoft: #FFE2BC
pastelPink:  #FFD9D9
pastelMint:  #CFEFDE
pastelSky:   #D6E9F7
borderSoft:  #FAEDD2
```

Shadow color: `#B5651D` (primaryDeep) — consistent between HTML and spec.

---

### `src/brand/LoloMark.tsx`

SVG paths extracted from `Lolo-Implementacion.html` hero SVG (authoritative, matches
`Lolo-Expo-Frontend.md §5.1`):

```
outer ring:  <Circle cx="40" cy="40" r="39" fill="#FFE2BC"/>
base circle: <Circle cx="40" cy="40" r="32" fill="#F4B85A"/>
paw dots (5): cx/cy/r from the HTML (same in both docs)
paw pad:     path "M27.5 50 Q40 41 52.5 50 Q57 62 40 62 Q23 62 27.5 50 Z"
smile:       path "M34 56 Q40 60 46 56" (from Expo-Frontend.md, stroke only)
```

When `dark=true`: ring fill → `#FFD79A`, base → `#F4B85A` (no change).
When `ring=false`: outer ring not rendered; base circle uses `r="39"`.

---

### `src/components/ui/Button.tsx`

Variant → token mapping:

| Variant | Background | Text | Pressed opacity |
|---------|-----------|------|----------------|
| `primary` | `tokens.color.primary` | `tokens.color.textOnDark` | 0.85 |
| `danger` | `tokens.color.danger` | `tokens.color.textOnDark` | 0.85 |
| `success` | `tokens.color.success` | `tokens.color.textOnDark` | 0.85 |
| `ghost` | `transparent` | `tokens.color.primary` | 0.7 |

Sizes (height via normalize):

| Size | Height | Font size | Padding H |
|------|--------|-----------|-----------|
| `sm` | normalize(36) | normalize(13) | normalize(14) |
| `md` | normalize(48) | normalize(15) | normalize(20) |
| `lg` | normalize(58) | normalize(17) | normalize(24) |

Border radius: `tokens.radius.pill` (999) — pill shape for all sizes.

---

### `src/services/httpClient.ts`

```
import store        ← @/store (direct, not via hook)
import logout       ← @/store/slices/authSlice
import storageUtils ← @/utils/storageUtils
import constants    ← @/services/constants

Request interceptor:
  token = await getData(STORAGE_KEYS.userToken)
  if (token) config.headers.Authorization = `Bearer ${token}`

Response error interceptor:
  if (error.response?.status === 401):
    await removeData(STORAGE_KEYS.userToken)
    await removeData(STORAGE_KEYS.userData)
    store.dispatch(logout())
  normalize error message:
    err?.response?.data?.message
    || (isNetworkError → 'Sin conexión. Verificá tu red.')
    || (isTimeout     → 'La solicitud tardó demasiado.')
    || err?.message
    || 'Ocurrió un error inesperado.'
  re-throw normalized Error
```

---

### `src/app/_layout.tsx` — changes only

```diff
+ import { ThemeProvider as LoloThemeProvider } from '@/theme/ThemeProvider';
+ import { useFonts, Nunito_600SemiBold, Nunito_700Bold, Nunito_900Black } from '@expo-google-fonts/nunito';
+ import * as SplashScreen from 'expo-splash-screen';

+ SplashScreen.preventAutoHideAsync();   // module level, before component

  export default function RootLayout() {
+   const [fontsLoaded] = useFonts({ Nunito_600SemiBold, Nunito_700Bold, Nunito_900Black });
+   useEffect(() => { if (fontsLoaded) SplashScreen.hideAsync(); }, [fontsLoaded]);

    return (
      <ReduxProvider store={store}>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <SafeAreaProvider>
+           <LoloThemeProvider>
              <ThemeProvider ...>  {/* expo-router ThemeProvider stays */}
                <Stack .../>
              </ThemeProvider>
+           </LoloThemeProvider>
          </SafeAreaProvider>
        </GestureHandlerRootView>
      </ReduxProvider>
    );
  }
```

---

## Task breakdown for M1

Each task is atomic and independently committable. Estimated lines in parentheses.

| # | Task | Files touched | ~Lines |
|---|------|--------------|--------|
| T1 | Fix Expo Router root in `app.json` | `app.json` | 5 |
| T2 | Install all missing deps | `package.json` + lockfile | 20 |
| T3 | Configure `app.json` native plugins + splash + userInterfaceStyle | `app.json` | 30 |
| T4 | Create `eas.json` | `eas.json` | 25 |
| T5 | Create `src/theme/tokens.ts` | new file | 60 |
| T6 | Create `src/theme/ThemeProvider.tsx` + replace `src/hooks/use-theme.ts` | 2 files | 40 |
| T7 | Update `src/app/_layout.tsx`: fonts + SplashScreen + LoloThemeProvider | `_layout.tsx` | 25 |
| T8 | Create `src/brand/LoloMark.tsx` | new file | 50 |
| T9 | Create `src/brand/LoloLogo.tsx` + `LoloWordmark.tsx` + `LoloAppIcon.tsx` + update login header | 4 files | 80 |
| T10 | Create `src/components/ui/Button.tsx` | new file | 70 |
| T11 | Create `src/components/ui/Pill.tsx` + `Avatar.tsx` | 2 new files | 60 |
| T12 | Create `src/components/ui/Icon.tsx` with 37 icons (ported from `ui.jsx`) | new file | 180 |
| T13 | Create HTTP client: `constants.ts` + `httpClient.ts` + `api/index.ts` | 3 new files | 90 |
| T14 | Scaffold empty folders with `.gitkeep` | dirs only | 5 |

**Total: ~720 lines** — split into two review sets: T1-T7 (infrastructure, ~205 lines) and T8-T14 (components + HTTP, ~515 lines). T8-T14 slightly exceeds 400 lines but all changes are additive new files with no risk to existing code.

---

---

## Amendments from `inspiration/src/` JSX files

### A1 — `LoloWordmark`: mark replaces the last "o"

`lolo-brand.jsx` shows the real wordmark lockup:

```
"lol" (Nunito 900) + LoloMark (size * 0.95, ring=false)
```

The second "o" in "lolo" **is** the paw mark. `LoloLogo` (mark + "lolo" side by side)
is the **lockup** variant for headers and nav bars. `LoloWordmark` (`lol[mark]`) is
the typographic variant for splash and marketing. Both are needed.

T9 updated: add `LoloWordmark.tsx` and `LoloAppIcon.tsx` alongside `LoloLogo.tsx`.

---

### A2 — Icon paths: port `ui.jsx` RPIcon verbatim (37 icons)

`inspiration/src/ui.jsx` defines 35 SVG paths at `viewBox="0 0 24 24"`,
`strokeLinecap="round"`, `strokeLinejoin="round"`. These are authoritative — they
match every mockup across all screens. Port all of them into `Icon.tsx` directly.

Add `flip` and `gallery` (hand-coded, not in `ui.jsx`). Total: 37 icons.
T12 updated: ~180 lines.

---

### A3 — Map pin shape: rotated squircle (M2 spec note)

`screen-map.jsx` `RPMapPin` renders as `borderRadius: '50% 50% 50% 8%'` + `rotate(45deg)`,
with the photo counter-rotating inside. Critical pins pulse. This is captured here
for M2 spec — no M1 impact.

`liveSlice` shape (M2): `{ viewersCount, comingCount, coming: [{ name, avatar, eta, mode }] }`.

---

### A4 — `theme.jsx` is rescaPET — discarded

`inspiration/src/theme.jsx` exports `RP_THEMES`. **Not ported.** All Lolo tokens
come from `lolo-brand.jsx` color constants and `Lolo-Implementacion.html` CSS vars.
Token table in D5 above is confirmed correct.

---

### A5 — `LoloAppIcon` gradient (exact values)

```
linear-gradient(155deg, #FFE2BC 0%, #F4B85A 60%, #E08A2E 100%)
inner glow: inset 0 -8px 16px rgba(180,100,30,0.18), inset 0 2px 4px rgba(255,255,255,0.55)
paw viewBox: 0 0 60 60 (different from LoloMark's 80×80)
```

---

## Open questions before apply

None. All decisions are resolved. Implementation can proceed.
