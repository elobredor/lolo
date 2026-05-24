# Tasks: M1 — Foundation

> **Estado global:** ver [`PROGRESS.md`](./PROGRESS.md) (actualizado 2026-05-23).
>
> | Set | Estado |
> |-----|--------|
> | Set 1 (T1–T7) | ✅ Completado |
> | Set 2 (T8–T11, T13–T14) | ✅ Completado |
> | T12 Icon (37) | ⏭️ Diferido — subset en `src/components/ui/Icon.tsx` para mapa |

Generated from `design.md`. Two sets respecting the 400-line review budget.
Apply Set 1 first, verify, then apply Set 2.

---

## Set 1 — Infrastructure (~205 lines)

### T1 · Fix Expo Router root ✅

**Files:** `app.json`

Change the `expo-router` plugin entry from the string shorthand to an array with
the `root` option:

```json
// BEFORE
"plugins": [
  "expo-router",
  ...
]

// AFTER
"plugins": [
  ["expo-router", { "root": "./src/app" }],
  ...
]
```

**Done when:** `expo start` resolves `src/app/_layout.tsx` and `src/app/index.tsx`
without "No routes found" errors.

---

### T2 · Install missing dependencies ✅

**Files:** `package.json`, `package-lock.json`

Run the following installs in order:

```bash
# Expo SDK packages — use npx expo install for version pinning
npx expo install expo-camera expo-location expo-image-picker expo-image-manipulator expo-notifications @expo-google-fonts/nunito react-native-maps react-native-mmkv

# Non-Expo packages
npm install axios react-hook-form zod @hookform/resolvers socket.io-client moti react-native-normalize

# Verify async-storage is in dependencies (not just devDeps)
npm install @react-native-async-storage/async-storage
```

**Done when:**
- All packages appear in `package.json` `dependencies`.
- `npm install` completes without peer conflict errors.
- `npx tsc --noEmit` passes (types resolve).

---

### T3 · Configure `app.json` native plugins and metadata ✅

**Files:** `app.json`

Apply all changes in one edit:

1. Add permission plugins after `expo-router`:
```json
["expo-camera",       { "cameraPermission": "Lolo necesita la cámara para tomar la foto del can." }],
["expo-location",     { "locationAlwaysAndWhenInUsePermission": "Lolo registra dónde encontraste al can." }],
["expo-image-picker", { "photosPermission": "Lolo necesita acceso a tu galería." }],
["expo-notifications", { "icon": "./assets/images/icon.png", "color": "#E08A2E" }]
```

2. Change `userInterfaceStyle` from `"automatic"` to `"light"`.

3. Update splash `backgroundColor` from `"#208AEF"` to `"#FFF4E0"`.

4. Add `android.permissions`:
```json
"permissions": ["CAMERA", "ACCESS_FINE_LOCATION", "ACCESS_COARSE_LOCATION"]
```

5. Add `ios.infoPlist`:
```json
"infoPlist": {
  "NSCameraUsageDescription": "Lolo necesita la cámara para tomar la foto del can.",
  "NSLocationWhenInUseUsageDescription": "Lolo registra dónde encontraste al can.",
  "NSPhotoLibraryUsageDescription": "Lolo necesita acceso a tu galería."
}
```

**Done when:** `app.json` contains all 5 changes above, JSON is valid.

---

### T4 · Create `eas.json` ✅

**Files:** `eas.json` (new)

```json
{
  "cli": {
    "version": ">= 12.0.0"
  },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal"
    },
    "preview": {
      "distribution": "internal",
      "android": {
        "buildType": "apk"
      }
    },
    "production": {
      "autoIncrement": true
    }
  },
  "submit": {
    "production": {}
  }
}
```

**Done when:** file exists at project root and is valid JSON.

---

### T5 · Create `src/theme/tokens.ts` ✅

**Files:** `src/theme/tokens.ts` (new)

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
    primary:      '#E08A2E',
    primaryDeep:  '#B5651D',
    primarySoft:  '#FFE2BC',
    accent:       '#F4B400',
    danger:       '#E84545',
    success:      '#2BB673',
    pastelPink:   '#FFD9D9',
    pastelMint:   '#CFEFDE',
    pastelSky:    '#D6E9F7',
    border:       '#F0DEB8',
    borderSoft:   '#FAEDD2',
  },
  radius: {
    sm:   14,
    md:   18,
    lg:   24,
    pill: 999,
  },
  spacing: {
    xs:  4,
    sm:  8,
    md:  14,
    lg:  20,
    xl:  28,
  },
  shadow: {
    sm: {
      shadowColor:   '#B5651D',
      shadowOpacity: 0.08,
      shadowRadius:  14,
      shadowOffset:  { width: 0, height: 4 },
      elevation:     3,
    },
    md: {
      shadowColor:   '#B5651D',
      shadowOpacity: 0.12,
      shadowRadius:  30,
      shadowOffset:  { width: 0, height: 10 },
      elevation:     8,
    },
  },
  font: {
    head: 'Nunito_900Black',
    body: 'Nunito_700Bold',
    soft: 'Nunito_600SemiBold',
  },
} as const;

export type Theme = typeof tokens;
```

**Done when:** file compiles with `npx tsc --noEmit`, `tokens.color.primary` resolves to `'#E08A2E'`.

---

### T6 · Create `ThemeProvider` and replace `use-theme.ts` ✅

**Files:** `src/theme/ThemeProvider.tsx` (new), `src/hooks/use-theme.ts` (replace)

`src/theme/ThemeProvider.tsx`:
```tsx
import { createContext, useContext } from 'react';
import { tokens, type Theme } from '@/theme/tokens';

const ThemeCtx = createContext<Theme>(tokens);

export function useTheme(): Theme {
	return useContext(ThemeCtx);
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
	return <ThemeCtx.Provider value={tokens}>{children}</ThemeCtx.Provider>;
}
```

`src/hooks/use-theme.ts` — replace entire file content:
```ts
// Re-export from theme provider for backwards compatibility.
export { useTheme } from '@/theme/ThemeProvider';
```

**Done when:** `useTheme()` in any component returns the full `tokens` object.
Existing consumers of `use-theme.ts` (`src/app/(main)/home.tsx` etc.) continue
to compile without changes.

---

### T7 · Update `_layout.tsx` — fonts + SplashScreen + ThemeProvider ✅

**Files:** `src/app/_layout.tsx`

Apply the following changes (preserve all existing providers and structure):

1. Add at the top of the file (module level, before component):
```ts
import * as SplashScreen from 'expo-splash-screen';
import { useFonts, Nunito_600SemiBold, Nunito_700Bold, Nunito_900Black } from '@expo-google-fonts/nunito';
import { ThemeProvider as LoloThemeProvider } from '@/theme/ThemeProvider';

SplashScreen.preventAutoHideAsync();
```

2. Inside `RootLayout` component, after the `useColorScheme` line:
```ts
const [fontsLoaded] = useFonts({ Nunito_600SemiBold, Nunito_700Bold, Nunito_900Black });

useEffect(() => {
  if (fontsLoaded) SplashScreen.hideAsync();
}, [fontsLoaded]);
```

3. Wrap the `ThemeProvider` (expo-router) with `LoloThemeProvider`:
```tsx
<LoloThemeProvider>
  <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
    <Stack screenOptions={{ headerShown: false }}>
      ...
    </Stack>
    <StatusBar style="auto" />
  </ThemeProvider>
</LoloThemeProvider>
```

**Done when:** fonts load on cold start, splash hides only after fonts resolve,
no TypeScript errors.

---

## Set 2 — Brand components + UI primitives + HTTP (~515 lines)

### T8 · Create `src/brand/LoloMark.tsx` ✅

**Files:** `src/brand/LoloMark.tsx` (new)

SVG paw mark. Paths from `inspiration/src/lolo-brand.jsx` `LoloBrandMark`:

```tsx
import Svg, { Circle, G, Path } from 'react-native-svg';
import { View } from 'react-native';

interface LoloMarkProps {
	size?: number;
	ring?: boolean;
	glow?: boolean;
	dark?: boolean;
}

export function LoloMark({ size = 40, ring = true, dark = false }: LoloMarkProps) {
	const cream       = '#FFF4E0';
	const caramel     = '#F4B85A';
	const caramelDeep = '#E08A2E';
	const ringColor   = dark ? '#FFD79A' : '#FFE2BC';

	return (
		<View style={{ width: size, height: size }}>
			<Svg viewBox="0 0 80 80" width={size} height={size}>
				{ring && <Circle cx="40" cy="40" r="39" fill={ringColor} />}
				<Circle cx="40" cy="40" r={ring ? 32 : 39} fill={caramel} />
				<G fill={cream}>
					<Circle cx="30" cy="35" r="4.4" />
					<Circle cx="40" cy="30" r="4.4" />
					<Circle cx="50" cy="35" r="4.4" />
					<Circle cx="24.5" cy="44.5" r="3.5" />
					<Circle cx="55.5" cy="44.5" r="3.5" />
					<Path d="M27.5 50 Q40 41 52.5 50 Q57 62 40 62 Q23 62 27.5 50 Z" />
				</G>
				<Path
					d="M34 56 Q40 60 46 56"
					stroke={caramelDeep}
					strokeWidth="1.6"
					strokeLinecap="round"
					fill="none"
					opacity="0.5"
				/>
			</Svg>
		</View>
	);
}
```

**Done when:** renders at sizes 32, 40, 56, 80 without distortion or RN warnings.

---

### T9 · Create brand lockup components + update login header ✅

**Files:** `src/brand/LoloLogo.tsx` (new), `src/brand/LoloWordmark.tsx` (new),
`src/brand/LoloAppIcon.tsx` (new), `src/app/(auth)/login.tsx` (modify header)

`src/brand/LoloLogo.tsx` — horizontal lockup:
```tsx
import { View, Text } from 'react-native';
import { LoloMark } from './LoloMark';

export function LoloLogo({ size = 56, color = '#2A1E14' }: { size?: number; color?: string }) {
	return (
		<View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.22 }}>
			<LoloMark size={size} />
			<Text style={{
				fontFamily:    'Nunito_900Black',
				fontSize:      size * 0.78,
				color,
				letterSpacing: -(size * 0.04),
				lineHeight:    size,
			}}>
				lolo
			</Text>
		</View>
	);
}
```

`src/brand/LoloWordmark.tsx` — typographic lockup (`lol` + mark as last "o"):
```tsx
import { View, Text } from 'react-native';
import { LoloMark } from './LoloMark';

export function LoloWordmark({ size = 80, color = '#2A1E14' }: { size?: number; color?: string }) {
	return (
		<View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.06 }}>
			<Text style={{
				fontFamily:    'Nunito_900Black',
				fontSize:      size,
				color,
				letterSpacing: -(size * 0.04),
				lineHeight:    size * 1.1,
			}}>
				lol
			</Text>
			<LoloMark size={size * 0.95} ring={false} />
		</View>
	);
}
```

`src/brand/LoloAppIcon.tsx` — store icon (gradient squircle + paw):
```tsx
import { View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';  // already in expo

export function LoloAppIcon({ size = 120 }: { size?: number }) {
	const r = size * 0.225;
	return (
		<View style={{ width: size, height: size, borderRadius: r, overflow: 'hidden' }}>
			<LinearGradient
				colors={['#FFE2BC', '#F4B85A', '#E08A2E']}
				start={{ x: 0.1, y: 0 }}
				end={{ x: 0.9, y: 1 }}
				style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
			>
				<Svg viewBox="0 0 60 60" width={size * 0.66} height={size * 0.66}>
					<G fill="#FFF4E0">
						<Circle cx="22" cy="22" r="5.5" />
						<Circle cx="30" cy="16" r="5.5" />
						<Circle cx="38" cy="22" r="5.5" />
						<Circle cx="17" cy="32" r="4.3" />
						<Circle cx="43" cy="32" r="4.3" />
						<Path d="M19 38 Q30 28 41 38 Q45 50 30 50 Q15 50 19 38 Z" />
					</G>
				</Svg>
			</LinearGradient>
		</View>
	);
}
```

`src/app/(auth)/login.tsx` — replace the existing title/header section with `LoloLogo`:
- Import `LoloLogo` from `@/brand/LoloLogo`.
- Replace whatever `<Text>` or placeholder title currently renders the app name
  with `<LoloLogo size={48} />` centered in the header area.

**Done when:** `LoloLogo` renders in the login screen header with Nunito font.
`LoloWordmark` renders without crashing. `LoloAppIcon` shows caramel gradient.

---

### T10 · Create `src/components/ui/Button.tsx` ✅

**Files:** `src/components/ui/Button.tsx` (new)

```tsx
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import normalize from 'react-native-normalize';
import { tokens } from '@/theme/tokens';

type Variant = 'primary' | 'danger' | 'success' | 'ghost';
type Size    = 'sm' | 'md' | 'lg';

interface ButtonProps {
	label:      string;
	onPress:    () => void;
	variant?:   Variant;
	size?:      Size;
	loading?:   boolean;
	disabled?:  boolean;
}

const VARIANT_STYLES: Record<Variant, { bg: string; text: string }> = {
	primary: { bg: tokens.color.primary,  text: tokens.color.textOnDark },
	danger:  { bg: tokens.color.danger,   text: tokens.color.textOnDark },
	success: { bg: tokens.color.success,  text: tokens.color.textOnDark },
	ghost:   { bg: 'transparent',         text: tokens.color.primary    },
};

const SIZE_STYLES: Record<Size, { height: number; fontSize: number; paddingH: number }> = {
	sm: { height: normalize(36), fontSize: normalize(13), paddingH: normalize(14) },
	md: { height: normalize(48), fontSize: normalize(15), paddingH: normalize(20) },
	lg: { height: normalize(58), fontSize: normalize(17), paddingH: normalize(24) },
};

export function Button({
	label,
	onPress,
	variant  = 'primary',
	size     = 'md',
	loading  = false,
	disabled = false,
}: ButtonProps) {
	const v = VARIANT_STYLES[variant];
	const s = SIZE_STYLES[size];

	return (
		<Pressable
			onPress={onPress}
			disabled={disabled || loading}
			style={({ pressed }) => ({
				height:          s.height,
				paddingHorizontal: s.paddingH,
				borderRadius:    tokens.radius.pill,
				backgroundColor: v.bg,
				alignItems:      'center',
				justifyContent:  'center',
				borderWidth:     variant === 'ghost' ? 1.5 : 0,
				borderColor:     variant === 'ghost' ? tokens.color.border : undefined,
				opacity:         pressed ? (variant === 'ghost' ? 0.7 : 0.85) : (disabled ? 0.45 : 1),
			})}
		>
			{loading
				? <ActivityIndicator color={v.text} />
				: <Text style={{ fontFamily: tokens.font.head, fontSize: s.fontSize, color: v.text }}>
						{label}
					</Text>
			}
		</Pressable>
	);
}
```

**Done when:** all 4 variants render with correct colors from tokens. `loading`
shows spinner. `disabled` reduces opacity.

---

### T11 · Create `Pill.tsx` and `Avatar.tsx` ✅

**Files:** `src/components/ui/Pill.tsx` (new), `src/components/ui/Avatar.tsx` (new)

`src/components/ui/Pill.tsx`:
```tsx
import { StyleSheet, Text, View } from 'react-native';
import { tokens } from '@/theme/tokens';

interface PillProps {
	label:      string;
	color?:     string;
	textColor?: string;
}

export function Pill({ label, color, textColor }: PillProps) {
	return (
		<View style={[
			styles.pill,
			{ backgroundColor: color ?? tokens.color.primarySoft },
		]}>
			<Text style={[
				styles.label,
				{ color: textColor ?? tokens.color.primary },
			]}>
				{label}
			</Text>
		</View>
	);
}

const styles = StyleSheet.create({
	pill: {
		paddingHorizontal: 10,
		paddingVertical:   4,
		borderRadius:      tokens.radius.pill,
		alignSelf:         'flex-start',
	},
	label: {
		fontFamily: tokens.font.head,
		fontSize:   11,
		fontWeight: '900',
		letterSpacing: 0.3,
	},
});
```

`src/components/ui/Avatar.tsx`:
```tsx
import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import { tokens } from '@/theme/tokens';

interface AvatarProps {
	uri?:  string;
	name?: string;
	size?: number;
}

export function Avatar({ uri, name, size = 36 }: AvatarProps) {
	if (uri) {
		return (
			<Image
				source={{ uri }}
				style={{ width: size, height: size, borderRadius: size / 2 }}
				contentFit="cover"
			/>
		);
	}
	const initial = name?.charAt(0)?.toUpperCase() ?? '?';
	return (
		<View style={[styles.fallback, {
			width:        size,
			height:       size,
			borderRadius: size / 2,
		}]}>
			<Text style={[styles.initial, { fontSize: size * 0.38 }]}>{initial}</Text>
		</View>
	);
}

const styles = StyleSheet.create({
	fallback: {
		backgroundColor: tokens.color.surfaceAlt,
		alignItems:      'center',
		justifyContent:  'center',
	},
	initial: {
		fontFamily: tokens.font.head,
		color:      tokens.color.primaryDeep,
	},
});
```

**Done when:** `Pill` renders with default caramel style. `Avatar` shows image when
`uri` provided, initials otherwise.

---

### T12 · Create `src/components/ui/Icon.tsx` (37 icons) ⏭️ DIFERIDO

**Files:** `src/components/ui/Icon.tsx` (new)

Port all paths from `inspiration/src/ui.jsx` `RPIcon` `paths` object plus add
`flip` and `gallery`. Structure:

```tsx
import Svg, { Circle, Path, Rect, Polyline, Polygon, Line } from 'react-native-svg';

export type IconName =
  | 'paw' | 'location' | 'camera' | 'plus' | 'close' | 'arrowLeft' | 'check'
  | 'checkCircle' | 'bell' | 'heart' | 'send' | 'chat' | 'eye' | 'share'
  | 'bolt' | 'flag' | 'hand' | 'run' | 'clock' | 'star' | 'dots' | 'home'
  | 'med' | 'vet' | 'layers' | 'filter' | 'search' | 'mic' | 'gift' | 'map'
  | 'comment' | 'shield' | 'pin' | 'arrow' | 'flip' | 'gallery' | 'user';

interface IconProps {
	name:   IconName;
	size?:  number;
	color?: string;
	sw?:    number;
}

// PATHS record: port each path from RPIcon paths object verbatim.
// Key mapping: RPIcon 'run' → Icon 'run', RPIcon 'pin' → Icon 'flag', etc.
// Add:
//   'flip':    <Path d="M20 7H4M4 7l4-4M4 7l4 4M4 17h16M16 17l4 4M16 17l4-4"/> (camera flip)
//   'gallery': <Rect x="3" y="3" width="18" height="18" rx="2"/><Circle cx="8.5" cy="8.5" r="1.5"/><Path d="M21 15l-5-5L5 21"/>
//   'hand':    port from Lolo-Expo-Frontend.md §5.4

const PATHS: Record<IconName, React.ReactNode> = {
  // ... all 37 entries, porting RPIcon paths directly
};

export function Icon({ name, size = 20, color = '#2A1E14', sw = 2 }: IconProps) {
	return (
		<Svg
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="none"
			stroke={color}
			strokeWidth={sw}
			strokeLinecap="round"
			strokeLinejoin="round"
			style={{ flexShrink: 0 }}
		>
			{PATHS[name] ?? null}
		</Svg>
	);
}
```

**Important:** the worker must fill in all 37 entries in `PATHS` from the source
in `inspiration/src/ui.jsx`. The structure above is the scaffold — the actual
path data must be copied verbatim from that file.

**Done when:** `<Icon name="paw" />`, `<Icon name="location" />`, `<Icon name="camera" />`
render at sizes 16, 20, 24 without warnings. Unknown names render nothing (no crash).
TypeScript autocomplete works for `IconName`.

---

### T13 · Create HTTP client layer ✅

**Files:** `src/services/constants.ts` (new), `src/services/httpClient.ts` (new),
`src/services/api/index.ts` (new)

`src/services/constants.ts`:
```ts
export const BASE_URL_API: string =
	(process.env.EXPO_PUBLIC_API_URL as string | undefined) ?? 'http://localhost:3000/api';

export const REQUEST_TIMEOUT = 15_000;
```

`src/services/httpClient.ts`:
```ts
import axios from 'axios';
import { store } from '@/store';
import { logout } from '@/store/slices/authSlice';
import { getData, removeData, STORAGE_KEYS } from '@/utils/storageUtils';
import { BASE_URL_API, REQUEST_TIMEOUT } from '@/services/constants';

export const httpClient = axios.create({
	baseURL: BASE_URL_API,
	timeout: REQUEST_TIMEOUT,
});

// Request — inject Bearer token
httpClient.interceptors.request.use(async (config) => {
	const token = await getData<string>(STORAGE_KEYS.userToken);
	if (token) {
		config.headers.Authorization = `Bearer ${token}`;
	}
	return config;
});

// Response — normalize errors + handle 401
httpClient.interceptors.response.use(
	(response) => response,
	async (error) => {
		if (error.response?.status === 401) {
			await removeData(STORAGE_KEYS.userToken);
			await removeData(STORAGE_KEYS.userData);
			store.dispatch(logout());
		}

		const message: string =
			error.response?.data?.message
			?? (error.code === 'ECONNABORTED'  ? 'La solicitud tardó demasiado. Intentá de nuevo.' : undefined)
			?? (!error.response               ? 'Sin conexión. Verificá tu red.'                   : undefined)
			?? error.message
			?? 'Ocurrió un error inesperado.';

		return Promise.reject(new Error(message));
	},
);
```

`src/services/api/index.ts`:
```ts
// API aggregator — domains added per milestone.
// Usage: api.auth.login(...), api.cases.getById(...), etc.
export const api = {} as const;

export type Api = typeof api;
```

**Done when:** `httpClient` imports without circular dependency errors.
`npx tsc --noEmit` passes. The `401` handler dispatches `logout` from the store.

---

### T14 · Scaffold folder structure ✅

**Files:** `.gitkeep` in each empty dir

Create the following directories (each with an empty `.gitkeep`):

```
src/brand/               ← already has files after T8/T9
src/theme/               ← already has files after T5/T6
src/services/api/        ← already has files after T13
src/features/map/
src/features/camera/
src/features/report/
src/features/case/
src/features/ai/
src/realtime/
src/types/
```

```bash
mkdir -p \
  src/features/map \
  src/features/camera \
  src/features/report \
  src/features/case \
  src/features/ai \
  src/realtime \
  src/types

touch \
  src/features/map/.gitkeep \
  src/features/camera/.gitkeep \
  src/features/report/.gitkeep \
  src/features/case/.gitkeep \
  src/features/ai/.gitkeep \
  src/realtime/.gitkeep \
  src/types/.gitkeep
```

**Done when:** `find src -name ".gitkeep" | sort` shows all 7 entries.

---

## QA gate after Set 1 (T1–T7)

Before applying Set 2, verify:

- [x] `expo start` boots without route errors.
- [x] Login screen loads — auth flow works end to end.
- [x] Splash screen uses `#FFF4E0` (cream) background.
- [x] `npx tsc --noEmit` exits 0.

## QA gate after Set 2 (T8–T14)

- [x] `LoloLogo` renders in login header with Nunito 900 font.
- [x] `LoloMark` paw SVG renders at sizes 32, 40, 56 without distortion.
- [x] `LoloWordmark` shows `lol[paw]` correctly.
- [x] All 4 `Button` variants render with correct colors.
- [ ] `Icon` renders `paw`, `location`, `camera`, `send` at size 20. _(T12 diferido; subset mapa: location, plus, …)_
- [x] Unknown icon name renders nothing (no crash).
- [x] HTTP client imports without circular dep errors.
- [x] `expo lint` exits 0.
- [x] `npx tsc --noEmit` exits 0.
- [ ] No `console.error` in Metro on cold start. _(verificar manual)_

---

## M2 — Core Flow

> Spec completo: [`specs/m2-core-flow/spec.md`](specs/m2-core-flow/spec.md)
>
> | Set | Estado |
> |-----|--------|
> | Set 1 (T15–T17) — Bug fixes + tipos + iconos | ⬜ |
> | Set 2 (T18–T20) — Cámara + Reporte + Detalle | ⬜ |
> | Set 3 (T21) — API layer | ⬜ |

---

## Set 1 — Bug fixes + types + icons (~180 lines)

### T15 · Fix type system + consolidate mocks

**Files:** `src/types/case.ts`, `src/mocks/cases.ts`

**1. Add `CaseTimelineEvent` and `timeline` to `RescueCase`** (in `src/types/case.ts`):

```ts
export interface CaseTimelineEvent {
	t:      string;
	who:    string;
	action: string;
	icon:   'report' | 'eye' | 'run' | 'check' | 'home' | 'med';
}

// Add to RescueCase:
timeline: CaseTimelineEvent[];
```

**2. Update `src/mocks/cases.ts`** — add `timeline` arrays to all 4 cases:

```ts
// p1 (Sin nombre, critico)
timeline: [
  { t: 'hace 4 min',  who: 'María J.',   action: 'reportó el caso',       icon: 'report' },
  { t: 'hace 2 min',  who: 'Carlos R.',  action: 'va en camino · 4 min',  icon: 'run'    },
  { t: 'hace 1 min',  who: 'Sofía M.',   action: 'va en camino · 12 min', icon: 'run'    },
],
// p2 (Caramelo, urgente)
timeline: [
  { t: 'hace 17 min', who: 'Andrés P.', action: 'reportó el caso',        icon: 'report' },
  { t: 'hace 12 min', who: 'Andrés P.', action: 'va en camino · 6 min',   icon: 'run'    },
],
// p3 (gato, observacion)
timeline: [
  { t: 'hace 32 min', who: 'Luis F.',   action: 'reportó el caso',        icon: 'report' },
],
// p4 (Negrito, rescatado)
timeline: [
  { t: 'hace 1 h',    who: 'Sofía M.',   action: 'reportó el caso',       icon: 'report' },
  { t: 'hace 55 min', who: 'Diego R.',   action: 'rescató',               icon: 'check'  },
  { t: 'hace 50 min', who: 'Vet Amigos', action: 'en hogar temporal',     icon: 'home'   },
],
```

**Done when:** `npx tsc --noEmit` exits 0. All mock objects include `timeline`.

---

### T16 · Consolidate home.tsx + fix routes + fix PinDrop

**Files:** `src/app/(main)/home.tsx`, `src/features/map/MapBottomSheet.tsx`,
`src/features/map/PinDrop.tsx`, `src/features/map/MapScreen.tsx`

**1. Replace `home.tsx` content with thin shell:**

```tsx
import { MapScreen } from '@/features/map/MapScreen';

export default function HomeScreen() {
	return <MapScreen />;
}
```

**2. Fix route in `MapBottomSheet.tsx` (2 occurrences — lines 116 and 123):**

```ts
// WRONG
router.push(`/case/${sel.id}` as any)
// CORRECT
router.push(`/(main)/case/${sel.id}`)
```

**3. Fix `PinDrop.tsx`:**
- Rename props `lat: number` → `latitude: number`, `lng: number` → `longitude: number`.
- Update `<Marker coordinate={{ latitude, longitude }}>` accordingly.
- Remove unused imports: `withDelay`, `withSequence`.
- Remove unused `const t = useTheme()` and the `useTheme` import.
- Fix `useEffect` deps: add `pulseOpacity` and `pulseScale` to the array.

**4. Update `MapScreen.tsx` PinDrop usage:**

```tsx
<PinDrop
  key={caseItem.id}
  id={caseItem.id}
  latitude={caseItem.latitude}
  longitude={caseItem.longitude}
  photo={caseItem.photo}
  urgency={caseItem.urgency}
  selected={caseItem.id === selectedId}
  onPress={() => setSelectedId(caseItem.id)}
/>
```

**Done when:** `npx tsc --noEmit` exits 0. Map renders with pins. Tapping CTA
navigates to `/(main)/case/[id]`. FAB navigates to `/(main)/camera`.

---

### T17 · Extend Icon + fix all lint warnings

**Files:** `src/components/ui/Icon.tsx`, `src/app/_layout.tsx`, `src/utils/storageUtils.ts`

**1. Add icons to `Icon.tsx`** — port paths verbatim from `inspiration/src/ui.jsx`
`RPIcon` paths object. Add to `IconName` union and `PATHS` record:
`camera`, `flip`, `gallery`, `close`, `arrowLeft`, `heart`, `send`, `check`,
`checkCircle`, `chat`, `bolt`, `clock`, `home`, `med`, `gift`, `flag`.
(`run` already exists — verify path matches `ui.jsx`.)
Remove unused `Rect` from SVG imports.

**2. Fix `_layout.tsx` lint** — move the `require()` call to after all static imports:

```ts
// All static imports first ...

// Reactotron — conditional dev import
// eslint-disable-next-line @typescript-eslint/no-require-imports
if (__DEV__) require('../../ReactotronConfig');
```

**3. Fix `storageUtils.ts`** — remove the 4 `eslint-disable-next-line no-console`
directives (rule not active; directives flagged as unused).

**Done when:** `expo lint` exits 0 errors and 0 warnings. `npx tsc --noEmit` exits 0.

---

### T17b · Fix reduced-motion warnings (Reanimated)

**Files:** `src/features/map/PinDrop.tsx`, `src/features/map/components/MapPinMarker.tsx`

**Problem:** Reanimated 4 respects the OS "Reduce Motion" accessibility setting by
default (`ReduceMotion.System`). When reduced motion is ON, `withRepeat`/`withTiming`
loop animations are silently skipped and a dev-mode warning is printed:
> `[Reanimated] Reduced motion setting is enabled on this device.`

The pulse animations on critical pins are **semantic indicators** of urgency
(not decorative). They must run regardless of the OS accessibility setting.

**Fix:** pass `reduceMotion: ReduceMotion.Never` in the `withTiming` config for
all pulse-loop animations. `ReduceMotion` is exported directly from `react-native-reanimated`.

`PinDrop.tsx` — add import and update both `withTiming` calls:
```ts
import Animated, {
	ReduceMotion,        // ← add
	useAnimatedStyle,
	useSharedValue,
	withRepeat,
	withTiming,
} from 'react-native-reanimated';

// Inside useEffect:
pulseScale.value   = withRepeat(
	withTiming(2.2, { duration: 1800, reduceMotion: ReduceMotion.Never }),
	-1, false
);
pulseOpacity.value = withRepeat(
	withTiming(0,   { duration: 1800, reduceMotion: ReduceMotion.Never }),
	-1, false
);
```

`MapPinMarker.tsx` — same fix for its single pulse:
```ts
pulse.value = withRepeat(
	withTiming(0.08, { duration: 900, reduceMotion: ReduceMotion.Never }),
	-1, true
);
```

**Scope — what is NOT touched:**
- `animated-icon.tsx` / `animated-icon.web.tsx` — Expo template boilerplate,
  not used in any Lolo screen. Leave as-is (delete in cleanup pass if confirmed dead code).
- `collapsible.tsx` — also unused in Lolo screens. Leave as-is.
- The `FadeIn` / `Keyframe` layout animations in those files use
  `.withInitialValues()` / `.reduceMotion()` builder API, which is a different
  fix path — deferred until those components are used in Lolo screens.

**Done when:** no `[Reanimated] Reduced motion` warning appears in Metro on
cold start when OS reduced-motion setting is enabled. Critical pin rings
pulse normally regardless of the accessibility setting.

---

## Set 2 — Camera + Report + Detail (~520 lines)

### T18 · Camera screen (expo-camera v14 API)

**File:** `src/app/(main)/camera.tsx` (replace stub)

Use `CameraView` and `useCameraPermissions` from `expo-camera` (v14 — not legacy `Camera`).

- **Permission flow:** if denied, show centered UI with "Dar permiso" button +
  "Abrir configuración" (`Linking.openSettings()`).
- **Viewfinder:** `<CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing={facing} />`.
- **Controls:** shutter (large circle, bottom center), flip (`<Icon name="flip">`, top-right),
  gallery (`<Icon name="gallery">`, bottom-left via `expo-image-picker`).
- **Capture:** `cameraRef.current?.takePictureAsync({ quality: 0.8 })`.
- **Preview state:** fullscreen photo with "Usar esta foto" and "Repetir" buttons.
- **"Usar esta foto"** navigates:
  ```ts
  router.push({
    pathname: '/(main)/report',
    params: { photoUri: preview, latitude: coords.latitude, longitude: coords.longitude },
  });
  ```
- `useLocation()` runs in background; snapshot `coords` on "Usar".

UI reference: `Lolo-Expo-Frontend.md §7`.

**Done when:** camera renders on device/simulator, captures, preview shows actions,
"Usar" navigates to report with 3 params.

---

### T19 · Report screen (RHF + Zod)

**Files:** `src/app/(main)/report.tsx` (new), `src/app/(main)/_layout.tsx` (add route)

Add to `_layout.tsx` Stack:
```tsx
<Stack.Screen name="report" />
```

`report.tsx`:
- Read params: `useLocalSearchParams<{ photoUri: string; latitude: string; longitude: string }>()`.
- Zod schema: `urgency`, `species`, `description` (optional, max 300), `latitude`, `longitude`,
  `location`, `photoUri`.
- `useForm({ resolver: zodResolver(schema), defaultValues: { urgency: 'urgente', species: 'perro' } })`.
- **UI sections (scroll order):**
  1. Header: close icon + "Reportar avistamiento" + "Paso 2 de 3".
  2. Photo preview 260px + retake overlay button.
  3. Urgency selector: 3 cards with urgency colors from `tokens`.
  4. Species selector: 3 buttons.
  5. Location row: GPS address from `useLocation`.
  6. Description `TextInput` multiline + quick-tag chips
     (Herido / Asustado / Flaco / Con collar / Parece perdido).
  7. Tip card: amber bg + bolt icon.
- Sticky bottom: "Publicar reporte" `Button` with `loading` state.
- On success: `router.replace('/(main)/home')`. On error: show message below button.

**Done when:** form pre-fills, validates, submits, navigates home.

---

### T20 · Case detail screen (full)

**File:** `src/app/(main)/case/[id].tsx` (replace stub)

Reference: `inspiration/src/screen-detail.jsx` `RPScreenDetail`.

Sections:
1. Hero image (280px, `expo-image`) + `expo-linear-gradient` overlay.
2. Top nav overlay: back `arrowLeft`, share, heart icons.
3. EN VIVO badge: absolute-centered, danger bg, blinking dot (`Animated.loop`).
4. Main card: name + urgency badge + status chip + location + description + reporter row.
5. Coming card (if `comingCount > 0`): accent bg, stacked avatars, individual rows.
6. Timeline card: vertical line + icon nodes. Last node accent. Icon map:
   `report→flag`, `eye→eye`, `run→run`, `check→checkCircle`, `home→home`, `med→med`.
7. Location mini-map placeholder + "Abrir en mapa →":
   `Linking.openURL('https://maps.google.com/?q=${lat},${lng}')`.
8. Donation card (if `rescatado` or `en_rescate`): mock progress bar.
9. Sticky bottom bar: "Voy por él" toggle + chat icon (disabled).
   Hidden when `rescatado`, `hogar_temporal`, or `adoptado`.

**Done when:** all 9 sections render, "Voy por él" toggles, maps link opens,
unknown `id` shows fallback.

---

## Set 3 — API layer (~90 lines)

### T21 · API layer: cases + sightings

**Files:** `src/services/api/cases.ts` (new), `src/services/api/sightings.ts` (new),
`src/services/api/index.ts` (update)

`cases.ts`:
```ts
import { httpClient } from '@/services/httpClient';
import type { RescueCase } from '@/types/case';
export const casesApi = {
  getAll:  () => httpClient.get<RescueCase[]>('/cases'),
  getById: (id: string) => httpClient.get<RescueCase>(`/cases/${id}`),
  claim:   (id: string) => httpClient.post(`/cases/${id}/claim`),
};
```

`sightings.ts`:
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

`index.ts`:
```ts
import { casesApi }     from './cases';
import { sightingsApi } from './sightings';
export const api = { cases: casesApi, sightings: sightingsApi } as const;
export type Api = typeof api;
```

Wire `report.tsx` to call `api.sightings.create()` on submit.

**Done when:** `api.cases` and `api.sightings` exported. Report handles offline.
`npx tsc --noEmit` exits 0.

---

## QA gate after Set 1 (T15–T17)

- [ ] `npx tsc --noEmit` exits 0.
- [ ] `expo lint` exits 0 errors, 0 warnings.
- [ ] Map pins render; selection updates bottom card.
- [ ] Tapping CTA navigates to `/(main)/case/[id]`.
- [ ] FAB navigates to `/(main)/camera`.

## QA gate after Set 2 (T18–T20)

- [ ] Camera viewfinder renders; shutter captures photo.
- [ ] Preview shows "Usar esta foto" / "Repetir".
- [ ] Report form pre-fills from params; urgency selector highlights correctly.
- [ ] Submit button shows loading; navigates home on mock success.
- [ ] Case detail renders all 9 sections from mock data.
- [ ] "Voy por él" toggles locally.
- [ ] "Abrir en mapa →" opens native maps app.

## QA gate after Set 3 (T21)

- [ ] `api.cases.getAll()` and `api.sightings.create()` callable.
- [ ] Report screen calls API on submit; shows error message when offline.
- [ ] `npx tsc --noEmit` exits 0.

---

## Amendment A1 — Backend contract tasks (2026-05-23)

> Derivadas de `lolo.postman_collection.json`. Backend en `http://192.168.31.139:3000`.
> Estas tasks **reemplazan o modifican** partes de T21 y T19.

---

### T22 · Auth real — conectar useAuth al backend

**Prioridad:** 🔴 Blocker — sin esto ningún endpoint del backend funciona.

**Files:**
- `src/hooks/auth/useAuth.ts` — reemplazar fake auth por llamadas reales
- `src/store/slices/authSlice.ts` — agregar `refreshToken` al estado
- `src/utils/storageUtils.ts` — agregar `userRefreshToken` a `STORAGE_KEYS`
- `src/services/api/auth.ts` — CREAR (nuevo)
- `src/services/api/index.ts` — agregar `auth`
- `.env` — actualizar `EXPO_PUBLIC_API_URL`

**1. `.env`** — cambiar la URL:
```
EXPO_PUBLIC_API_URL=http://192.168.31.139:3000/api
```

**2. `STORAGE_KEYS`** — agregar clave:
```ts
userRefreshToken: 'userRefreshToken',
```

**3. `authSlice`** — agregar al estado e initial:
```ts
// En AuthState:
refreshToken: string | null;

// En initialState:
refreshToken: null,

// En loginSuccess payload e reducer:
refreshToken: string;
state.refreshToken = action.payload.refreshToken;

// En logout:
state.refreshToken = null;
```

**4. `src/services/api/auth.ts`** — crear:
```ts
import { httpClient } from '@/services/httpClient';

export interface LoginPayload    { email: string; password: string }
export interface RegisterPayload { name: string; email: string; password: string }
export interface AuthTokens      { accessToken: string; refreshToken: string }
export interface AuthResponse    { data: AuthTokens }

export const authApi = {
  login:    (p: LoginPayload)    => httpClient.post<AuthResponse>('/auth/login', p),
  register: (p: RegisterPayload) => httpClient.post<AuthResponse>('/auth/register', p),
  logout:   ()                   => httpClient.post('/auth/logout'),
  me:       ()                   => httpClient.get('/auth/me'),
  refresh:  (refreshToken: string) =>
    httpClient.post<AuthResponse>('/auth/refresh', { refreshToken }),
};
```

**5. `useAuth.ts`** — reemplazar el bloque `// TODO: backend` por:
```ts
const res = await authApi.login({ email: email.trim(), password });
const { accessToken, refreshToken } = res.data.data;

await setData(STORAGE_KEYS.userToken,        accessToken);
await setData(STORAGE_KEYS.userRefreshToken, refreshToken);

const meRes = await authApi.me();
const userData: UserData = meRes.data.data;  // ajustar según shape real de /me

await setData(STORAGE_KEYS.userData, userData);
dispatch(loginSuccess({ userData, token: accessToken, refreshToken }));
```

**Done when:** login con email/password real contra `192.168.31.139:3000` funciona.
Token se guarda. `useAppSelector(s => s.auth.isAuthenticated)` es `true`.

---

### T23 · Token refresh — interceptor 401 con retry

**Prioridad:** 🔴 Sin esto el usuario se desloguea cuando expira el accessToken.

**File:** `src/services/httpClient.ts`

Reemplazar el bloque del interceptor 401 por un retry con refresh:

```ts
import axios, { type AxiosRequestConfig } from 'axios';

// Flag para evitar loops infinitos de refresh
let isRefreshing = false;
let failedQueue: Array<{ resolve: (t: string) => void; reject: (e: unknown) => void }> = [];

const processQueue = (error: unknown, token: string | null) => {
  failedQueue.forEach(p => error ? p.reject(error) : p.resolve(token!));
  failedQueue = [];
};

httpClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        // Encolar requests que lleguen mientras ya se está refrescando
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          originalRequest.headers = { ...originalRequest.headers, Authorization: `Bearer ${token}` };
          return httpClient(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshToken = await getData<string>(STORAGE_KEYS.userRefreshToken);
        if (!refreshToken) throw new Error('no refresh token');

        const res = await axios.post(`${BASE_URL_API}/auth/refresh`, { refreshToken });
        const { accessToken, refreshToken: newRefresh } = res.data.data;

        await setData(STORAGE_KEYS.userToken, accessToken);
        await setData(STORAGE_KEYS.userRefreshToken, newRefresh);

        processQueue(null, accessToken);
        originalRequest.headers = { ...originalRequest.headers, Authorization: `Bearer ${accessToken}` };
        return httpClient(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        await removeData(STORAGE_KEYS.userToken);
        await removeData(STORAGE_KEYS.userRefreshToken);
        await removeData(STORAGE_KEYS.userData);
        store.dispatch(logout());
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    // Normalización de mensajes de error (resto sin cambios)
    const message: string =
      error.response?.data?.message ??
      (error.code === 'ECONNABORTED' ? 'La solicitud tardó demasiado. Intentá de nuevo.' : undefined) ??
      (!error.response ? 'Sin conexión. Verificá tu red.' : undefined) ??
      error.message ??
      'Ocurrió un error inesperado.';

    return Promise.reject(new Error(message));
  },
);
```

**Done when:** cuando el accessToken expira, el cliente hace refresh automático y
reintenta la request original sin que el usuario lo note.

---

### T21b · Reescribir API layer contra backend real (reemplaza T21)

**Prioridad:** 🟡 Después de T22.

**Files:**
- `src/services/api/cases.ts` — reescribir
- `src/services/api/adapters/caseAdapter.ts` — CREAR (nuevo)
- `src/types/backendCase.ts` — CREAR (nuevo tipo backend)
- `src/services/api/index.ts` — actualizar

**1. `src/types/backendCase.ts`** — tipo raw del servidor:
```ts
export interface BackendCaseLocation {
  lat: number;
  lng: number;
}

export interface BackendCase {
  id:          number;
  title:       string;
  description: string;
  location:    BackendCaseLocation;
  photos:      string[];
  status:      string;
  createdAt:   string;
  // completar con campos reales cuando el backend responda
}
```

**2. `src/services/api/adapters/caseAdapter.ts`**:
```ts
import type { BackendCase } from '@/types/backendCase';
import type { RescueCase }  from '@/types/case';

export function adaptBackendCase(raw: BackendCase): RescueCase {
  return {
    id:             String(raw.id),
    name:           raw.title,
    species:        'perro',           // backend no lo tiene aún → default
    urgency:        'observacion',     // backend no lo tiene aún → default
    status:         (raw.status as RescueCase['status']) ?? 'avistado',
    photo:          raw.photos?.[0] ?? '',
    location:       raw.description ?? '',
    distance:       '',
    ago:            raw.createdAt,
    reporter:       '',
    reporterAvatar: '',
    description:    raw.description ?? '',
    viewers:        0,
    comingCount:    0,
    coming:         [],
    timeline:       [],
    latitude:       raw.location.lat,
    longitude:      raw.location.lng,
  };
}
```

> **Nota:** los campos `urgency` y `species` no existen en el backend actual.
> El adapter los defaultea. Cuando el backend los agregue, actualizar el adapter.

**3. `src/services/api/cases.ts`** — reescribir:
```ts
import { httpClient } from '@/services/httpClient';
import { adaptBackendCase } from './adapters/caseAdapter';
import type { BackendCase } from '@/types/backendCase';
import type { RescueCase }  from '@/types/case';

export interface CreateCasePayload {
  title:       string;
  description?: string;
  location:    { lat: number; lng: number };
  photoUri?:   string;    // local file:// path — adjuntado como 'photos'
}

export const casesApi = {
  // Casos cercanos (reemplaza getAll)
  getNearby: (lat: number, lng: number, radiusKm = 3) =>
    httpClient
      .get<{ data: BackendCase[] }>(`/cases/nearby?lat=${lat}&lng=${lng}&radius=${radiusKm}`)
      .then(r => r.data.data.map(adaptBackendCase)),

  getById: (id: string) =>
    httpClient
      .get<{ data: BackendCase }>(`/cases/${id}`)
      .then(r => adaptBackendCase(r.data.data)),

  create: (payload: CreateCasePayload) => {
    const form = new FormData();
    form.append('title',       payload.title);
    form.append('description', payload.description ?? '');
    form.append('location',    JSON.stringify(payload.location));
    if (payload.photoUri) {
      const filename = payload.photoUri.split('/').pop() ?? 'photo.jpg';
      form.append('photos', { uri: payload.photoUri, name: filename, type: 'image/jpeg' } as any);
    }
    return httpClient.post<{ data: BackendCase }>('/cases', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then(r => adaptBackendCase(r.data.data));
  },

  // Transiciones de estado
  markComing:    (id: string) => httpClient.post(`/cases/${id}/coming`),
  markArrived:   (id: string) => httpClient.post(`/cases/${id}/arrived`),
  markRescued:   (id: string) => httpClient.post(`/cases/${id}/rescue`),
  markFoster:    (id: string) => httpClient.post(`/cases/${id}/foster-home`),
  markAdopted:   (id: string) => httpClient.post(`/cases/${id}/adopted`),
};
```

**4. `src/services/api/index.ts`** — actualizar:
```ts
import { authApi }  from './auth';
import { casesApi } from './cases';

export const api = {
  auth:  authApi,
  cases: casesApi,
} as const;

export type Api = typeof api;
```

> `sightingsApi` queda eliminado — el endpoint del backend es `/cases`, no `/sightings`.

**Done when:** `api.cases.getNearby(10.99, -74.78)` devuelve `RescueCase[]`.
`api.cases.create(...)` sube la foto y devuelve `RescueCase`.
`npx tsc --noEmit` exits 0.

---

## QA gate T22–T23–T21b

- [ ] Login real contra `192.168.31.139:3000` funciona desde el simulador.
- [ ] Token se guarda en storage; rehidratación en cold start funciona.
- [ ] `api.cases.getNearby()` devuelve casos reales en el mapa.
- [ ] Crear caso desde el form de reporte sube foto y aparece en el mapa.
- [ ] Cuando el accessToken expira, el refresh ocurre automáticamente.
- [ ] `npx tsc --noEmit` exits 0.
